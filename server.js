import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname=path.dirname(fileURLToPath(import.meta.url));
const app=express();
const httpServer=createServer(app);
const io=new Server(httpServer,{cors:{origin:true,methods:['GET','POST']},pingInterval:25000,pingTimeout:20000});
const rooms=new Map();
const CODE_CHARS='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeCode(){let code;do{code=Array.from({length:6},()=>CODE_CHARS[Math.floor(Math.random()*CODE_CHARS.length)]).join('');}while(rooms.has(code));return code;}
function publicPlayers(room){return [...room.players.values()].map(p=>({id:p.id,color:p.color}));}
function leaveRoom(socket){const code=socket.data.roomCode;if(!code)return;const room=rooms.get(code);socket.data.roomCode=null;if(!room)return;room.players.delete(socket.id);socket.leave(code);if(room.hostId===socket.id){io.to(code).emit('room-closed');rooms.delete(code);return;}io.to(code).emit('player-left',{id:socket.id,players:publicPlayers(room)});if(room.players.size===0)rooms.delete(code);}
io.on('connection',socket=>{
 socket.on('create-room',()=>{leaveRoom(socket);const code=makeCode();const room={hostId:socket.id,players:new Map(),mode:'casual'};room.players.set(socket.id,{id:socket.id,color:'#8b6548'});rooms.set(code,room);socket.data.roomCode=code;socket.join(code);socket.emit('room-created',{code,players:publicPlayers(room)});});
 socket.on('join-room',({code}={})=>{code=String(code||'').trim().toUpperCase();const room=rooms.get(code);if(!room){socket.emit('room-error','Room code not found. Check the code and try again.');return;}if(room.players.size>=6){socket.emit('room-full');return;}leaveRoom(socket);room.players.set(socket.id,{id:socket.id,color:'#8b6548'});socket.data.roomCode=code;socket.join(code);socket.emit('room-joined',{code,players:publicPlayers(room),mode:room.mode});socket.to(code).emit('player-joined',{id:socket.id,color:'#8b6548',players:publicPlayers(room)});});
 socket.on('player-state',state=>{const code=socket.data.roomCode;if(!code||!rooms.has(code))return;const clean={id:socket.id,color:'#8b6548',pos:Array.isArray(state?.pos)?state.pos.slice(0,3).map(n=>Number(n)||0):[0,0,0],yaw:Number(state?.yaw)||0,hand0:Array.isArray(state?.hand0)?state.hand0.slice(0,3).map(n=>Number(n)||0):null,hand1:Array.isArray(state?.hand1)?state.hand1.slice(0,3).map(n=>Number(n)||0):null};socket.to(code).emit('player-state',clean);});
 socket.on('set-mode',({mode}={})=>{const code=socket.data.roomCode;const room=rooms.get(code);if(!room||room.hostId!==socket.id)return;if(!['casual','horror','monster'].includes(mode))return;room.mode=mode;io.to(code).emit('mode-changed',{mode});});
 socket.on('disconnect',()=>leaveRoom(socket));
});
app.get('/health',(req,res)=>res.json({ok:true,service:'forest-frenzy-multiplayer',rooms:rooms.size}));
app.use(express.static(__dirname));
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'index.html')));
const port=process.env.PORT||3000;
httpServer.listen(port,'0.0.0.0',()=>console.log(`Forest Frenzy server listening on ${port}`));
