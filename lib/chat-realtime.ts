"use client";
export type ChatEvent = {kind:"changed"|"connected"|"offline"} | {kind:"typing";id:string};
const listeners = new Set<(event:ChatEvent)=>void>();
let socket:WebSocket|null=null; let timer:ReturnType<typeof setTimeout>|undefined; let delay=1000; let online=false;
function emit(event:ChatEvent){for(const fn of listeners)fn(event);}
function connect(){
 timer=undefined;
 if(!listeners.size||socket)return;
 const local=location.hostname==="localhost"||location.hostname==="127.0.0.1";
 const url=local?`ws://${location.hostname}:3001/vexa-realtime`:`${location.protocol==="https:"?"wss":"ws"}://${location.host}/vexa-realtime`;
 const ws=new WebSocket(url);socket=ws;
 ws.onopen=()=>{if(socket!==ws)return;online=true;delay=1000;emit({kind:"connected"});};
 ws.onmessage=e=>{if(socket!==ws)return;try{const value=JSON.parse(e.data);if(value.kind==="changed")emit({kind:"changed"});else if(value.kind==="typing"&&typeof value.id==="string")emit({kind:"typing",id:value.id});}catch{}};
 ws.onerror=()=>ws.close();
 ws.onclose=()=>{if(socket!==ws)return;socket=null;online=false;emit({kind:"offline"});if(listeners.size){timer=setTimeout(connect,delay);delay=Math.min(delay*2,30000);}};
}
export function listenChat(fn:(event:ChatEvent)=>void){listeners.add(fn);fn({kind:online?"connected":"offline"});if(!socket&&!timer)connect();return()=>{listeners.delete(fn);if(!listeners.size){clearTimeout(timer);timer=undefined;const ws=socket;socket=null;online=false;delay=1000;ws?.close();}};}

