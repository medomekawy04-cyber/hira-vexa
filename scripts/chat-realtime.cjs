// Loopback WebSocket service. No message content travels over this channel.
const http = require('node:http');
const { createHash } = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');
const { Client, Pool } = require('pg');
require('dotenv').config({path:'.env.local',quiet:true});
require('dotenv').config({path:'.env',quiet:true});
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL missing');
const origins = new Set((process.env.VEXA_CHAT_ORIGIN || 'http://localhost:3000,http://127.0.0.1:3000').split(',').map(v=>v.trim()));
const port = Number(process.env.VEXA_CHAT_PORT || 3001);
const pool = new Pool({connectionString:process.env.DATABASE_URL,max:5,connectionTimeoutMillis:5000});
pool.on('error',()=>console.error('Chat DB pool disconnected'));
const wss = new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false});
const server = http.createServer((req,res)=>{res.writeHead(404);res.end();});
let listener, retry, stopping=false;
const peers=new Map();
function send(ws,data){if(ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<65536)ws.send(JSON.stringify(data),()=>{});}
async function valid(hash){
  const r=await pool.query(`SELECT u.id FROM "Session" s JOIN "User" u ON u.id=s."userId" WHERE s."tokenHash"=$1 AND s."expiresAt">NOW() AND u."isActive" AND (u.role='JOB_SEEKER' OR (u.role='EMPLOYER' AND u."emailVerified" AND u."phoneVerified"))`,[hash]);
  return r.rows[0]?.id;
}
async function seen(id){await pool.query('UPDATE "User" SET "chatLastSeenAt"=NOW() WHERE id=$1 AND "chatPresenceVisible" AND "isActive"',[id]);}
function reject(socket,code=403){if(!socket.destroyed)socket.end(`HTTP/1.1 ${code} ${code===401?'Unauthorized':'Forbidden'}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);}
let upgrading=0;
server.on('upgrade',async(req,socket,head)=>{
  socket.on('error',()=>{});
  if(req.url!=='/vexa-realtime'||!origins.has(req.headers.origin)||upgrading>=30||wss.clients.size>=500)return reject(socket);
  const token=(req.headers.cookie||'').match(/(?:^|;\s*)vexa_session=([a-fA-F0-9]{64})(?:;|$)/)?.[1];
  if(!token)return reject(socket,401);
  const hash=createHash('sha256').update(token).digest('hex');upgrading++;
  try{
    const id=await valid(hash);if(!id)return reject(socket,401);
    if(socket.destroyed)return;
    if((peers.get(id)?.size||0)>=5)return reject(socket);
    wss.handleUpgrade(req,socket,head,ws=>{
      ws.userId=id;ws.hash=hash;ws.alive=true;
      if(!peers.has(id))peers.set(id,new Set());peers.get(id).add(ws);
      ws.on('error',()=>{});ws.on('pong',()=>{ws.alive=true;});
      ws.on('message',()=>ws.close(1008,'Read only'));
      ws.on('close',()=>{const set=peers.get(id);set?.delete(ws);if(!set?.size)peers.delete(id);});
      seen(id).catch(()=>{});send(ws,{kind:'changed'});
    });
  }catch{reject(socket);}finally{upgrading--;}
});
async function dispatch(payload){
  let event;try{event=JSON.parse(payload);}catch{return;}
  if(!Array.isArray(event.to)||event.to.length>2||!['changed','typing'].includes(event.kind))return;
  for(const id of event.to){for(const ws of peers.get(id)||[]){
    try{if(await valid(ws.hash)!==ws.userId){ws.close(1008,'Session expired');continue;}send(ws,event.kind==='typing'?{kind:'typing',id:event.id}:{kind:'changed'});}catch{ws.close(1011,'Retry');}
  }}
}
async function connectListener(){
  if(stopping)return;
  const client=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000});listener=client;
  let lost=false;
  function reconnect(){if(lost||stopping)return;lost=true;client.end().catch(()=>{});for(const ws of wss.clients)ws.close(1011,'Reconnect');retry=setTimeout(connectListener,2000);}
  client.on('error',reconnect);client.on('end',reconnect);
  client.on('notification',msg=>{if(msg.channel==='vexa_chat_events'&&msg.payload)void dispatch(msg.payload);});
  try{await client.connect();await client.query('LISTEN vexa_chat_events');for(const ws of wss.clients)send(ws,{kind:'changed'});console.log('VEXA_REALTIME_DB_CONNECTED');}catch{reconnect();}
}
let checking=false;
const heartbeat=setInterval(async()=>{
  if(checking)return;checking=true;const active=new Set();
  try{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue;}ws.alive=false;ws.ping();try{if(await valid(ws.hash)!==ws.userId)ws.close(1008,'Session expired');else active.add(ws.userId);}catch{ws.close(1011,'Retry');}}for(const id of active)await seen(id).catch(()=>{});}finally{checking=false;}
},25000);
server.on('error',()=>{console.error('WebSocket port unavailable');process.exit(1);});
server.listen(port,'127.0.0.1',()=>{console.log(`VEXA_REALTIME_READY on port ${port}`);void connectListener();});
async function stop(){if(stopping)return;stopping=true;clearInterval(heartbeat);clearTimeout(retry);for(const ws of wss.clients)ws.terminate();server.close();await listener?.end().catch(()=>{});await pool.end();process.exit(0);}
process.on('SIGINT',()=>void stop());process.on('SIGTERM',()=>void stop());
