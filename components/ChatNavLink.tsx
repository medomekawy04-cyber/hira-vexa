"use client";
import Link from "next/link";
import VexaIcon from "./VexaIcon";
import {useEffect,useState} from "react";
import {listenChat} from "../lib/chat-realtime";
export default function ChatNavLink({userId,tab=false,active=false}:{userId:string;tab?:boolean;active?:boolean}){
 const [count,setCount]=useState(0);
 useEffect(()=>{let active=true;let controller:AbortController|undefined;let timer:ReturnType<typeof setTimeout>|undefined;
 async function refresh(){if(!active)return;controller?.abort();const c=new AbortController();controller=c;try{const r=await fetch("/api/chat?unread=1",{cache:"no-store",signal:c.signal});const d=r.ok?await r.json():null;if(active&&!c.signal.aborted)setCount(d?.actorId===userId&&Number.isInteger(d.unread)?d.unread:0);}catch{if(active&&!c.signal.aborted)setCount(0);}}
 function soon(){clearTimeout(timer);timer=setTimeout(()=>void refresh(),200);}
 const off=listenChat(e=>{if(e.kind!=="typing")soon();});const interval=setInterval(soon,15000);window.addEventListener("focus",soon);void refresh();return()=>{active=false;controller?.abort();clearTimeout(timer);clearInterval(interval);off();window.removeEventListener("focus",soon);};},[userId]);
 if(tab)return <Link href="/chat" title="المحادثات" aria-current={active?"page":undefined} aria-label={`المحادثات، ${count} رسالة غير مقروءة`} className="vexa-header-link">
  <span className="relative"><VexaIcon name="chat" width="20" height="20"/>{count>0&&<span aria-hidden="true" className="absolute -start-2 -top-2 min-w-4 rounded-full bg-indigo-600 px-1 text-center text-[10px] font-bold leading-4 text-white ring-2 ring-white">{count>99?"99+":count}</span>}</span>
 </Link>;
 return <Link href="/chat" className="rounded-xl border border-blue-100 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50" aria-label={`المحادثات، ${count} رسالة غير مقروءة`}>المحادثات {count>0&&<span className="mr-1 rounded-full bg-blue-600 px-2 py-0.5 text-xs text-white">{count>99?"99+":count}</span>}</Link>;
}
