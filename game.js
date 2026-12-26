
function updateHUD(){
 const minutes=Math.floor(clock/60),seconds=Math.floor(clock%60);document.querySelector('#match-clock').textContent=`${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}`;
 document.querySelector('.half-tag').textContent=minutes<45?'1ST HALF':'2ND HALF';
 document.querySelector('#possession-label').textContent=`${homePossession?document.querySelector('#home-name').textContent:document.querySelector('#away-name').textContent} IN POSSESSION`;
 if(activePlayer){document.querySelector('#player-number').textContent=activePlayer.num;document.querySelector('#player-name').textContent=activePlayer.index===6?'A. VALE':activePlayer.index===0?'M. STONE':`PLAYER ${activePlayer.num}`;document.querySelector('#player-role').textContent=activePlayer.index===6?'CAPTAIN · ATTACKING MID':activePlayer.keeper?'GOALKEEPER · NO. 1':'FIRST TEAM · STARTER';document.querySelector('.player-rating').textContent=activePlayer.index===6?'88':'84';}
 const r=document.querySelector('#radar'),ctx=r.getContext('2d');ctx.clearRect(0,0,r.width,r.height);ctx.fillStyle='rgba(49,105,65,.65)';ctx.fillRect(2,2,r.width-4,r.height-4);ctx.strokeStyle='rgba(236,245,228,.72)';ctx.lineWidth=1;ctx.strokeRect(3,3,r.width-6,r.height-6);ctx.beginPath();ctx.moveTo(r.width/2,3);ctx.lineTo(r.width/2,r.height-3);ctx.stroke();ctx.beginPath();ctx.arc(r.width/2,r.height/2,12,0,Math.PI*2);ctx.stroke();
 for(const p of players){const x=4+(p.x+54)/108*(r.width-8),y=4+(p.z+35)/70*(r.height-8);ctx.beginPath();ctx.fillStyle=p.team==='home'?'#d9ff72':'#8fb6ff';ctx.arc(x,y,p===activePlayer?3.1:2,0,Math.PI*2);ctx.fill();}
 const bx=4+(ball.x+54)/108*(r.width-8),by=4+(ball.z+35)/70*(r.height-8);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(bx,by,2.4,0,Math.PI*2);ctx.fill();
 const toast=document.querySelector('#event-toast');if(toastTimer>0){toastTimer-=1/60;if(toastTimer<=0)toast.classList.remove('show');}
}
function rematch(){homeGoals=awayGoals=0;clock=0;document.querySelector('#home-score').textContent='0';document.querySelector('#away-score').textContent='0';document.querySelector('#end-overlay').classList.add('hidden');setupPlayers();ball.x=ball.z=0;ball.y=.48;phase='play';startMatch();}
function animate(now){requestAnimationFrame(animate);const dt=Math.min(.05,(now-lastTime)/1000||.016);lastTime=now;
 if(phase==='play'){
  if(goalPause>0){goalPause-=dt;}else{
   clock+=dt*30;if(clock>=5400){clock=5400;phase='end';document.querySelector('#end-home').textContent=homeGoals;document.querySelector('#end-away').textContent=awayGoals;document.querySelector('#end-title').innerHTML=homeGoals>awayGoals?'A NIGHT TO<br /><em>REMEMBER.</em>':homeGoals===awayGoals?'HONOURS<br /><em>EVEN.</em>':'WE GO<br /><em>AGAIN.</em>';document.querySelector('#end-overlay').classList.remove('hidden');}
   for(const p of players)updatePlayer(p,dt);updateAI(dt);updateBall(dt);
  }
 }
 updateCamera(dt);updateHUD();renderer.render(scene,camera);
}
function onResize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.setSize(innerWidth,innerHeight);}
window.addEventListener('resize',onResize);
window.addEventListener('keydown',e=>{keys[e.code]=true;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.repeat)return;if(e.code==='Space')kickOff();if(e.code==='KeyJ')passBall();if(e.code==='KeyK')shootBall();if(e.code==='KeyL')attemptTackle();if(e.code==='ShiftLeft'||e.code==='ShiftRight')sprintStart();if(e.code==='Escape')document.querySelector('#settings-modal').classList.toggle('hidden');});
window.addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='ShiftLeft'||e.code==='ShiftRight')sprintEnd();});
document.querySelector('#kickoff-button').addEventListener('click',startMatch);
document.querySelector('#settings-button').addEventListener('click',()=>document.querySelector('#settings-modal').classList.remove('hidden'));
document.querySelector('#club-house').addEventListener('click',()=>document.querySelector('#team-modal').classList.remove('hidden'));
document.querySelector('#rematch-button').addEventListener('click',rematch);
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('.modal-backdrop').classList.add('hidden')));
document.querySelectorAll('.mode-option').forEach(option=>option.addEventListener('click',()=>{
 const type=option.dataset.mode;document.querySelector('#team-modal').classList.add('hidden');
 if(type==='teams'){
  teamVariant=(teamVariant+1)%3;const names=['NORTH CITY','HARBOR UNITED','UNION 04'];const colors=['#c8ef76','#f4ad66','#d8e0e8'];document.querySelector('#home-name').textContent=names[teamVariant];document.querySelector('.crest-home').textContent=['A','H','U'][teamVariant];document.querySelector('.home-crest').textContent=['A','H','U'][teamVariant];for(const p of players){if(p.team==='home'){p.group.children[0].material.color.set(colors[teamVariant]);}}notify(`${names[teamVariant]} SELECTED`);return;
 }
 career=type==='career';if(career)notify('CAREER SEASON · MATCH 01');startMatch();
}));
const joy=document.querySelector('#joy-area'),knob=document.querySelector('#joy-knob');let joyPointer=null;
joy.addEventListener('pointerdown',e=>{joyPointer=e.pointerId;joy.setPointerCapture(e.pointerId);moveJoy(e);e.preventDefault();});
joy.addEventListener('pointermove',e=>{if(e.pointerId===joyPointer)moveJoy(e);});
function moveJoy(e){const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,max=r.width*.32;let x=(e.clientX-cx)/max,y=(e.clientY-cy)/max,l=Math.hypot(x,y);if(l>1){x/=l;y/=l;}stick.x=x;stick.y=y;knob.style.transform=`translate(calc(-50% + ${x*max}px),calc(-50% + ${y*max}px)`;}
function releaseJoy(e){if(joyPointer===e.pointerId){joyPointer=null;stick.x=stick.y=0;knob.style.transform='translate(-50%,-50%)';}}
joy.addEventListener('pointerup',releaseJoy);joy.addEventListener('pointercancel',releaseJoy);
document.querySelectorAll('.action-btn').forEach(btn=>{
 const down=e=>{e.preventDefault();const a=btn.dataset.action;if(a==='pass')passBall();if(a==='shoot')shootBall();if(a==='tackle')attemptTackle();if(a==='sprint')sprintStart();};
 btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',sprintEnd);btn.addEventListener('pointercancel',sprintEnd);btn.addEventListener('pointerleave',sprintEnd);
});
init();
requestAnimationFrame(animate);
