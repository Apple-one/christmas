import { glow, glint, random, paint, TAU } from './textures.js?v=4';
import { burstTextures, bursts, willowGradients } from './fireworks.js?v=7';

const { sin, cos, exp, min, max, floor, pow } = Math;
const colors = ['#ff8bc3','#ff4f75','#6eedff','#a594ff','#ffba7a','#83ffd9'];
// Horizontal and vertical positions in each layout, radius, then the pause
// before the next shell. Keep the lower, bright lyric line clear.
const sequence = [
  [.463,.233,.221,.215,.177,2.29],
  [.872,.295,.788,.264,.153,2.42],
  [.281,.174,.201,.279,.108,1.14],
  [.511,.231,.756,.184,.146,2.75],
  [.866,.279,.777,.214,.148,2.25],
  [.44,.223,.21,.234,.165,2.52],
  [.519,.254,.763,.275,.141,1.26],
  [.883,.321,.204,.189,.123,2.74]
];
const styles=['willow','snowflake','orbit'];
const ink={snowflake:2,orbit:3,heart:1};
const willowLaunch=[4,0,5]; // gold, pink, mint
// Hook onsets from the bundled LRC, grouped by chorus. Start the climb
// before the vocal so that the rings open with the first syllable.
const hooks=[
  [86.89,99.24],[99.24,114.4],
  [151.56,163.81],[163.81,178.8],
  [203.91,216.15],[216.15,231.56],[231.56,243.75],[243.75,258.75]
];
const ascent=.72;
const white = '#fffae9';
const flake = paint(48,48,c=>{
  const g = c.createRadialGradient(24,24,0,24,24,24);
  g.addColorStop(0,'#ffffff');
  g.addColorStop(.36,'#eef7ffed');
  g.addColorStop(.64,'#ebf5ff54');
  g.addColorStop(1,'#deefff00');
  c.fillStyle=g;
  c.fillRect(0,0,48,48);
});
const stars = [glint('#fff6e0'),glint('#b3f6ff')];
const flares = colors.map(color=>glow(white,color,true));
const hazes = colors.map(color=>glow(color,color));
const strokes = colors.map(color=>paint(64,12,c=>{
  const g=c.createLinearGradient(0,0,64,0);
  g.addColorStop(0,color+'00');
  g.addColorStop(.73,color+'d2');
  g.addColorStop(1,white);
  c.fillStyle=g;
  c.fillRect(0,2,64,8);
}));
const clamp=(v,a=0,b=1)=>max(a,min(b,v));
const distance=t=>(1-exp(-1.45*t))/.765;
const at=(x,y,w,h)=>({x:x*w,y:y*h});

function streak(quad,id,x1,y1,x2,y2,width,alpha) {
  const dx=x2-x1, dy=y2-y1, len=Math.hypot(dx,dy);
  if (len<.01) return;
  quad(strokes[id],x1+dx*.5,y1+dy*.5,len,width,alpha,dx/len,dy/len);
}

// Retain the existing heart effect for the lake reflection and greeting card.
const heart=Array.from({length:120},(_,i)=>{
  const a=TAU*i/120, d=(i%6===0?.45:1)*(.96+Math.random()*.08);
  return {vx:sin(a)**3*d,vy:-(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))*d/16,
    life:1.25+Math.random()*.95,light:Math.random(),ink:i%5===0?0:1};
});
const rippleRandom=random(624);
const ripples=Array.from({length:54},()=>({
  y:rippleRandom(),x:rippleRandom()+rippleRandom()-1,width:.04+.13*rippleRandom()
}));

function reflection(quad,shell,t,x,y,radius) {
  const strength=clamp(2.9-t)*(.24+.33*exp(-10*t));
  if (strength<=0) return;
  const color=hazes[shell.id], ramp=shell.ramp;
  if (ramp) {
    for (const u of [0,.5,1]) {
      const tint=ramp[Math.round(u*(ramp.length-1))];
      quad(tint.haze,x+(u-.5)*radius,y+.14*radius,radius,.68*radius,strength*.52);
    }
  } else quad(color,x,y+.14*radius,radius*2,.68*radius,strength*.6);
  for (const p of ripples) {
    const dx=radius*(p.x*(.3+p.y*.92)+.046*sin(4*t+p.y*71));
    const a=strength*(1-p.y)*(.53+.46*sin(p.x*36+t*6));
    const tint=ramp ? ramp[Math.round(clamp(.5+dx/radius)*(ramp.length-1))].haze : color;
    quad(tint,x+dx,y+radius*p.y*.89,p.width*radius,2.4,a);
  }
}

export class Night {
  textures = [flake,...stars,...flares,...hazes,...strokes,...burstTextures];
  fireworks = [];
  sparks = [];
  showUntil = -1;
  snowing = true;
  looping = true;
  nextLaunch = 0;
  beat = 0;
  lastHook = -1;
  taps = 0;
  nextWillow = 0;
  constructor() {
    const r = random(2243);
    this.flakes = Array.from({length:620}, () => ({
      x:r(),y:r(),z:r()**3,phase:r()*TAU,drift:r()*.6+.3
    }));
    this.distant = Array.from({length:112}, () => ({
      x:r(), y:r()*.6, size:3 + r()**3*25, phase:r()*TAU
    }));
  }
  resize(width,height) {
    this.w=width;
    this.h=height;
    this.unit=min(height,width*1.32);
    this.factor=clamp(this.unit/850,.75,1.5);
    this.count=floor(clamp(width*height/2930,101,595));
  }

  setLoop(on) {
    this.looping=on;
    this.nextLaunch=0;
    if (!on) this.fireworks=this.fireworks.filter(f=>!f.automatic);
  }

  resetShow() {
    this.fireworks.length=this.sparks.length=0;
    this.showUntil=this.lastHook=-1;
    this.nextLaunch=this.beat=this.taps=this.nextWillow=0;
  }

  // Regular bursts use scene time. Only the current phrase can cue an
  // orbit, so a seek or a background tab never queues missed launches.
  cycle(time,visible,playhead) {
    if (!this.looping || !visible || time<this.showUntil) return;
    const at=playhead+ascent;
    const hook=hooks.findIndex(([start,end])=>start<=at && at<end);
    const ring=hook>=0 && hook!==this.lastHook;
    this.lastHook=hook;
    if (!ring && time<this.nextLaunch) return;
    const [x,y,px,py,size,gap]=sequence[this.beat];
    const portrait=this.w<=this.h*1.05;
    const left=(portrait?px:x)+(Math.random()-.5)*.029;
    const top=(portrait?py:y)+(Math.random()-.5)*.022;
    const shape=ring?'orbit':styles[this.beat%2];
    this.launch(time,left,top,{shape,size:ring?max(size,.158):size,automatic:true});
    this.beat=(this.beat+1)%sequence.length;
    this.nextLaunch=time+(ring?2.5:gap);
  }

  launch(time,x,y,{shape=styles[this.taps++ % styles.length],size=.18,delay=0,automatic=false}={}) {
    const r=Math.random;
    // Assign the ramp to the shell so overlapping launches keep their colors.
    const variant=shape==='willow' ? this.nextWillow++ % willowGradients.length : -1;
    const id=variant<0 ? ink[shape] : willowLaunch[variant];
    this.fireworks.push({
      start:time+delay,x,y,automatic,shape,size,id,ramp:willowGradients[variant],seed:r()*TAU,
      sx:x+(r()-.5)*(automatic ? .12 : .22),sy:this.w<=this.h*1.05 ? .542 : .8,
      duration:automatic?ascent:.61+r()*.21
    });
    if (this.fireworks.length>8) this.fireworks.shift();
  }

  celebrate(time,heart=false) {
    if (time<this.showUntil-4) return false;
    this.fireworks.length=0;
    const portrait=this.w<=this.h*1.05;
    const schedule=[
      [.46,.228,.18,0,heart?'heart':'willow'],
      [.873,.287,.151,.36,heart?'heart':'snowflake'],
      [.255,.19,.121,1.32,'snowflake'],
      [.51,.23,.17,2.48,'orbit'],
      [.85,.268,.15,3.64,'willow'],
      [.365,.207,.163,4.33,heart?'heart':'snowflake']
    ];
    schedule.forEach(([x,y,size,delay,shape],i)=>{
      const left=portrait ? (i%2 ? .786 : .214) : x;
      const top=portrait ? .184+(i%3)*.05 : y;
      this.launch(time,left,top,{shape,delay,size});
    });
    this.showUntil=time+7.33;
    return true;
  }
  scatter(time,x,y,n=28,color=0) {
    for(let i=0;i<n;i++) {
      const a=Math.random()*TAU, speed=this.factor*(30+Math.random()*152);
      this.sparks.push({time,x,y,vx:cos(a)*speed,vy:sin(a)*speed-56,life:.46+Math.random()*.85,
        size:this.factor*(4+Math.random()*15),color});
    }
    if (this.sparks.length>225) this.sparks.splice(0,this.sparks.length-225);
  }
  sky(layer,time,calm,opening) {
    const {quad}=layer;
    const {w,h}=this;
    layer.additive(true);
    for (const p of this.distant) {
      const a=pow(.5+.5*sin((calm?0:time*1.8)+p.phase),4);
      if(a<.04) continue;
      const d=p.size*this.factor*.64;
      quad(stars[1],p.x*w,p.y*h,d,d,a*.74);
    }
    const meteor=time%9.4;
    if (!calm && !opening && meteor<1.3) {
      const j=floor(time/9.4);
      const u=meteor/1.3;
      const x=w*(.72+sin(j*4)*.23)-u*this.unit*.46;
      const y=h*(.018+.1*(.5+.5*sin(j*3.93)))+u*this.unit*.27;
      const a=sin(u*Math.PI)**2;
      streak(quad,2,x+this.unit*.16,y-this.unit*.094,x,y,2,a*.78);
      quad(stars[0],x,y,26,26,a);
    }
    this.fireworks=this.fireworks.filter(f=> time-f.start<f.duration+3.65);
    const portrait=w<=h*1.05;
    const scale=this.unit*(portrait ? .765 : min(1,w/h/1.44));
    for (const shell of this.fireworks) {
      const t=time-shell.start;
      if (t<0) continue;
      const {x,y}=at(shell.x,shell.y,w,h);
      const id=shell.id;
      if (t<shell.duration) {
        const u=t/shell.duration;
        const dx=(shell.sx*w-x),dy=(shell.sy*h-y);
        const glide=a=>(1-a)*(1-.63*a);
        const sx=x+dx*glide(u),sy=y+dy*glide(u);
        const p=glide(max(0,u-.18));
        streak(quad,id,x+dx*p,y+dy*p,sx,sy,2.5,.98);
        quad(flares[id],sx,sy,27,27);
        for(let j=0; j<13; j++) {
          const f=glide(max(0,u-j*.017));
          quad(flares[id],x+dx*f+sin(j*3.7)*2,y+dy*f,6,6,1-j/14);
        }
        continue;
      }
      const a=t-shell.duration;
      const radius=scale*shell.size;
      const blast=radius*(1.65+a*.8);
      const flash=exp(-9*a);
      quad(hazes[id],x,y,blast,blast,.19*clamp(1-a*.7)+flash*.46);
      if (a<.5) {
        quad(flares[id],x,y,blast,blast,flash);
        quad(stars[0],x,y,blast,blast,flash);
      }
      if (y<h*(portrait ? .48 : .7)) reflection(quad,shell,a,x,h*(portrait ? .545 : .814),radius);
      if (shell.shape!=='heart') {
        bursts[shell.shape](layer,a,x,y,radius,shell.seed,shell.ramp);
        continue;
      }
      const R=distance(a)*radius;
      const drop=a*a*radius*.18;
      const b=max(0,a-.27);
      const prev=distance(b)*radius;
      for (const p of heart) {
        if (a>p.life) continue;
        const alpha=clamp((p.life-a)*1.75);
        const px=x+p.vx*R,py=y+p.vy*R+drop;
        const glow=(.65+.35*sin(a*13+26*p.light))*alpha;
        if (alpha>.12) {
          streak(quad,p.ink,x+p.vx*prev,y+p.vy*prev+b*b*radius*.18,px,py,2.8*this.factor,alpha*.95);
        }
        const s=this.factor*(7+p.light*12);
        quad(flares[p.ink],px,py,s,s,glow);
        if(p.light>.85) quad(stars[0],px,py,s*1.55,s*1.55,glow);
      }
    }
    layer.additive(false);
  }

  foreground(layer,time) {
    const {quad}=layer;
    const {w,h}=this;
    layer.additive(true);
    this.sparks=this.sparks.filter(p=>time-p.time<p.life);
    for (const p of this.sparks) {
      const a=time-p.time, light=1-a/p.life;
      const x=p.x+p.vx*a,y=p.y+p.vy*a+82*a*a;
      quad(flares[p.color],x,y,p.size,p.size,light);
      quad(stars[0],x,y,p.size*1.52,p.size*1.52,light);
    }
    layer.additive(false);
    if (!this.snowing) return;
    for(let i=0;i<this.count;i++) {
      const p=this.flakes[i];
      const x=((p.x*(w+60)+time*(p.drift*15+13*p.z)+18*sin(p.phase+time*.63))%(w+60))-30;
      const y=(p.y*(h+50)+time*(7+p.z*34+p.drift*13))%(h+50)-25;
      const size=(1.5+p.z*4+(p.z>.95?11:0))*this.factor;
      const alpha=(.22+p.drift*.53)*(.76+sin(time+p.phase)*.23)*(p.z>.95?.22:1);
      quad(flake,x,y,size,size,alpha);
    }
  }
}
