import {random, TAU, glow, glint, flare} from './textures.js?v=4';
import {Opening} from './opening.js?v=4';

const {sin,cos,min,max,abs,sqrt,exp}=Math;
const clamp=x=>max(0,min(1,x));
const smooth=t=>{const u=clamp(t);return u*u*(3-2*u)};
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const floor=645, center=371, crown=102;
export const themes=[
  ['#0a2448','#255384','#417dba','#6cace4','#a6ccf0','#e7f9ff'],
  ['#411338','#882f68','#bf5896','#ec8cb9','#ffd1e5','#fff6fb'],
  ['#092e3c','#10605f','#25998e','#51c7b6','#90ebd7','#e5fff7'],
  ['#45202d','#924334','#ce7341','#ffa963','#ffd390','#fff6da']
];
const palettes=themes.map(p=>p.map(rgb));
function optics(palette){
  return {
    mist:glow(palette[3],palette[2]), frost:glow(palette[5],palette[3],true),
    lamp:glow('#fff1c1','#f8b455',true), starlight:glint(palette[5]),
    rays:flare('#ffdfad'), amber:glow('#ffdb8d','#ffab43')
  };
}

// Coordinates are in the 1440 x 792 composition, relative to the tree's axis.
// A needle remembers both its position on a branch and its orbit when scattered.
function makeTree(){
  const r=random(196218);
  const n=(s=1)=>s*(r()+r()+r()-1.5);
  const points=[];
  function add(x,y,z,diameter,ink,kind){
    const phase=r()*TAU;
    const arm=r()<.49;
    const orbit=.07+.91*(arm?r()**.86:sqrt(r()));
    const alt=clamp((642-y-.171*z)/519);
    points.push({x,y,z,diameter,ink,kind,phase,rate:1.2+r()*2.5,
      orbit,azimuth:arm ? orbit*6.35+(r()<.5?Math.PI:0)+n(.26) : phase,
      altitude:(arm?.07:.85*sqrt(1-orbit*orbit))*n(),lift:80+146*r(),
      delay:.015+.14*(1-alt)+.09*r(),sweep:1.65+1.6*r(),alt,
      riseTime:1.77+2.04*alt+n(.215)+.125*r(),px:x,py:y,zNext:-1,
      glint:kind==='pine'&&r()<.013});
  }
  for(let k=0;k<24;k++){
    const t=(k+.69)/24, levels=8+Math.floor(t*14),w=10+183*t;
    for(let j=0;j<levels;j++){
      const a=j/levels*TAU+k*2.4+n(.42),reach=w*(.75+r()*.29);
      const bend=n(.38),height=128+503*t+n(13),drop=12+reach*(.19+.16*r());
      const snow=r()*.07;
      for(let i=0;i<116;i++){
        const q=r()**.81,twig=(1-q*.64)*(.02+.25*r()**1.9);
        const phi=a+bend*(1-q)+n(twig*1.3),rad=q*reach;
        const x=sin(phi)*rad+n(4),z=cos(phi)*rad;
        const y=height-drop*(1-q)**1.74+n(4+t*5)-twig*w*.37+q*q*.04*reach;
        if(y<123||y+z*.171>649)continue;
        const l=(q+.45*r())*.78+.07+snow;
        const ink=l<.44?0:l<.56?1:l<.7?2:l<.86?3:r()<.78?4:5;
        add(x,y,z,1.83+3.44*r()**2.4,ink,'pine');
      }
    }
  }
  for(let i=0;i<1560;i++){
    const t=r(),a=TAU*r(),radius=(13+201*t)*(.81+.22*r()+.72*r()**5);
    add(radius*sin(a),128+503*t+n(27),radius*cos(a),.74+2.02*r()**2,4,'dust');
  }
  for(let i=0;i<1320;i++){
    const v=(i+18)/1338,a=v*5.15*TAU-.27,w=8+v*177;
    add(w*sin(a)+n(5),128+v*483+n(6),w*cos(a),i%9?.65+.95*r():2.1+.8*r(),5,'lamp');
  }
  return points;
}

export class Tree {
  items=makeTree();
  opening=new Opening(this.items);
  sprites=themes.map(optics);
  data=new Float32Array(this.items.length*6);
  bins=new Int32Array(86);
  theme=0; angle=0; velocity=0; spread=0; dispersed=false; orbitTurn=0;
  constructor(){
    const r=random(418);
    this.reflection=Array.from({length:1536},()=>{
      const t=r()**1.7;
      return {x:(r()+r()+r()-1.5)*(232-100*t),y:t*173,w:3+r()*(8+13*t),
              a:r()*(1-t*.89),phase:r()*TAU};
    });
  }
  textures(){return [...this.sprites.flatMap(Object.values),...this.opening.textures]}
  resize(w,h,scale){
    this.width=w;
    this.height=h;
    this.scale=scale;
    this.orbitWidth=min(800,.48*w/scale);
    this.orbitHeight=min(318,h*.345/scale);
    this.incline=w/h<=1.05?.85:.54;
  }
  pick(x,y){
    const dx=(x-this.cx)/this.scale,dy=(y-this.cy)/this.scale;
    if(this.dispersed)return 'gather';
    if(Math.hypot(dx,dy-crown)<43)return 'star';
    if(dy>=640&&dy<719&&abs(dx)<197)return 'reflection';
    return dy>120&&dy<640&&abs(dx)<24+(dy-120)*.38?'branch':'sky';
  }
  next(time){
    this.theme=(this.theme+1)%themes.length;
    this.spin={at:time,angle:this.angle};
    this.velocity=0;
    this.wave={at:time,x:0,y:625};
  }
  light(time,x,y){
    this.wave={at:time,x:(x-this.cx)/this.scale,y:(y-this.cy)/this.scale};
  }
  toggleSpread(calm){
    this.dispersed=!this.dispersed;
    this.spin=this.wave=null;
    this.velocity=0;
    if(calm)this.spread=Number(this.dispersed);
    return this.dispersed;
  }
  reset(){
    this.angle=this.spread=this.orbitTurn=this.velocity=0;
    this.dispersed=false;
    this.wave=this.spin=null;
  }
  advance(time,dt,idle){
    if(this.spin){
      const u=min(1,(time-this.spin.at)/1.12);
      this.angle=this.spin.angle+2.4*(1-(1-u)**3);
      if(u===1)this.spin=null;
    }else if(idle){
      this.angle+=(.102+this.velocity)*dt;
      this.velocity*=exp(-3.15*dt);
    }
    if(this.wave&&time-this.wave.at>1.65)this.wave=null;
    const before=this.spread;
    this.spread=this.dispersed?min(1,before+dt/2.05):max(0,before-dt/1.84);
    if(idle)this.orbitTurn+=.185*this.spread*dt;
    if(before&&this.spread===0)this.light(time,this.cx,this.cy+floor*this.scale);
  }
  lake(layer,t,clock,tex){
    const {quad}=layer;
    const k=smooth((t-.895)/.22)*(1-.73*this.spread);
    if(!k)return;
    quad(tex.mist,0,floor,495,68,k*.28);
    quad(tex.frost,0,floor,567,8,k*.89);
    quad(tex.mist,0,floor+23,373,135,k*.23);
    for(const p of this.reflection){
      const light=.5+.5*sin(p.phase+clock*4.12);
      quad(p.phase>5.9?tex.lamp:tex.frost,p.x+sin(clock*1.62+p.phase)*6,
        floor+p.y+sin(clock*2.54+p.phase),p.w*(1.48+light),2.9,k*p.a*(.36+1.04*light));
    }
  }
  // Re-bin by depth as the user turns the tree, then paint its dense needles
  // back to front. Light sprites remain additive, even when the branches part.
  project(t,time,clock,layer,tex){
    const points=this.items, ca=cos(this.angle),sa=sin(this.angle);
    const tilt=this.incline,rise=sqrt(1-tilt*tilt),phase=this.angle+this.orbitTurn;
    const wave=this.wave,radius=wave?(time-wave.at)*420:0;
    const palette=palettes[this.theme],data=this.data;
    const {quad}=layer;
    const dispersed=this.spread>0;
    const open=smooth(this.spread),flash=4*open*(1-open);
    this.bins.fill(-1);
    const orbitX=(this.width*.5-this.cx)/this.scale;
    const orbitY=(this.height*.43-this.cy)/this.scale;
    for(let i=0;i<points.length;i++){
      const p=points[i];
      if(t<p.riseTime-.15)continue;
      let z=p.z*ca-p.x*sa,x=p.x*ca+p.z*sa,y=p.y+z*.171;
      let f=0;
      if(p.kind==='dust'){
        x+=5*cos(clock*.53+p.phase);
        y+=6*sin(clock*.75+p.phase);
      }
      if(dispersed){
        f=smooth((this.spread-p.delay)/.73);
        const a=p.azimuth+phase+(1-f)*p.sweep;
        const u=sin(a)*p.orbit,v=cos(a)*p.orbit,h=p.altitude*rise+v*tilt;
        x+=(orbitX+this.orbitWidth*(.926*u+.378*h)-x)*f;
        y+=(orbitY+this.orbitHeight*(.926*h-.378*u)-y)*f-p.lift*f*(1-f);
        z+=(230*(v*rise-p.altitude*tilt)-z)*f;
      }
      const blink=.5+.5*sin(clock*p.rate+p.phase);
      const pulse=wave?max(0,1-abs(sqrt((x-wave.x)**2+(y-wave.y)**2)-radius)/69):0;
      const k=t>=4.54?1:smooth((t-p.riseTime+.15)/.44);
      const light=p.kind==='lamp'?smooth((t-4-.003*(p.y-128))/.26):k;
      const pearl=p.glint||p.kind==='lamp';
      if(pearl&&light>.01){
        const front=clamp(.5+.013*z);
        const glow=light*(p.kind==='lamp'?(.03+.34*front):.48+.25*front)*(.57+.42*blink);
        const size=p.diameter*(3.6+2*blink+pulse);
        quad(p.kind==='lamp'||p.phase>5.1?tex.lamp:tex.frost,x,y,size,size,glow);
        if(p.glint&&p.phase<1.64)quad(tex.starlight,x,y,size*1.2,size*1.34,glow);
        if(flash>.015){
          const dx=x-p.px,dy=y-p.py,len=sqrt(dx*dx+dy*dy);
          if(len>.01)quad(tex.frost,x-dx*.62,y-dy*.62,min(97,len*6),5,flash*.55,dx/len,dy/len);
        }
      }
      if(light===0)continue;
      p.px=x;p.py=y;
      p.size=p.diameter*(1+f*(-.29+z*.0009)+pulse*.55)*light;
      p.value=(.93+.11*blink+.71*pulse)*(.92+.08*light);
      if(p.kind==='dust')p.value*=.58+.42*blink;
      if(f>0)p.value=(.52+blink*.55)*(1+.53*flash);
      p.color=f>.15?(p.phase>5.57?5:1+i%4):p.ink;
      if(k<.94&&p.color<2)p.color=k<.62?3:2;
      const bin=max(0,min(this.bins.length-1,Math.floor((z+258)/6)));
      p.zNext=this.bins[bin];
      this.bins[bin]=i;
    }
    let j=0;
    for(let i of this.bins){
      while(i!==-1){
        const p=points[i],color=palette[p.color];
        data[j++]=p.px;data[j++]=p.py;data[j++]=p.size;
        data[j++]=color[0]*p.value;data[j++]=color[1]*p.value;data[j++]=color[2]*p.value;
        i=p.zNext;
      }
    }
    const solid=open<.72;
    layer.additive(!solid);
    layer.points(data,j,solid);
    layer.additive(true);
    // Surface glints and a strand of tiny warm lights sit over the snow.
    for(const p of points){
      if(!(p.glint||p.kind==='lamp')||t<p.riseTime)continue;
      const z=p.z*ca-p.x*sa;
      if(z<0&&!open)continue;
      if(p.kind==='lamp'&&!open&&p.diameter<2)continue;
      const blink=.5+.5*sin(p.rate*clock+p.phase);
      const lamp=p.kind==='lamp';
      const a=lamp?smooth((t-4-.003*(p.y-128))/.25):smooth((t-p.riseTime)/.31);
      const size=p.diameter*(2.95+blink*1.7);
      if(a>0){
        quad(lamp||p.phase>5.1?tex.lamp:tex.frost,p.px,p.py,size,size,a*(lamp?.51:.86)*(.57+.4*blink));
        if(p.glint&&p.phase<1.76)quad(tex.starlight,p.px,p.py,size,size*1.15,a*.91);
      }
    }
  }
  draw(layer,time,dt,idle,calm,t){
    if(t>=4.46)this.advance(time,dt,idle);
    const clock=calm?0:time;
    const tex=this.sprites[this.theme];
    layer.origin(this.cx,this.cy,this.scale);
    layer.additive(true);
    this.lake(layer,t,clock,tex);
    if(t<5.56)this.opening.behind(layer,t,this.width/(2*this.scale));
    if(t>1.37){
      layer.quad(tex.mist,0,364,551,786,.19*smooth((t-1.72)/1.96));
      this.project(t,time,clock,layer,tex);
    }
    if(t<5.56)this.opening.above(layer,t);
    if(t>3.93){
      const open=smooth(this.spread);
      const x=open*(this.width/2-this.cx)/this.scale;
      const y=crown+open*((this.height*.43-this.cy)/this.scale-crown);
      const pulse=exp(-(((t-4.15)/.18)**2));
      const k=smooth((t-3.93)/.2)*(.97+.05*cos(clock*2.45)+.44*pulse);
      const {quad}=layer;
      quad(tex.amber,x,y,180*k,180*k,.39);
      quad(tex.lamp,x,y,93*k,93*k,.99);
      quad(tex.rays,x,y,76*k,98*k,.99);
      quad(tex.lamp,x,y,(255+280*pulse)*k,3.1*k,.85);
      quad(tex.lamp,x,y,2.9*k,175*k,.77);
    }
    layer.additive(false);
  }
}
