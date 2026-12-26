import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const canvasHost=document.querySelector('#game-canvas');
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x07140f);
scene.fog=new THREE.Fog(0x07140f,78,155);
const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,500);
camera.position.set(0,42,62);camera.lookAt(0,0,0);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;canvasHost.appendChild(renderer.domElement);

const clock=(()=>{let v=0;return{get value(){return v},set value(n){v=n}}})();
let clockSec=0,homeGoals=0,awayGoals=0,phase='pre',goalPause=0,career=false,teamVariant=0;
let activePlayer=null,ballOwner=null,homePossession=true,lastTime=performance.now(),kickCooldown=0,toastTimer=0;
const keys={},stick={x:0,y:0};
const players=[];

const pitch=new THREE.Mesh(new THREE.PlaneGeometry(108,70),new THREE.MeshStandardMaterial({color:0x2d7b48,roughness:.92}));pitch.rotation.x=-Math.PI/2;pitch.receiveShadow=true;scene.add(pitch);
scene.add(new THREE.HemisphereLight(0xdcefff,0x172318,2));
const sun=new THREE.DirectionalLight(0xfff0d1,3.5);sun.position.set(-25,55,35);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-70;sun.shadow.camera.right=70;sun.shadow.camera.top=45;sun.shadow.camera.bottom=-45;scene.add(sun);

function stripeField(){for(let i=-54;i<54;i+=9){const s=new THREE.Mesh(new THREE.PlaneGeometry(9,70),new THREE.MeshStandardMaterial({color:i%18===-54?0x347f50:0x2f7848,roughness:1}));s.rotation.x=-Math.PI/2;s.position.set(i+4.5,.012,0);s.receiveShadow=true;scene.add(s)}}
stripeField();
function lineRect(w,d,thickness=0.18){const g=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-w/2,.025,-d/2),new THREE.Vector3(w/2,.025,-d/2),new THREE.Vector3(w/2,.025,d/2),new THREE.Vector3(-w/2,.025,d/2),new THREE.Vector3(-w/2,.025,-d/2)]);const m=new THREE.Line(new THREE.LineBasicMaterial({color:0xeaf3df}),g);scene.add(m)}
lineRect(108,70);lineRect(18.32,40.32);lineRect(18.32,40.32);scene.add(makeLine(0,-35,0,35));
function makeLine(x1,z1,x2,z2){const g=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x1,.026,z1),new THREE.Vector3(x2,.026,z2)]);const l=new THREE.Line(new THREE.LineBasicMaterial({color:0xeaf3df}),g);scene.add(l);return l}
makeLine(-54,14,-54,35);makeLine(-54,-14,-54,-35);makeLine(54,14,54,35);makeLine(54,-14,54,-35);makeLine(-54,14,-54,-14);makeLine(54,14,54,-14);makeCircle(9.15);
function makeCircle(r){const pts=[];for(let i=0;i<=64;i++){const a=i/64*Math.PI*2;pts.push(new THREE.Vector3(Math.cos(a)*r,.027,Math.sin(a)*r))}const g=new THREE.BufferGeometry().setFromPoints(pts);scene.add(new THREE.Line(new THREE.LineBasicMaterial({color:0xeaf3df}),g))}

function makeGoal(x){const group=new THREE.Group();const mat=new THREE.MeshStandardMaterial({color:0xeef5e8,roughness:.5});for(const z of [-3.66,3.66])for(const y of [0,2.44]){const post=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,2.44,8),mat);post.position.set(x,y,z);group.add(post)}const bar=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,7.32,8),mat);bar.rotation.x=Math.PI/2;bar.position.set(x,2.44,0);group.add(bar);const net=new THREE.Mesh(new THREE.PlaneGeometry(7.32,2.44,8,4),new THREE.MeshBasicMaterial({color:0xcbd7ce,wireframe:true,transparent:true,opacity:.35,side:THREE.DoubleSide}));net.position.set(x+(x>0?-2:-2),1.22,0);net.rotation.y=x>0?Math.PI/2:-Math.PI/2;group.add(net);scene.add(group)}
makeGoal(-54);makeGoal(54);

for(let i=0;i<18;i++){const stand=new THREE.Mesh(new THREE.CylinderGeometry(78-i*1.7,88-i*1.7,3,48,1,true),new THREE.MeshStandardMaterial({color:i%2?0x102c25:0x18372e,roughness:.8,side:THREE.DoubleSide}));stand.position.y=5+i*2.1;scene.add(stand)}
for(let i=0;i<28;i++){const light=new THREE.PointLight(i%2?0xd8efff:0xfff1c4,8,70);const a=i/28*Math.PI*2;light.position.set(Math.cos(a)*72,38,Math.sin(a)*72);scene.add(light)}

const ball=new THREE.Mesh(new THREE.SphereGeometry(.55,18,12),new THREE.MeshStandardMaterial({color:0xf7f7ef,roughness:.45}));ball.castShadow=true;scene.add(ball);const ballState={x:0,y:.55,z:0,vx:0,vy:0,vz:0,owner:null};

function makePlayer(team,index,keeper=false){const g=new THREE.Group();const shirtMat=new THREE.MeshStandardMaterial({color:team==='home'?0xc8ef76:0x4e78d4,roughness:.68});const shortsMat=new THREE.MeshStandardMaterial({color:team==='home'?0x10251d:0xf4f4eb,roughness:.75});const skin=new THREE.MeshStandardMaterial({color:index%3===0?0x7e5539:index%3===1?0xd0a27c:0x563827,roughness:.85});const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.52,1.05,4,8),shirtMat);torso.position.y=1.9;torso.castShadow=true;g.add(torso);const shorts=new THREE.Mesh(new THREE.CapsuleGeometry(.58,.38,4,8),shortsMat);shorts.position.y=.95;shorts.castShadow=true;g.add(shorts);const head=new THREE.Mesh(new THREE.SphereGeometry(.38,10,8),skin);head.position.y=3.05;head.castShadow=true;g.add(head);for(const sx of [-.46,.46]){const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.15,.75,3,6),skin);leg.position.set(sx,.42,0);leg.castShadow=true;g.add(leg)}g.scale.setScalar(keeper?1.07:.94);scene.add(g);return{team,index,keeper,num:keeper?1:index===6?10:index+2,group:g,x:0,z:0,baseX:0,baseZ:0,vx:0,vz:0,stamina:1};}
function setupPlayers(){for(const p of players){scene.remove(p.group)}players.length=0;
const homePositions=[[-48,0],[-36,-23],[-37,-8],[-37,8],[-36,23],[-20,-20],[-20,0],[-20,20],[-5,-17],[-5,0],[-5,17]];
const awayPositions=[[48,0],[36,23],[37,8],[37,-8],[36,-23],[20,20],[20,0],[20,-20],[5,17],[5,0],[5,-17]];
for(let i=0;i<11;i++){const hp=makePlayer('home',i,i===0),ap=makePlayer('away',i,i===0);Object.assign(hp,{x:homePositions[i][0],z:homePositions[i][1],baseX:homePositions[i][0],baseZ:homePositions[i][1]});Object.assign(ap,{x:awayPositions[i][0],z:awayPositions[i][1],baseX:awayPositions[i][0],baseZ:awayPositions[i][1]});hp.group.position.set(hp.x,0,hp.z);ap.group.position.set(ap.x,0,ap.z);players.push(hp,ap)}activePlayer=players.find(p=>p.team==='home'&&!p.keeper);}

function notify(text){const toast=document.querySelector('#event-toast');toast.innerHTML=`<span></span>${text}`;toast.classList.add('show');toastTimer=2.2}
function setOwner(p){ballOwner=p;homePossession=p?.team==='home';if(p){p.group.add(ball);ball.position.set(.6,.55,0);ballState.owner=p;ballState.vx=ballState.vy=ballState.vz=0;if(p.team==='home')activePlayer=p}else{scene.add(ball);ballState.owner=null}}
function kickOff(){if(phase==='pre'||phase==='paused'){startMatch()}}
function startMatch(){phase='play';document.querySelector('#pre-match')?.classList.add('hidden');document.querySelector('#match-hint')?.classList.add('hidden');document.querySelector('#mode-label').textContent=career?'CAREER':'MATCHDAY';if(!ballOwner){const kickoff=players.find(p=>p.team==='home'&&p.index===6);setOwner(kickoff)}notify('KICK OFF')}

function sprintStart(){if(activePlayer)activePlayer.sprinting=true}
function sprintEnd(){for(const p of players)p.sprinting=false}
function passBall(){if(!activePlayer||ballOwner!==activePlayer)return;const mates=players.filter(p=>p.team==='home'&&p!==activePlayer&&!p.keeper).sort((a,b)=>Math.hypot(a.x-activePlayer.x,a.z-activePlayer.z)-Math.hypot(b.x-activePlayer.x,b.z-activePlayer.z));let target=mates.find(p=>p.x>activePlayer.x)||mates[0];if(!target)return;setOwner(null);const dx=target.x-activePlayer.x,dz=target.z-activePlayer.z,d=Math.hypot(dx,dz)||1;ballState.vx=dx/d*18;ballState.vz=dz/d*18;ballState.vy=5;kickCooldown=.35;notify('PASS')}
function shootBall(){if(!activePlayer||ballOwner!==activePlayer)return;setOwner(null);const dx=54-activePlayer.x,dz=-activePlayer.z*.12,d=Math.hypot(dx,dz)||1;ballState.vx=dx/d*26;ballState.vz=dz/d*26;ballState.vy=8;kickCooldown=.45;notify('SHOT')}
function attemptTackle(){if(!activePlayer)return;for(const p of players){if(p.team==='away'&&Math.hypot(p.x-activePlayer.x,p.z-activePlayer.z)<3.2){if(ballOwner===p)setOwner(activePlayer);notify('TACKLE WON');return}}notify('TACKLE')}

function updatePlayer(p,dt){p.group.position.set(p.x,0,p.z);p.group.rotation.y=Math.atan2(p.vx,p.vz||.001);
 if(p.team==='home'&&p===activePlayer){const dx=((keys.KeyD||0)-(keys.KeyA||0))+stick.x,dz=((keys.KeyS||0)-(keys.KeyW||0))+stick.y;const l=Math.hypot(dx,dz)||1;const sp=(p.sprinting?14:9)*(p.stamina>.15?1:.65);p.vx=dx/l*sp;p.vz=dz/l*sp;p.x+=p.vx*dt;p.z+=p.vz*dt;p.stamina=Math.max(.08,Math.min(1,p.stamina+(p.sprinting?-dt*.18:dt*.1)))}}
function updateAI(dt){for(const p of players){if(p.team==='home'&&p===activePlayer)continue;let tx=p.baseX,tz=p.baseZ;if(p.team==='home'){if(ballOwner?.team==='home'&&p.index!==0){tx=(p.baseX+ballState.x)*.18+p.baseX*.82;tz=(p.baseZ+ballState.z)*.12+p.baseZ*.88}else if(!homePossession){tx+=(ballState.x-p.baseX)*.13;tz+=(ballState.z-p.baseZ)*.13}}else{if(ballOwner?.team==='away'&&p.index!==0){tx=(p.baseX+ballState.x)*.16+p.baseX*.84;tz=(p.baseZ+ballState.z)*.12+p.baseZ*.88}else if(homePossession){tx+=(ballState.x-p.baseX)*.15;tz+=(ballState.z-p.baseZ)*.15}}
if(p.keeper){tx=p.team==='home'?-51:51;tz=THREE.MathUtils.clamp(ballState.z,-3,3);tx+=p.team==='home'?Math.abs(ballState.x+54)<12?0.8:0:Math.abs(ballState.x-54)<12?-0.8:0}
let dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz)||1;if(d>1.2){p.vx=dx/d*(p.keeper?6:5);p.vz=dz/d*(p.keeper?6:5);p.x+=p.vx*dt;p.z+=p.vz*dt}else p.vx=p.vz=0;p.group.position.set(p.x,0,p.z);p.group.rotation.y=Math.atan2(p.vx,p.vz||.001)
}
if(ballOwner){return}
for(const p of players){if(p.keeper||Math.hypot(p.x-ballState.x,p.z-ballState.z)>1.25)continue;if(kickCooldown<=0){setOwner(p);notify(p.team==='home'?`${p.team.toUpperCase()} BALL`:'OPPOSITION BALL');break}}
}

function resetKickoff(side){ballState.x=0;ballState.y=.55;ballState.z=0;ballState.vx=ballState.vy=ballState.vz=0;setOwner(null);scene.add(ball);ball.position.set(0,.55,0);for(const p of players){p.x=p.baseX;p.z=p.baseZ;p.group.position.set(p.x,0,p.z)}const opener=players.find(p=>p.team===side&&p.index===6);setOwner(opener);goalPause=1.2}
function score(team){if(goalPause>0)return;if(team==='home'){homeGoals++;document.querySelector('#home-score').textContent=homeGoals;notify('GOAL · NORTH CITY')}else{awayGoals++;document.querySelector('#away-score').textContent=awayGoals;notify('GOAL · REAL AZUL')}goalPause=2.2;resetKickoff(team==='home'?'away':'home')}

function updateBall(dt){kickCooldown=Math.max(0,kickCooldown-dt);if(ballOwner){const p=ballOwner;p.group.add(ball);ball.position.set(.6,.55,0);ballState.x=p.x+.6;ballState.z=p.z;ballState.y=.55;return}
ballState.vy-=18*dt;ballState.x+=ballState.vx*dt;ballState.y+=ballState.vy*dt;ballState.z+=ballState.vz*dt;ballState.vx*=Math.pow(.985,dt*60);ballState.vz*=Math.pow(.985,dt*60);
if(ballState.y<.55){ballState.y=.55;if(ballState.vy<-2)ballState.vy=-ballState.vy*.38;else ballState.vy=0}
ballState.x=THREE.MathUtils.clamp(ballState.x,-53.7,53.7);if(Math.abs(ballState.z)>34.7){ballState.z=THREE.MathUtils.sign(ballState.z)*34.7;ballState.vz*=-.35}
for(const p of players){if(!p.keeper||Math.hypot(p.x-ballState.x,p.z-ballState.z)>2.1)continue;if(p.team==='home'&&ballState.x<-49&&ballState.z>-4&&ballState.z<4||p.team==='away'&&ballState.x>49&&ballState.z>-4&&ballState.z<4){const dx=p.x-ballState.x,dz=p.z-ballState.z,d=Math.hypot(dx,dz)||1;ballState.vx=dx/d*10;ballState.vz=dz/d*10;ballState.vy=5;notify('SAVE');return}}
if(ballState.x<=-53.8&&ballState.z>-3.66&&ballState.z<3.66&&ballState.y<2.6){score('away')}
if(ballState.x>=53.8&&ballState.z>-3.66&&ballState.z<3.66&&ballState.y<2.6){score('home')}
ball.position.set(ballState.x,ballState.y,ballState.z);}

function updateCamera(dt){const target=activePlayer?new THREE.Vector3(activePlayer.x,0,activePlayer.z):new THREE.Vector3(ballState.x,0,ballState.z);const lookAhead=ballOwner?.team==='home'?12:0;const desired=new THREE.Vector3(target.x*.25+lookAhead,34,target.z+47);camera.position.lerp(desired,Math.min(1,dt*2.2));camera.lookAt(target.x*.35,0,target.z*.15)}

function updateHUD(){const minutes=Math.floor(clockSec/60),seconds=Math.floor(clockSec%60);document.querySelector('#match-clock').textContent=`${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}`;document.querySelector('.half-tag').textContent=minutes<45?'1ST HALF':'2ND HALF';document.querySelector('#possession-label').textContent=`${homePossession?'NORTH CITY':'REAL AZUL'} IN POSSESSION`;if(activePlayer){document.querySelector('#player-number').textContent=activePlayer.num;document.querySelector('#player-name').textContent=activePlayer.index===6?'A. VALE':activePlayer.keeper?'M. STONE':`PLAYER ${activePlayer.num}`;document.querySelector('#player-role').textContent=activePlayer.keeper?'GOALKEEPER · NO. 1':activePlayer.index===6?'CAPTAIN · ATTACKING MID':'FIRST TEAM · STARTER'}const r=document.querySelector('#radar'),ctx=r.getContext('2d');ctx.clearRect(0,0,r.width,r.height);ctx.fillStyle='rgba(49,105,65,.75)';ctx.fillRect(2,2,r.width-4,r.height-4);ctx.strokeStyle='rgba(236,245,228,.8)';ctx.strokeRect(3,3,r.width-6,r.height-6);ctx.beginPath();ctx.moveTo(r.width/2,3);ctx.lineTo(r.width/2,r.height-3);ctx.stroke();ctx.beginPath();ctx.arc(r.width/2,r.height/2,12,0,Math.PI*2);ctx.stroke();for(const p of players){const x=4+(p.x+54)/108*(r.width-8),y=4+(p.z+35)/70*(r.height-8);ctx.beginPath();ctx.fillStyle=p.team==='home'?0:'#8fb6ff';ctx.fillStyle=p.team==='home'?'#d9ff72':'#8fb6ff';ctx.arc(x,y,p===activePlayer?3.1:2,0,Math.PI*2);ctx.fill()}const bx=4+(ballState.x+54)/108*(r.width-8),by=4+(ballState.z+35)/70*(r.height-8);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(bx,by,2.4,0,Math.PI*2);ctx.fill();if(toastTimer>0){toastTimer-=1/60;if(toastTimer<=0)document.querySelector('#event-toast').classList.remove('show')}}

function animate(now){requestAnimationFrame(animate);const dt=Math.min(.05,(now-lastTime)/1000||.016);lastTime=now;if(phase==='play'){if(goalPause>0){goalPause-=dt}else{clockSec+=dt*30;if(clockSec>=5400){clockSec=5400;phase='end';document.querySelector('#end-home').textContent=homeGoals;document.querySelector('#end-away').textContent=awayGoals;document.querySelector('#end-title').innerHTML=homeGoals>awayGoals?'A NIGHT TO<br /><em>REMEMBER.</em>':homeGoals===awayGoals?'HONOURS<br /><em>EVEN.</em>':'WE GO<br /><em>AGAIN.</em>';document.querySelector('#end-overlay').classList.remove('hidden')}for(const p of players)updatePlayer(p,dt);updateAI(dt);updateBall(dt)}}updateCamera(dt);updateHUD();renderer.render(scene,camera)}

function rematch(){homeGoals=awayGoals=0;clockSec=0;document.querySelector('#home-score').textContent='0';document.querySelector('#away-score').textContent='0';document.querySelector('#end-overlay').classList.add('hidden');setupPlayers();ballState.x=ballState.z=0;ballState.y=.55;phase='play';startMatch()}

window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.setSize(innerWidth,innerHeight)});
window.addEventListener('keydown',e=>{keys[e.code]=true;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.repeat)return;if(e.code==='Space')kickOff();if(e.code==='KeyJ')passBall();if(e.code==='KeyK')shootBall();if(e.code==='KeyL')attemptTackle();if(e.code==='ShiftLeft'||e.code==='ShiftRight')sprintStart();if(e.code==='Escape')document.querySelector('#settings-modal').classList.toggle('hidden')});
window.addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='ShiftLeft'||e.code==='ShiftRight')sprintEnd()});
document.querySelector('#kickoff-button').addEventListener('click',startMatch);
document.querySelector('#settings-button').addEventListener('click',()=>document.querySelector('#settings-modal').classList.remove('hidden'));
document.querySelector('#club-house').addEventListener('click',()=>document.querySelector('#team-modal').classList.remove('hidden'));
document.querySelector('#rematch-button').addEventListener('click',rematch);
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('.modal-backdrop').classList.add('hidden')));
document.querySelectorAll('.mode-option').forEach(option=>option.addEventListener('click',()=>{const type=option.dataset.mode;document.querySelector('#team-modal').classList.add('hidden');if(type==='teams'){teamVariant=(teamVariant+1)%3;const names=['NORTH CITY','HARBOR UNITED','UNION 04'],colors=[0xc8ef76,0xf4ad66,0xd8e0e8];document.querySelector('#home-name').textContent=names[teamVariant];document.querySelector('.crest-home').textContent=['A','H','U'][teamVariant];document.querySelector('.home-crest').textContent=['A','H','U'][teamVariant];for(const p of players)if(p.team==='home')p.group.children[0].material.color.setHex(colors[teamVariant]);notify(`${names[teamVariant]} SELECTED`);return}career=type==='career';if(career)notify('CAREER SEASON · MATCH 01');startMatch()}));
const joy=document.querySelector('#joy-area'),knob=document.querySelector('#joy-knob');let joyPointer=null;
joy.addEventListener('pointerdown',e=>{joyPointer=e.pointerId;joy.setPointerCapture(e.pointerId);moveJoy(e);e.preventFocus?.() ;e.preventDefault()});joy.addEventListener('pointermove',e=>{if(e.pointerId===joyPointer)moveJoy(e)});function moveJoy(e){const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,max=r.width*.32;let x=(e.clientX-cx)/max,y=(e.clientY-cy)/max,l=Math.hypot(x,y);if(l>1){x/=l;y/=l}stick.x=x;stick.y=y;knob.style.transform=`translate(calc(-50% + ${x*max}px),calc(-50% + ${y*max}px)`}function releaseJoy(e){if(joyPointer===e.pointerId){joyPointer=null;stick.x=stick.y=0;knob.style.transform='translate(-50%,-50%)'}}joy.addEventListener('pointerup',releaseJoy);joy.addEventListener('pointercancel',releaseJoy);
document.querySelectorAll('.action-btn').forEach(btn=>{const down=e=>{e.preventDefault();const a=btn.dataset.action;if(a==='pass')passBall();if(a==='shoot')shootBall();if(a==='tackle')attemptTackle();if(a==='sprint')sprintStart()};btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',()=>{if(btn.dataset.action==='sprint')sprintEnd()});btn.addEventListener('pointercancel',()=>{if(btn.dataset.action==='sprint')sprintEnd()})});

setupPlayers();updateHUD();requestAnimationFrame(animate);
