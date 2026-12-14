import { glow, glint, random, paint, TAU } from './textures.js';

const { sin, cos, exp, min, max, floor, pow } = Math;
const colors = ['#ffb236','#ff4b6e','#61efff','#ad80ff','#ff75ea','#83ffb0'];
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

export class Night {
  textures = [flake,...stars,...flares,...hazes,...strokes];
  fireworks = [];
  sparks = [];
  showUntil = -1;
  snowing = true;
  constructor() {
    const r = random(2243);
    this.flakes = Array.from({length:620}, () => ({
      x:r(),y:r(),z:r()**3,phase:r()*TAU,drift:r()*.6+.3
    }));
    this.distant = Array.from({length:112}, () => ({
      x:r(), y:r()*.6, size:3 + r()**3*25, phase:r()*TAU
    }));
    this.dust = Array.from({length:275}, () => ({
      t:r(),phase:r()*TAU,scatter:r()**2,size:r()**4
    }));
    this.sequence=0;
  }
  resize(width,height) {
    this.w=width;
    this.h=height;
    this.unit=min(height,width*1.32);
    this.factor=clamp(this.unit/850,.75,1.5);
    this.count=floor(clamp(width*height/3380,130,620));
  }

  // A shell follows a decelerating ascent. The stars spread on a sphere
  // with drag and gravity, leaving tails along the previous flight path.
  launch(time,x,y,delay=0,color=null,size=.19,shape='sphere') {
    const r=Math.random;
    const id=color ?? this.sequence++ % colors.length;
    const particles=[];
    const n=shape==='heart' ? 120 : 109;
    for (let i=0; i<n; i++) {
      const angle=TAU*i/n;
      const depth=2*r()-1;
      const velocity=Math.sqrt(1-depth*depth)*(.83+r()*.25);
      let vx=cos(angle)*velocity, vy=sin(angle)*velocity;
      if (shape==='heart') {
        const d=(i%6===0 ? .45 : 1)*(.96+r()*.08);
        vx=sin(angle)**3*d;
        vy=-(13*cos(angle)-5*cos(2*angle)-2*cos(3*angle)-cos(4*angle))*d/16;
      } else if (i%4===0) {
        vx=cos(angle*2.01); vy=sin(angle*2.01);
      }
      particles.push({vx,vy,life:1.25+r()*.95,light:r(),ink:i%5===0 ? 0 : id});
    }
    this.fireworks.push({
      start:time+delay,x,y,sx:x+(r()-.5)*.22,sy:.77,duration:.61+r()*.21,size,id,particles
    });
    if (this.fireworks.length > 15) this.fireworks.shift();
  }
  celebrate(time,heart=false) {
    if (time < this.showUntil-4) return false;
    this.fireworks.length=0;
    const mobile=this.w/this.h<.85;
    const v=mobile ? .87 : 1;
    const k=this.sequence++;
    const schedule=[
      [.22,.28,0,0,.19],[.78,.26,.15,2,.18],[.67,.42,.55,1,.12],
      [.31,.16,.94,3,.14],[.87,.33,1.46,4,.15],[.13,.40,1.81,2,.14],
      [.74,.21,2.27,0,.21],[.25,.31,2.57,4,.2],[.84,.41,3.13,5,.11],
      [.15,.22,3.73,0,.15],[.79,.25,3.92,0,.2],[.30,.32,4.04,1,.17]
    ];
    schedule.forEach(([x,y,t,c,r],i)=>{
      const special=(heart && i<2) || i===11;
      this.launch(time,x,mobile ? .085+y*.65 : y,t,special?1:(c+k)%6,r*v,special?'heart':'sphere');
    });
    this.showUntil=time+6.1;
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
  sky(layer,time) {
    const {quad}=layer;
    const {w,h}=this;
    layer.additive(true);
    for (const p of this.distant) {
      const a=pow(.5+.5*sin(time*1.8+p.phase),4);
      if(a<.04) continue;
      const d=p.size*this.factor;
      quad(stars[1],p.x*w,p.y*h,d,d,a*.74);
    }
    const meteor=time%9.4;
    if (meteor<1.3) {
      const j=floor(time/9.4);
      const u=meteor/1.3;
      const x=w*(.72+sin(j*4)*.23)-u*this.unit*.46;
      const y=h*(.018+.1*(.5+.5*sin(j*3.93)))+u*this.unit*.27;
      const a=sin(u*Math.PI)**2;
      streak(quad,2,x+this.unit*.16,y-this.unit*.094,x,y,2,a*.78);
      quad(stars[0],x,y,26,26,a);
    }
    this.fireworks=this.fireworks.filter(f=> time-f.start<f.duration+2.07);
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
          quad(flares[0],x+dx*f+sin(j*3.7)*2,y+dy*f,6,6,1-j/14);
        }
        continue;
      }
      const a=t-shell.duration;
      const radius=this.unit*shell.size;
      const blast=radius*(1.65+a*.8);
      const flash=exp(-9*a);
      quad(hazes[id],x,y,blast,blast,.19*clamp(1-a*.7)+flash*.46);
      if (a<.5) {
        quad(flares[0],x,y,blast,blast,flash);
        quad(stars[0],x,y,blast,blast,flash);
      }
      const R=distance(a)*radius;
      const drop=a*a*radius*.18;
      const b=max(0,a-.27);
      const prev=distance(b)*radius;
      for (const p of shell.particles) {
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

  foreground(layer,time,tree,pixel) {
    const {quad}=layer;
    const {w,h}=this;
    const cx=tree.cx/pixel,cy=tree.cy/pixel,k=tree.scale/pixel;
    layer.additive(true);
    // A slowly moving halo of loose gold flecks beyond the bough tips.
    for (const p of this.dust) {
      const v=(p.t+time*.025)%1;
      const a=v*TAU*2.55+time*.51;
      const r=(63+407*v)*tree.widthFactor + 85*p.scatter;
      if (cos(a)<0 && Math.abs(sin(a)*r)<415*v*tree.widthFactor) continue;
      const x=cx+k*r*sin(a), y=cy+k*(v*979+29*cos(a)+13*sin(p.phase+time));
      const size=k*(6+21*p.size);
      const opacity=(.55+.42*sin(p.phase+time*3)) * clamp(sin(Math.PI*v)*3) * (1-tree.spread);
      quad(flares[0],x,y,size,size,opacity);
      if(p.size>.8) quad(stars[0],x,y,size*1.9,size*1.9,opacity);
    }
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
      const y=(p.y*(h+50)+time*(16+p.z*77+p.drift*15))%(h+50)-25;
      const size=(2+p.z*6+(p.z>.95?10:0))*this.factor;
      const alpha=(.32+p.drift*.66)*(.76+sin(time+p.phase)*.23)*(p.z>.95?.28:1);
      quad(flake,x,y,size,size,alpha);
    }
  }
}
