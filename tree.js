import { paint, crown, flare, glow, random, TAU } from './textures.js';

const { sin,cos,min,max,abs,sqrt,PI }=Math;
const clamp=t=>max(0,min(1,t));
function smooth(t) {
  const u=clamp(t);
  return u*u*(3-2*u);
}
const envelope=t=>14+412*Math.max(0,t)**.99;
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);

// Midtones, bloom, pearl, cool edge, lilac, and contrasting pin lights.
export const themes = [
  ['#ff398d','#ff89bf','#fff3fb','#6573ff','#c382ff','#ffd4b2'],
  ['#3268ff','#66ceff','#edffff','#8554ff','#90acff','#bbfffb'],
  ['#00c69e','#75ffe0','#f0ffef','#2b7bff','#70eaff','#e4ff98'],
  ['#ff763f','#ffbf76','#fff9df','#ca628d','#ff9e99','#ffffff']
];
const colors=themes.map(palette=>palette.map(rgb));
function optics([base,light,white,cool,edge]) {
  return {
    fog:glow(base,base), shade:glow(cool,cool), veil:glow(light,edge),
    ember:glow(light,base,true), frost:glow(white,cool,true),
    shine:flare(light), crystal:crown(light),
    thread:paint(16,32,c=>{
      const g=c.createLinearGradient(0,0,0,32);
      for(const [p,col] of [[0,base+'00'],[.36,light+'56'],[.5,white],[.64,light+'56'],[1,base+'00']])
        g.addColorStop(p,col);
      c.fillStyle=g;
      c.fillRect(0,0,16,32);
    })
  };
}

// Compose a conifer from nested fans of light. Every point has a persistent
// home on the tree and a separate destination on a tilted, rotating disk.
function makeParticles() {
  const rnd=random(420025);
  const scatter=()=>rnd()+rnd()+rnd()-1.5;
  const items=[];
  function add(kind,y,r,a,d,ink,energy,extra={}) {
    items.push({kind,y,r,sa:sin(a),ca:cos(a),d,ink,energy,
      phase:rnd()*TAU,rate:1.2+rnd()*2.5,...extra});
  }
  for(let level=0;level<16;level++) {
    const t=(level+.78)/16;
    const n=12+Math.round(19*t);
    for(let i=0;i<n;i++) {
      const a=(i+rnd()*.48)*TAU/n+level*2.4;
      const height=t*978+(rnd()-.5)*35;
      const span=envelope(t)*(.86+.19*rnd());
      const bend=.3*scatter();
      const fall=min(height-1,54+t*(68+90*rnd()));
      const weight=.73+.58*rnd();
      for(let j=0;j<48+40*t;j++) {
        const along=rnd()**.75;
        const twig=rnd()**2 * (1-along)*.5;
        const radius=(.13+.87*along+twig*.94)*span;
        const y=height-(1-along)*fall+sin(PI*along)*(.21*fall) -
          twig*span*.28+(9+14*t)*scatter();
        const phi=a+bend*(1-along)+twig*(j%2?-1:1)+scatter()*.085;
        const roll=rnd();
        const ink=roll<.30 ? 0 : roll<.56 ? 1 : roll<.73 ? 2 : roll<.86 ? 3 : 4;
        add('pine',y,radius,phi,1.84+4.1*rnd()**2,ink,
          weight*(.38+.81*along)*(.7+.71*rnd()));
      }
    }
  }

  // Bright, upswept bough tips mark the edges of the tiers.
  for(let tier=1;tier<=9;tier++) {
    const t=tier/9;
    const count=6+tier;
    for(let i=0;i<count;i++) {
      const a=(i+.1*scatter())*TAU/count+tier*2.4;
      const reach=envelope(t)*(.92+rnd()*.155);
      const yTop=966*t-12+scatter()*20;
      const rise=47+90*t;
      const shade=rnd();
      for(let j=0;j<92;j++) {
        const u=rnd()**.74;
        const w=(1-u)*17+4;
        const r=reach*(.26+.74*u)+w*scatter();
        const y=yTop-rise*(1-u)**2+27*sin(PI*u)+scatter()*w;
        const ink=rnd()>.65 ? 2 : shade<.35?3:shade<.7?4:1;
        add('fan',y,r,a+(1-u)*.42+scatter()*.07,2+rnd()*2.8,ink,
           (.54+u)*(.47+.73*rnd()));
      }
    }
  }

  // Three intertwined strands describe one spiral. Only neighbors on the
  // same strand are connected, and the lines dissolve before disassembly.
  for(let strand=0;strand<3;strand++) {
    let last=null;
    for(let j=0;j<=840;j++) {
      const u=j/840, t=.018+u*.944;
      const a=u*TAU*4.26-.68;
      const y=t*975+14*sin(a*1.46)+strand*(11+10*cos(a*1.28));
      const r=envelope(t)*(1.04+.044*sin(a*1.5))+18+strand*(6+7*sin(a));
      add('strand',y,r,a,2.4+rnd()*2,strand===0?2:strand===1?1:4,
          strand===0?.95:.62,{last,strand});
      last=items.at(-1);
      if(strand===0) {
        for(let i=0;i<4;i++) {
          const drift=5+rnd()**2*62;
          add('silk',y+scatter()*drift,r+scatter()*drift,a+scatter()*.1,
            1.45+3.6*rnd()**3,rnd()<.42?2:rnd()<.68?1:5,.48+rnd()*.54);
        }
      }
    }
  }

  for(let i=0;i<1960;i++) {
    const t=rnd()**.68;
    const y=t*974;
    const r=envelope(t)*(.74+rnd()*.4)+rnd()**4*(65+135*t);
    add('dust',y,r,rnd()*TAU,1.68+5.5*rnd()**3,rnd()<.48?1:rnd()<.41?3:2,.4+.54*rnd());
  }
  for(let i=0;i<397;i++) {
    const t=.018+.965*rnd()**.64;
    add('spark',t*975,envelope(t)*(.68+.44*rnd()),rnd()*TAU,
      4+7*rnd()**2,[0,1,2,2,3,4,5][i%7],.8+rnd()*.73,{rays:i%5===0});
  }
  for(const p of items) {
    const arm=p.kind==='strand' || p.kind==='silk' || rnd()<.34;
    p.radius = arm ? .073+.89*rnd()**.86 : .10+.87*sqrt(rnd());
    p.azimuth = arm ? p.radius*6.35 + (rnd()<.5 ? PI : 0) + scatter()*.26 : p.phase;
    p.altitude = (arm?.084:.86*sqrt(1-p.radius**2))*scatter();
    p.sweep = 1.65 + rnd()*1.6;
    p.lift = 128+320*rnd();
    p.delay = clamp(.015+.14*p.y/1000+.095*rnd());
  }
  return items;
}

export class Tree {
  constructor() {
    this.items=makeParticles();
    this.angle=0;
    this.velocity=0;
    this.theme=0;
    this.wave=null;
    this.spin=null;
    this.spread=0;
    this.dispersed=false;
    this.orbitTurn=0;
    this.sprites=themes.map(optics);
    this.lake=new Lake();
    this.data=new Float32Array(6*(this.items.length+this.lake.count));
  }

  textures() {
    return this.sprites.flatMap(Object.values);
  }

  resize(w,h,bottom,safeTop,wordsBottom=0) {
    const mobile=w/h<=.84 || (w<=600 && h>w);
    const edge=bottom-h*(mobile?.042:.033);
    const start=max(wordsBottom,safeTop+h*(mobile?.12:.029));
    const space=edge-start;
    this.scale=max(.01,min(space/1230, w/940));
    this.widthFactor=min(1,w/(1160*this.scale));
    this.cx=w/2;
    this.cy=start+165*this.scale+max(0,space-1230*this.scale)*.48;
    this.orbitWidth=min(1440,.47*w/this.scale);
    this.orbitHeight=min(607,(this.cy+433*this.scale-safeTop)/this.scale);
    this.incline=mobile?.84:.57;
    this.orbitScale=min(1,sqrt(this.orbitWidth/900));
    this.halfWidth=w/(2*this.scale);
    this.bottom=(h-this.cy)/this.scale;
  }

  pick(x,y) {
    const dx=(x-this.cx)/this.scale, dy=(y-this.cy)/this.scale;
    if(this.dispersed)
      return Math.hypot(dx/this.orbitWidth,(dy-433)/this.orbitHeight)<1 ? 'gather' : 'sky';
    if(Math.hypot(dx,dy-this.starY)<109) return 'star';
    if(dy>940 && dy<1110 && abs(dx)<500) return 'reflection';
    if(dy>=0 && dy<980 && abs(dx)<envelope(dy/980)*this.widthFactor+66) return 'branch';
    return 'sky';
  }

  next(time) {
    this.theme=(this.theme+1)%themes.length;
    this.spin={at:time,angle:this.angle};
    this.velocity=0;
    this.wave={at:time,x:0,y:990};
  }

  light(time,x,y) {
    this.wave={at:time,x:(x-this.cx)/this.scale,y:(y-this.cy)/this.scale};
  }

  toggleSpread(reduceMotion=false) {
    this.dispersed=!this.dispersed;
    this.spin=this.wave=null;
    this.velocity=0;
    if(reduceMotion) this.spread=Number(this.dispersed);
    return this.dispersed;
  }

  get starY() {
    return -56+489*smooth(this.spread);
  }

  // This path is shared by WebGL and the 2D renderer. Additive lights don't
  // need a depth sort, so the cost of projecting a frame stays linear.
  project(now=0) {
    const sa=sin(this.angle),ca=cos(this.angle);
    const phase=this.angle+this.orbitTurn, tilt=this.incline, rise=sqrt(1-tilt*tilt);
    for(const p of this.items) {
      const dir=p.sa*ca+p.ca*sa, face=p.ca*ca-p.sa*sa;
      const z=face*p.r;
      let x=dir*p.r*this.widthFactor, y=p.y+z*.127;
      if(p.kind==='dust') {
        x+=14*cos(now*.53+p.phase);
        y+=18*sin(now*.75+p.phase);
      }
      p.prevX=p.x;p.prevY=p.py;
      p.facing=face;
      const f=this.spread>0 ? smooth((this.spread-p.delay)/.73) : 0;
      p.fly=f;
      if(f>0) {
        const a=p.azimuth+phase+(1-f)*p.sweep;
        const u=sin(a)*p.radius,v=cos(a)*p.radius;
        const h=p.altitude*rise+v*tilt;
        const depth=v*rise-p.altitude*tilt;
        x+=(this.orbitWidth*(.926*u+.378*h)-x)*f;
        y+=(433+this.orbitHeight*(.926*h-.378*u)-y)*f-p.lift*f*(1-f);
        p.depth=z+(depth*535-z)*f;
        p.zoom=1+((.95+.32*depth)*this.orbitScale-1)*f;
      } else {
        p.depth=z;
        p.zoom=1;
      }
      p.x=x;p.py=y;
    }
  }

  advance(time,dt,idle) {
    if(this.spin) {
      const u=min(1,(time-this.spin.at)/1.12);
      this.angle=this.spin.angle+2.4*(1-(1-u)**3);
      if(u===1) this.spin=null;
    } else if(idle) {
      this.angle+=(.128+this.velocity)*dt;
      this.velocity*=Math.exp(-3.15*dt);
    }
    if(this.wave && time-this.wave.at>1.7) this.wave=null;
    const before=this.spread;
    this.spread=this.dispersed ? min(1,before+dt/2.08) : max(0,before-dt/1.86);
    if(idle) this.orbitTurn+=.185*this.spread*dt;
    if(before && this.spread===0) this.light(time,this.cx,this.cy+940*this.scale);
    return before!==this.spread;
  }

  draw(layer,time,dt,idle,calm=false) {
    const moving=this.advance(time,dt,idle);
    const clock=calm?0:time;
    const open=smooth(this.spread);
    const flash=4*open*(1-open);
    this.project(clock);
    const tex=this.sprites[this.theme], palette=colors[this.theme];
    const {quad}=layer;
    const wave=this.wave, radius=wave?(time-wave.at)*830:0;
    const data=this.data;
    layer.origin(this.cx,this.cy,this.scale);
    layer.additive(true);
    const canted=1-smooth(this.spread/.125);
    const {widthFactor:w}=this;
    quad(tex.fog,0,588,1060*w,1250,.13);
    quad(tex.shade,-130*w,639,930*w,1120,.12);
    let n=this.lake.draw(layer,clock,this,tex,palette,data);
    for(const p of this.items) {
      const {x,py:y,fly:f,zoom}=p;
      const front=smooth((p.facing+.56)/1.56);
      const depth=.25+.75*front;
      const tw=.5+.5*sin(clock*p.rate+p.phase);
      const pulse=wave?max(0,1-abs(sqrt((x-wave.x)**2+(y-wave.y)**2)-radius)/130):0;
      const face=p.kind==='strand'||p.kind==='silk' ? .16+.84*front : depth;
      let light=(.43+.59*tw)*p.energy*(face*(1-f)+f*.77);
      let size=p.d*zoom*(.88+.24*tw+.65*pulse);
      const ink=palette[p.ink];
      if(p.kind==='strand') {
        const last=p.last;
        if(canted>0 && last) {
          const dx=x-last.x, dy=y-last.py;
          const d=sqrt(dx*dx+dy*dy);
          if(d>.01 && d<27) {
            quad(tex.thread,x-dx/2,y-dy/2,d+1.15,p.strand===0?8:4,
              (.73-.18*p.strand)*(.13+.87*front)*canted,dx/d,dy/d);
          }
        }
        if(!p.strand) {
          const beam=sin(p.y*.031-clock*2.7);
          quad(tex.ember,x,y,38+beam*14,38+beam*14,(.11+.07*beam)*face*(1-f));
        }
      }
      if(p.kind==='spark') {
        const twinkle=tw**5, r=size*(5+twinkle*3+2*pulse);
        const a=(.38+.56*twinkle)*((1-f)*depth+f);
        quad(p.ink===3 || p.ink===4?tex.frost:tex.ember,x,y,r,r,a);
        if(p.rays) {
          const span=size*(4+7*twinkle);
          quad(tex.shine,x,y,span,span*1.16,a);
        }
        if(moving && p.prevX!==undefined) {
          const dx=x-p.prevX, dy=y-p.prevY;
          const speed=sqrt(dx*dx+dy*dy);
          if(speed>.01) {
            const length=min(167,speed*.109/dt)*zoom;
            const u=dx/speed,v=dy/speed;
            quad(tex.ember,x-u*length*.27,y-v*length*.27,length*1.6,11*zoom,flash*.53,u,v);
          }
        }
      }
      if(p.kind==='dust') light*=.7+.65*tw;
      if(p.kind==='fan' && p.d>4.25) {
        const r=p.d*(6+2*tw);
        quad(p.ink===3?tex.shade:tex.fog,x,y,r,r,light*.078*(1-f));
      }
      if(layer.fallback && p.kind==='pine' && p.d<2.17) continue;
      light*=1+pulse*1.78;
      data[n++]=x; data[n++]=y; data[n++]=size;
      data[n++]=ink[0]*light; data[n++]=ink[1]*light; data[n++]=ink[2]*light;
    }
    layer.points(data,n);
    this.crown(quad,tex,clock,flash);
    layer.additive(false);
  }

  crown(quad,tex,time,flash) {
    const y=this.starY;
    const pulse=.5+.5*sin(time*2.34);
    const d=158+5*pulse+18*flash;
    quad(tex.fog,0,y,470,460,.43+.11*pulse);
    quad(tex.ember,0,y,202,202,.6);
    quad(tex.crystal,0,y,d,d,1);
    quad(tex.shine,0,y,284,330,.76);
    quad(tex.shine,0,y,166,166,.5,cos(time*.2),sin(time*.2));
    quad(tex.ember,0,y,585,4,.56);
    quad(tex.shine,0,y-d*.45,47,70,.69+.3*pulse);
    quad(tex.shine,d*.421,y-d*.14,48,50,1-pulse);
  }
}

// A low plane of drifting pin lights. Nearer rows spread farther apart,
// with broken horizontal highlights directly below the tree.
class Lake {
  constructor() {
    const r=random(1912);
    this.field=Array.from({length:7700},()=>({
      u:2*r()-1, v:r(), phase:TAU*r(), d:r()**3, ink:[0,1,4,3,2][Math.floor(r()*5)]
    }));
    this.rings=Array.from({length:1850},(_,i)=>({
      a:r()*TAU,r:300+(i%3)*102+(r()-.5)*(i%3===2?95:36),h:r(),p:r()*TAU
    }));
    this.rows=24;
    this.columns=292;
    this.count=this.field.length+this.rings.length+this.rows*this.columns;
  }

  draw(layer,clock,tree,tex,palette,data) {
    const {quad}=layer;
    const {halfWidth:hw,widthFactor:w,bottom}=tree;
    const floor=1034;
    const glow=1-tree.spread*.72;
    quad(tex.fog,0,floor,1680*w,307,.26*glow);
    quad(tex.veil,0,floor,910*w,67,.35*glow);
    quad(tex.ember,0,floor,1110*w,15,.79*glow);
    quad(tex.shade,0,floor+30,2190*w,211,.08);
    let n=0;
    const step=layer.fallback?2:1;
    for(let i=0;i<this.field.length;i+=step) {
      const p=this.field[i];
      const v=p.v, dist=v*v, x=hw*p.u;
      const wave=sin(x*.007-clock*.31+v*4)*28 + sin(x*.011+v*6.2+clock*.42)*29;
      const y=814+dist*(bottom-777)+(1-v)*wave;
      const flicker=.57+.43*sin(clock*1.62+p.phase);
      const z=1.6+v*3.6;
      const alpha=(.25+.71*flicker)*(.34+.81*p.d)*smooth(v*4.5)*(.6+.4*glow);
      const rgb=palette[p.ink];
      data[n++]=x;data[n++]=y;data[n++]=1.3+p.d*z;
      data[n++]=rgb[0]*alpha;data[n++]=rgb[1]*alpha;data[n++]=rgb[2]*alpha;
      if(p.d>.92 && v>.57) {
        quad(p.ink===3?tex.frost:tex.ember,x,y,7+z*7,7+z*7,alpha*.25);
      }
      if(i<610) {
        const a=sin(clock*.84+p.phase);
        const rx=p.u*(352-220*v)*w;
        const ry=floor-12+v*v*344+4*a;
        const b=(1-v)*glow*(.6+.4*a)*(1-abs(p.u));
        quad(p.ink===3?tex.frost:tex.ember,rx,ry,21+95*p.d,2+9*p.d,b*.84);
      }
    }
    // Rows of waves recede toward the horizon, fading behind the tree.
    for(let row=0;row<this.rows;row+=step) {
      const t=row/this.rows;
      const r=palette[row%5===0 ? 1 : row%2 ? 3 : 4];
      const density=.045+.26*(1-t)**2;
      const phi=clock*.19-t*3;
      for(let j=0;j<this.columns;j++) {
        const u=2*(j+.35*(row%2))/this.columns-1;
        const x=u*hw;
        const side=clamp(abs(x)/560);
        const height=(1-.69*t)*side;
        const wave=58*sin(6*u+phi)+34*cos(9*u-phi*.67)+16*sin(17*u-t*2+clock*.2);
        const y=863+220*t**1.56+wave*height;
        const a=side*density*(.59+.41*sin(8*u+t*2+clock*.27));
        data[n++]=x;data[n++]=y;data[n++]=1.85+1.36*t;
        data[n++]=r[0]*a;data[n++]=r[1]*a;data[n++]=r[2]*a;
      }
    }
    for(const p of this.rings) {
      const t=p.a+clock*.087;
      const x=w*sin(t)*p.r;
      const y=floor+.11*p.r*cos(t)+(p.h-.5)*9+2*sin(6*t+clock);
      const alpha=(.56+.44*sin(clock*1.9+p.p))*glow;
      const rgb=palette[p.h>.7?2:1];
      data[n++]=x;data[n++]=y;data[n++]=1.27+2.8*p.h;
      data[n++]=rgb[0]*alpha;data[n++]=rgb[1]*alpha;data[n++]=rgb[2]*alpha;
    }
    return n;
  }
}
