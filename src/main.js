import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { VRButton } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/webxr/VRButton.js';
import { io } from 'https://cdn.jsdelivr.net/npm/socket.io-client@4.8.1/+esm';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ac5d0);
scene.fog = new THREE.Fog(0x9ac5d0, 28, 95);
const camera = new THREE.PerspectiveCamera(75, innerWidth/innerHeight, .1, 150);
camera.position.set(0,1.7,12);
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.setSize(innerWidth,innerHeight);
renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));

scene.add(new THREE.HemisphereLight(0xd9f3ff,0x34442a,2));
const sun=new THREE.DirectionalLight(0xfff0cf,2.1);sun.position.set(-15,28,12);scene.add(sun);
const mat=(c,r=.9)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
const ground=new THREE.Mesh(new THREE.PlaneGeometry(100,100),mat(0x456b3c));ground.rotation.x=-Math.PI/2;ground.position.y=-.12;scene.add(ground);
const trunkMat=mat(0x68452c), leafMats=[mat(0x28623b),mat(0x397a42),mat(0x1f5134)];
const rockMat=mat(0x777d75), wallMat=mat(0x626b68);
function tree(x,z,s=1){
 const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(s);
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.28,.42,3,7),trunkMat);trunk.position.y=1.5;g.add(trunk);
 for(let i=0;i<3;i++){const crown=new THREE.Mesh(new THREE.ConeGeometry(1.65-i*.25,2.5,7),leafMats[(i+Math.floor(Math.random()*3))%3]);crown.position.y=3.1+i*.8;g.add(crown);}
 scene.add(g);
}
for(let i=0;i<48;i++){let x=(Math.random()-.5)*72,z=(Math.random()-.5)*72;if(Math.abs(x)<8&&Math.abs(z)<8)x+=13;tree(x,z,.65+Math.random()*1.25);}
function rock(x,y,z,s){const m=new THREE.Mesh(new THREE.DodecahedronGeometry(s,0),rockMat);m.position.set(x,y,z);m.rotation.set(Math.random(),Math.random(),Math.random());scene.add(m);}
for(let i=0;i<24;i++)rock((Math.random()-.5)*65,.45,(Math.random()-.5)*65,.5+Math.random()*1.1);
function wall(x,y,z,sx,sy,sz){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),wallMat);m.position.set(x,y,z);scene.add(m);}
wall(0,3,-42,86,6,1.5);wall(0,3,42,86,6,1.5);wall(-42,3,0,1.5,6,86);wall(42,3,0,1.5,6,86);

// Safe area
const safe=new THREE.Group();safe.position.set(0,0,9);scene.add(safe);
const pad=new THREE.Mesh(new THREE.CylinderGeometry(5,5,.25,32),mat(0x246b83));safe.add(pad);
const ring=new THREE.Mesh(new THREE.TorusGeometry(4.3,.15,8,48),new THREE.MeshStandardMaterial({color:0x52d8ff,emissive:0x126080}));ring.rotation.x=Math.PI/2;ring.position.y=.25;safe.add(ring);

// Local player body and hands
const player={pos:new THREE.Vector3(0,1.7,12),yaw:0,pitch:0};
const avatarMat=mat(0x8b6548), darkMat=mat(0x35251c);
const body=new THREE.Mesh(new THREE.CapsuleGeometry(.32,.65,4,8),avatarMat);scene.add(body);body.visible=false;
const head=new THREE.Mesh(new THREE.SphereGeometry(.25,12,10),avatarMat);scene.add(head);head.visible=false;
const handMeshes=[];
for(let i=0;i<2;i++){const h=new THREE.Mesh(new THREE.SphereGeometry(.16,12,10),avatarMat);scene.add(h);handMeshes.push(h);}
const controllers=[renderer.xr.getController(0),renderer.xr.getController(1)];
const grips=[renderer.xr.getControllerGrip(0),renderer.xr.getControllerGrip(1)];
controllers.forEach(c=>scene.add(c));grips.forEach(g=>scene.add(g));
const handWorld=[new THREE.Vector3(),new THREE.Vector3()];
let previousHands=[null,null], lastPush=[0,0];

// A hand touching the floor or a nearby tree/rock/wall can push the player opposite
// the controller's movement. This is a simple starter approximation of arm locomotion.
function handHasContact(p){
 if(p.y<.48)return true;
 if(Math.abs(p.x)>39.5||Math.abs(p.z)>39.5)return true;
 const dx=p.x-player.pos.x,dz=p.z-player.pos.z;
 if(Math.hypot(dx,dz)<.48 && p.y<player.pos.y-.45)return true;
 // Trunks are approximated as touchable columns.
 // Forest obstacle collision is deliberately forgiving for this prototype.
 return false;
}
function applyArmLocomotion(dt){
 const session=renderer.xr.getSession();
 if(!session)return;
 for(let i=0;i<2;i++){
  controllers[i].getWorldPosition(handWorld[i]);
  if(previousHands[i]===null){previousHands[i]=handWorld[i].clone();continue;}
  const delta=handWorld[i].clone().sub(previousHands[i]);
  const touching=handHasContact(handWorld[i]);
  if(touching && delta.lengthSq()>.00002){
   const push=delta.clone().multiplyScalar(-1.45);
   push.y=0;
   player.pos.add(push);
   player.pos.y=THREE.MathUtils.clamp(player.pos.y+Math.max(0,-delta.y)*.65,1.25,3.2);
  }
  previousHands[i].copy(handWorld[i]);
 }
 // Keep the player's feet above the floor.
 player.pos.y=THREE.MathUtils.max(player.pos.y,1.25);
}

// Simple local horror creature
const monster=new THREE.Group();
const monsterBody=new THREE.Mesh(new THREE.SphereGeometry(.8,12,10),mat(0x251c29));monsterBody.position.y=1.1;monster.add(monsterBody);
const monsterHead=new THREE.Mesh(new THREE.SphereGeometry(.55,12,10),mat(0x38202d));monsterHead.position.set(0,2,0);monster.add(monsterHead);
for(const x of [-.22,.22]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.09,8,8),new THREE.MeshBasicMaterial({color:0xff3344}));eye.position.set(x,2.08,-.48);monster.add(eye);}
monster.visible=false;scene.add(monster);

// Online multiplayer: Socket.IO server assigns short room codes and relays player state.
const networkStatus=document.getElementById('network-status');
let socket=null, roomCode=null, isHost=false, roomPlayers=[];
const remotePlayers=new Map();
const myId=()=>socket?.id||'local';
function makeRemote(id, color){
 const group=new THREE.Group();
 const avatarMatRemote=new THREE.MeshStandardMaterial({color:color||0x9aafcf});
 const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.32,.65,4,8),avatarMatRemote);torso.position.y=1.1;group.add(torso);
 const h=new THREE.Mesh(new THREE.SphereGeometry(.25,10,8),avatarMatRemote);h.position.y=1.75;group.add(h);
 const hands=[];for(let i=0;i<2;i++){const hand=new THREE.Mesh(new THREE.SphereGeometry(.15,8,8),avatarMatRemote);group.add(hand);hands.push(hand);}
 scene.add(group);remotePlayers.set(id,{group,hands});
}
function removeRemote(id){const a=remotePlayers.get(id);if(a){scene.remove(a.group);remotePlayers.delete(id);}}
function updateRoomUI(players){
 roomPlayers=players||[];
 networkStatus.textContent=`Room ${roomCode} · ${roomPlayers.length}/6 players`+(isHost?' · You are host':'');
}
function connectSocket(){
 if(socket)return socket;
 socket=io({transports:['websocket','polling']});
 socket.on('connect',()=>{networkStatus.textContent='Connected to online server';});
 socket.on('connect_error',()=>{networkStatus.textContent='Cannot reach multiplayer server. Is it deployed or running?';});
 socket.on('room-created',data=>{roomCode=data.code;isHost=true;document.getElementById('room-code').value=roomCode;updateRoomUI(data.players);});
 socket.on('room-joined',data=>{roomCode=data.code;isHost=false;updateRoomUI(data.players);for(const p of data.players){if(p.id!==socket.id&&!remotePlayers.has(p.id))makeRemote(p.id,p.color);}});
 socket.on('player-joined',p=>{if(p.id!==socket.id&&!remotePlayers.has(p.id))makeRemote(p.id,p.color);updateRoomUI(p.players);});
 socket.on('player-left',data=>{removeRemote(data.id);updateRoomUI(data.players);});
 socket.on('player-state',data=>{
  if(data.id===socket.id)return;
  if(!remotePlayers.has(data.id))makeRemote(data.id,data.color);
  const a=remotePlayers.get(data.id);a.group.position.set(data.pos[0],0,data.pos[2]);a.group.rotation.y=data.yaw||0;
  a.group.children[1].position.y=data.pos[1]+.05;
  if(data.hand0)a.hands[0].position.set(data.hand0[0]-data.pos[0],data.hand0[1],data.hand0[2]-data.pos[2]);
  if(data.hand1)a.hands[1].position.set(data.hand1[0]-data.pos[0],data.hand1[1],data.hand1[2]-data.pos[2]);
 });
 socket.on('room-error',msg=>{networkStatus.textContent=msg;});
 socket.on('room-full',()=>{networkStatus.textContent='That room is full (6 players max)';});
 socket.on('room-closed',()=>{networkStatus.textContent='Host left. Room closed.';roomCode=null;isHost=false;});
 socket.on('mode-changed',data=>{setMode(data.mode);notice.textContent=data.mode==='monster'?'The host selected the monster.':'The host changed the game mode.';});
 return socket;
}
function createRoom(){const s=connectSocket();networkStatus.textContent='Creating online room…';s.emit('create-room');}
function joinRoom(){const code=document.getElementById('room-code').value.trim().toUpperCase();if(!code){networkStatus.textContent='Enter a room code first';return;}const s=connectSocket();networkStatus.textContent='Joining room…';s.emit('join-room',{code});}
document.getElementById('create-room').onclick=()=>{if(!roomCode)createRoom();};
document.getElementById('join-room').onclick=()=>{if(!roomCode)joinRoom();};
function broadcastSnapshot(){if(!socket?.connected||!roomCode)return;const p=renderer.xr.isPresenting?player.pos:camera.position;socket.emit('player-state',{pos:[p.x,p.y,p.z],yaw:player.yaw,hand0:[handWorld[0].x,handWorld[0].y,handWorld[0].z],hand1:[handWorld[1].x,handWorld[1].y,handWorld[1].z]});}
function requestModeChange(nextMode){if(!socket?.connected||!roomCode){setMode(nextMode);return;}if(isHost)socket.emit('set-mode',{mode:nextMode});else networkStatus.textContent='Only the room owner can change the shared mode';}
let lastNetworkSend=0;
function sendNetworkState(now){if(now-lastNetworkSend>50){broadcastSnapshot();lastNetworkSend=now;}}

// Mode UI
let mode='casual';
const status=document.getElementById('status'),notice=document.getElementById('notice'),menu=document.getElementById('menu');
function setMode(m){mode=m;monster.visible=m!=='casual';notice.textContent=m==='horror'?'The creature is awake. Stay away from it.':m==='monster'?'Local demo: you are the monster.':'Explore the forest and find the safe zone.';status.textContent='Mode: '+m[0].toUpperCase()+m.slice(1);}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{requestModeChange(b.dataset.mode);menu.style.display='none';});

// Desktop fallback
let keys={},dragging=false;
addEventListener('keydown',e=>keys[e.key.toLowerCase()]=true);addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
renderer.domElement.addEventListener('click',()=>{if(!renderer.xr.isPresenting)renderer.domElement.requestPointerLock?.();});
document.addEventListener('pointerlockchange',()=>dragging=document.pointerLockElement===renderer.domElement);
document.addEventListener('mousemove',e=>{if(dragging){player.yaw-=e.movementX*.002;player.pitch=THREE.MathUtils.clamp(player.pitch-e.movementY*.002,-1.2,1.2);}});
document.getElementById('enter-vr').onclick=()=>{menu.style.display='none';};
function nearSafe(){return Math.hypot(player.pos.x,player.pos.z-9)<5.2;}
let caughtCooldown=0,lastTime=performance.now();
renderer.setAnimationLoop(()=>{
 const now=performance.now(),dt=Math.min((now-lastTime)/1000,.04);lastTime=now;
 if(renderer.xr.isPresenting){
  applyArmLocomotion(dt);
  const xrCam=renderer.xr.getCamera(camera);xrCam.getWorldPosition(camera.position);
  camera.position.copy(xrCam.position);
  player.yaw=0;
  controllers.forEach((c,i)=>{c.getWorldPosition(handWorld[i]);handMeshes[i].position.copy(handWorld[i]);});
  body.visible=false;head.visible=false;
 }else{
  const f=new THREE.Vector3(-Math.sin(player.yaw),0,-Math.cos(player.yaw)),r=new THREE.Vector3(Math.cos(player.yaw),0,-Math.sin(player.yaw));
  if(keys.w)player.pos.addScaledVector(f,dt*7);if(keys.s)player.pos.addScaledVector(f,-dt*7);if(keys.a)player.pos.addScaledVector(r,-dt*7);if(keys.d)player.pos.addScaledVector(r,dt*7);
  camera.position.copy(player.pos);camera.rotation.order='YXZ';camera.rotation.set(player.pitch,player.yaw,0);
  body.visible=true;head.visible=true;body.position.set(player.pos.x,player.pos.y-1.1,player.pos.z);head.position.set(player.pos.x,player.pos.y-.45,player.pos.z);
  handMeshes[0].position.set(player.pos.x-.45,player.pos.y-.5,player.pos.z-.35);handMeshes[1].position.set(player.pos.x+.45,player.pos.y-.5,player.pos.z-.35);
  handWorld[0].copy(handMeshes[0].position);handWorld[1].copy(handMeshes[1].position);
 }
 player.pos.x=THREE.MathUtils.clamp(player.pos.x,-39,39);player.pos.z=THREE.MathUtils.clamp(player.pos.z,-39,39);
 if(mode==='horror'&&!nearSafe()){
  const target=new THREE.Vector3(player.pos.x,0,player.pos.z);monster.position.lerp(target,dt*.42);monster.lookAt(player.pos.x,0,player.pos.z);
  if(monster.position.distanceTo(target)<1.4&&caughtCooldown<=0){player.pos.set(0,1.7,12);caughtCooldown=2;notice.textContent='Caught! You are back at the safe zone.';menu.style.display='block';}
 }
 caughtCooldown=Math.max(0,caughtCooldown-dt);
 status.textContent=`Mode: ${mode[0].toUpperCase()+mode.slice(1)} · ${nearSafe()?'Safe zone':''}`;
 sendNetworkState(now);
 renderer.render(scene,camera);
});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
