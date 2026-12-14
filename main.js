import { Tree, presents } from './tree.js';
import { renderer } from './renderer.js';
import { Night } from './night.js';
import { Music } from './music.js';
import { setupCard } from './card.js';

const $ = id=>document.getElementById(id);
const canvas=$('tree');
const tree=new Tree(), night=new Night(), music=new Music();
const prefersCalm=matchMedia('(prefers-reduced-motion: reduce)');
const actions=document.querySelector('.actions');
const main=document.querySelector('main');
let pixel=1, time=0, last=0, grabbed=null, lastTrail=0;
let noticeTimer;
function notify(message) {
  const el=$('notice');
  el.textContent=message;
  el.classList.add('visible');
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>el.classList.remove('visible'),2200);
}

function toggle(btn,on,title) {
  btn.setAttribute('aria-pressed',String(on));
  btn.setAttribute('aria-label',title);
  btn.title=title;
}

function resize() {
  const {width:w,height:h}=canvas.getBoundingClientRect();
  if (!w || !h) return;
  pixel=Math.min(devicePixelRatio||1,2.5,Math.sqrt(3250000/(w*h)));
  canvas.width=Math.round(w*pixel);
  canvas.height=Math.round(h*pixel);
  const inset=Number.parseFloat(getComputedStyle(document.querySelector('.settings')).top);
  tree.resize(canvas.width,canvas.height,actions.getBoundingClientRect().top*pixel,
    Math.max(0,inset-h*.044)*pixel);
  night.resize(w,h);
}

function celebrate(heart=false) {
  if (!night.celebrate(time,heart)) return;
  if (prefersCalm.matches) {
    night.fireworks=night.fireworks.slice(0,2);
    night.showUntil=time+2.5;
  }
  tree.light(time,tree.cx,tree.cy);
  music.chime(true);
}

function toggleSpread() {
  const open=tree.toggleSpread(prefersCalm.matches);
  main.classList.toggle('dispersed',open);
  $('spread').querySelector('span').textContent=open ? '聚拢' : '散开';
  $('spread').title=open ? '聚拢圣诞树' : '散开圣诞树';
  music.chime(true);
}
$('spread').onclick=toggleSpread;

function tap(x,y) {
  const target=tree.pick(x*pixel,y*pixel);
  if(target==='gather') {
    toggleSpread();
  } else if(target==='sky') {
    night.launch(time,x/night.w,y/night.h);
    music.chime();
  } else if(target==='star' || target==='present') {
    celebrate(target==='present');
  } else {
    tree.light(time,x*pixel,y*pixel);
    music.chime();
  }
  night.scatter(time,x,y,32);
}

canvas.addEventListener('pointerdown',e=>{
  if (!e.isPrimary || e.button!==0) return;
  canvas.setPointerCapture(e.pointerId);
  tree.spin=null;
  tree.velocity=0;
  grabbed={x:e.clientX,y:e.clientY,lastX:e.clientX,t:e.timeStamp,drag:false,speed:0};
});
canvas.addEventListener('pointermove',e=>{
  if(!e.isPrimary) return;
  if (grabbed) {
    const dx=e.clientX-grabbed.lastX;
    const elapsed=Math.max(8,e.timeStamp-grabbed.t);
    if(Math.hypot(e.clientX-grabbed.x,e.clientY-grabbed.y)>6) grabbed.drag=true;
    if (grabbed.drag) {
      const rotation=dx*pixel/(tree.scale*203);
      tree.angle+=rotation;
      grabbed.speed=grabbed.speed*.56+.44*rotation*1000/elapsed;
    }
    grabbed.lastX=e.clientX;
    grabbed.t=e.timeStamp;
  }
  if(!prefersCalm.matches && time-lastTrail>.036) {
    lastTrail=time;
    night.scatter(time,e.clientX,e.clientY,2);
  }
});
canvas.addEventListener('pointerup',e=>{
  if(!grabbed || !e.isPrimary) return;
  const {drag,t,speed}=grabbed;
  grabbed=null;
  if (drag && e.timeStamp-t<100) tree.velocity=Math.max(-5,Math.min(5,speed));
  if (!drag) tap(e.clientX,e.clientY);
});
canvas.addEventListener('lostpointercapture',e=>{if (e.isPrimary) grabbed=null;});
canvas.addEventListener('keydown',e=>{
  if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
    tree.angle+=(e.key==='ArrowLeft'?-1:1)*.2;
    e.preventDefault();
  } else if (e.key===' ') {
    if (!e.repeat) toggleSpread();
    e.preventDefault();
  } else if (e.key==='Enter') {
    tap(tree.cx/pixel,(tree.cy+tree.scale*515)/pixel);
    e.preventDefault();
  }
});

$('colors').onclick=()=>{
  tree.next(time);
  if(prefersCalm.matches) tree.spin=null;
  music.chime();
  const pos=tree.cy/pixel;
  night.scatter(time,tree.cx/pixel,pos,40,[0,2,4,5][tree.theme]);
};
$('show').onclick=()=>celebrate();
$('sound').onclick=async ()=>{
  try {
    if (music.active) music.stop();
    else await music.play();
    toggle($('sound'),music.active,music.active?'暂停音乐':'播放音乐');
  } catch {
    notify('当前浏览器无法播放音乐');
  }
};
function snowfall(on) {
  night.snowing=on;
  toggle($('flakes'),on,on?'暂停飘雪':'开启飘雪');
}
snowfall(!prefersCalm.matches);
prefersCalm.addEventListener('change',()=>snowfall(!prefersCalm.matches));
$('flakes').onclick=()=>snowfall(!night.snowing);

function fullscreenState() {
  const on=Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  toggle($('full'),on,on?'退出全屏':'全屏');
}
if (!document.fullscreenEnabled && !document.webkitFullscreenEnabled) $('full').hidden=true;
$('full').onclick=async ()=>{
  try {
    const root=document.documentElement;
    if(document.fullscreenElement || document.webkitFullscreenElement) {
      if(document.exitFullscreen) await document.exitFullscreen();
      else document.webkitExitFullscreen();
    } else if(root.requestFullscreen) await root.requestFullscreen();
    else root.webkitRequestFullscreen();
  } catch { notify('当前浏览器不支持全屏'); }
};
document.addEventListener('fullscreenchange',fullscreenState);
document.addEventListener('webkitfullscreenchange',fullscreenState);
setupCard(tree,()=>celebrate(true),notify);

// Decoding the gift illustration is independent of the core scene.
await presents.decode().catch(()=>{});
const layer=renderer(canvas,[...tree.textures(),...night.textures]);
resize();
window.addEventListener('resize',resize);
new ResizeObserver(resize).observe(actions);
document.addEventListener('visibilitychange',()=>{
  last=0;
  if (!music.active) return;
  if(document.hidden) music.context.suspend();
  else music.context.resume().catch(()=>{music.stop();toggle($('sound'),false,'播放音乐');});
});

let lastPlaying=false;
function animate(now) {
  requestAnimationFrame(animate);
  if (document.hidden) return;
  if (last && now-last<1000/65) return;
  const dt=last ? Math.min(.12,(now-last)/1000) : 0;
  last=now;
  time+=dt;
  const playing=night.showUntil>time;
  if (lastPlaying!==playing) {
    main.classList.toggle('playing',playing);
    lastPlaying=playing;
  }
  const idle=!grabbed && !prefersCalm.matches;
  layer.begin(0,0,pixel);
  night.sky(layer,time);
  tree.draw(layer,time,dt,idle);
  layer.origin(0,0,pixel);
  night.foreground(layer,time,tree,pixel);
  layer.flush();
}
requestAnimationFrame(animate);
