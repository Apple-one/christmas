// Shared geometry for the three music-driven bursts. Distances are expressed in
// radii. Each launch has its own spin, wind and elapsed time, including on resize.
import { paint, glint, glow, random, TAU } from './textures.js?v=4';

const { sin, cos, min, max, sqrt, exp, PI } = Math;
const clamp = u => min(1,max(0,u));
function smooth(a,b,t) {
  const u=clamp((t-a)/(b-a));
  return u*u*(3-2*u);
}

// A small bright core with a broad, low-intensity halo. The 2D fallback and
// WebGL renderer use the same sprites and additive blending.
function ember(color) {
  return paint(48,48,c=>{
    const g=c.createRadialGradient(24,24,0,24,24,24);
    g.addColorStop(0,'#fffffc');
    g.addColorStop(.08,color);
    g.addColorStop(.15,color+'ef');
    g.addColorStop(.22,color+'5a');
    g.addColorStop(.38,color+'2e');
    g.addColorStop(.68,color+'0a');
    g.addColorStop(1,color+'00');
    c.fillStyle=g;
    c.fillRect(0,0,48,48);
  });
}

function filament(color) {
  return paint(8,16,c=>{
    const g=c.createLinearGradient(0,0,0,16);
    g.addColorStop(0,color+'00');
    g.addColorStop(.36,color+'7c');
    g.addColorStop(.5,color);
    g.addColorStop(.64,color+'7c');
    g.addColorStop(1,color+'00');
    c.fillStyle=g;
    c.fillRect(0,0,8,16);
  });
}

const cream=ember('#ffe59a'), frost=ember('#d9ffff');
const mint=ember('#2effc5'), ice=ember('#40e6ff'), blue=ember('#477bff');
const violet=ember('#b958ff'), rose=ember('#ff70de');
const coldStar=glint('#c3f7ff');
const blueLine=filament('#68caff'), lilacLine=filament('#d588ff');
const iceHaze=glow('#138fff','#1856ff'), purpleHaze=glow('#a344ff','#5b22ff');
const crystal=paint(96,24,c=>{
  // Two differently lit facets, separated by an almost white spine.
  for (const side of [-1,1]) {
    c.beginPath();
    c.moveTo(0,12);
    c.lineTo(38,12+side*12);
    c.lineTo(96,12);
    c.closePath();
    c.fillStyle=side===1?'#37f5de88':'#337dffcb';
    c.fill();
  }
  c.fillStyle='#eaffffdd';
  c.fillRect(0,10.7,96,2.6);
});
// Sample each gradient once when building the sprite sheet. The paired
// highlight keeps the tips luminous without washing the trails out to white.
function willowGradient(stops) {
  return stops.map(([color,tip])=>({
    trail:filament(color),spark:ember(color),core:ember(tip),
    star:glint(tip),haze:glow(color,color)
  }));
}
export const willowGradients=[
  // Champagne gold to scarlet.
  willowGradient([
    ['#ffc250','#ffeda8'],['#ffb338','#ffe08d'],['#ffa024','#ffd375'],
    ['#ff8323','#ffbd63'],['#ff6018','#ff9b49'],['#ff4014','#ff7b39'],
    ['#ff2311','#ff6134'],['#ff1417','#ff4c39'],['#ff0a24','#ff4653']
  ]),
  // Cherry blossom to wisteria.
  willowGradient([
    ['#ff4883','#ffc2d1'],['#ff398b','#ffafc9'],['#ff269a','#ffa6d3'],
    ['#f72bb7','#ff98e2'],['#e337da','#ff9af5'],['#c438f4','#ed91ff'],
    ['#a730ff','#d390ff'],['#892fff','#bb96ff'],['#702aff','#ae9aff']
  ]),
  // Mint to the blue-pink aurora.
  willowGradient([
    ['#00ff96','#8fffd0'],['#00ffb3','#8effe4'],['#00e8d1','#82fffb'],
    ['#00bfff','#77eaff'],['#1884ff','#83c4ff'],['#5e54ff','#adadff'],
    ['#b539ff','#e09aff'],['#ff2bc2','#ff9bdb'],['#ff287d','#ff9dbf']
  ])
];
export const burstTextures=[cream,frost,mint,ice,blue,violet,rose,coldStar,
  blueLine,lilacLine,iceHaze,purpleHaze,crystal,
  ...willowGradients.flatMap(ramp=>ramp.flatMap(Object.values))];

function dot(quad,img,x,y,d,a) {
  if (a>.009 && d>.1) quad(img,x,y,d,d,min(1,a));
}
function line(quad,img,x,y,ex,ey,width,a) {
  if (a<.012) return;
  const dx=ex-x,dy=ey-y,len=sqrt(dx*dx+dy*dy);
  if (len>.08) quad(img,(x+ex)/2,(y+ey)/2,len+.25,width,min(1,a),dx/len,dy/len);
}

// Weeping willow. Drag diminishes the outward velocity while gravity
// keeps bending the tails down. Sample the same paths at earlier times.
const rand=random(7174);
const branches=Array.from({length:132},(_,i)=>{
  const speed=(i%4===0 ? .98 : .26+.73*rand())*(.87+.13*rand());
  return {
    angle:TAU*(i*.618034+.003*rand()),speed,drag:1.57+rand()*.32,
    gravity:.126+rand()*.042,wind:.009+rand()*.021,life:2.4+rand()*.92,
    phase:rand()*TAU,strength:(.48+.52*rand())*(i%4===0 ? 1 : .8),
    width:.47+.61*rand()
  };
});
const showers=Array.from({length:33},()=>Array.from({length:8},()=>{
  const a=rand()*TAU,d=.012+.104*rand();
  return {birth:.63+1.06*rand(),dx:cos(a)*d,dy:sin(a)*d,life:.67+.93*rand()};
}));

function willow({quad,fallback},t,x,y,R,seed,ramp) {
  const fine=!fallback && R>82;
  const steps=fine ? 16 : 10, unit=max(.49,R/180);
  const duration=1.14+t*.295, wind=sin(seed)*.024;
  for (let i=0;i<branches.length;i++) {
    if (!fine && i%3===1) continue;
    const p=branches[i], a=p.angle+seed;
    const vx=cos(a)*p.speed, vy=sin(a)*p.speed*.93-.1;
    // A slight diagonal keeps the gradient visible as the branches fall.
    // The tip keeps its hue; the tail blends back toward the burst center.
    const across=.68*vx+.13*vy;
    const tip=ramp[Math.round(clamp(.5+across)*(ramp.length-1))];
    const alpha=p.strength*clamp((p.life-vy*.29-t)*1.34);
    if (alpha<=.01) continue;
    const reach=1.07*(1-exp(-p.drag*t));
    const drift=p.wind+wind;
    const hx=x+R*(vx*reach+drift*t*t);
    const hy=y+R*(vy*reach+p.gravity*t*t);
    let px=hx,py=hy;
    for (let j=1;j<=steps;j++) {
      const l=j/steps, past=max(0,t-l*duration);
      const d=1.07*(1-exp(-p.drag*past));
      const ex=x+R*(vx*d+drift*past*past);
      const ey=y+R*(vy*d+p.gravity*past*past);
      const glow=alpha*(1-l*.96);
      const tint=ramp[Math.round(clamp(.5+across*d)*(ramp.length-1))];
      line(quad,tint.trail,px,py,ex,ey,p.width*unit*3.3,glow);
      const flicker=(.5+.5*sin(j*9.26+t*22+p.phase))**3;
      const spread=unit*(.31+l*3)*sin(p.phase*12+j*47);
      dot(quad,l<.35?tint.core:tint.spark,ex+spread,ey+1.6*spread,
        unit*(6+15*flicker)*(1-l*.49),glow*(.56+flicker));
      if (past===0) break;
      px=ex; py=ey;
    }
    const pulse=sin(t*17+p.phase*3), head=alpha*(.84+.32*pulse);
    dot(quad,tip.spark,hx,hy,unit*30,head*.67);
    dot(quad,tip.core,hx,hy,unit*16,head);
    if (i%4!==0) continue;
    dot(quad,tip.star,hx,hy,unit*(26+12*pulse),head);
    for (const s of showers[i/4]) {
      const u=t-s.birth;
      if (u<=0 || u>s.life) continue;
      const past=s.birth+.54*u, d=1.07*(1-exp(-p.drag*past));
      const ex=x+R*(vx*d+drift*past*past+s.dx*u+.019*u*u);
      const ey=y+R*(vy*d+p.gravity*past*past+s.dy*u+.124*u*u);
      const twinkle=.23+.77*(.5+.5*sin(t*17+p.phase+s.birth*29))**2;
      dot(quad,tip.spark,ex,ey,unit*(14+12*twinkle),clamp(u*5)*clamp((s.life-u)*2)*twinkle);
    }
  }
}

// Ice crystal. Branches start only once the parent comet has reached the
// junction. When the six arms fade, their points detach into falling sparks.
const shards=[];
function shard(x,y,angle,len,birth,duration,width,tint,level) {
  const count=[26,8,3][level];
  const sparks=Array.from({length:count},(_,i)=>({
    at:(i+rand())/count,cross:rand()-.5,delay:rand(),speed:rand(),tint:rand()
  }));
  shards.push({x,y,angle,len,birth,duration,width,tint,level,sparks,phase:rand()*TAU,fade:rand()*.24});
}
for (let arm=0;arm<6;arm++) {
  const a=arm*PI/3,ux=cos(a),uy=sin(a),mid=a+PI/6;
  const tint=arm%2?mint:ice, duration=1.09+.048*rand();
  shard(0,0,a,1,0,duration,3.02,tint,0);
  shard(0,0,mid,.34,.055,.53,1.34,blue,1);
  for (const side of [-1,1]) {
    const b=a+side*PI/3;
    shard(.125*ux,.125*uy,a+side*2*PI/3,.125,.091,.23,1.14,ice,2);
    shard(.217*cos(mid),.217*sin(mid),mid+side*PI/3,.085,.32,.23,.88,mint,2);
    for (const [j,reach,width] of [[.235,.185,1.3],[.436,.287,2.04],[.615,.197,1.52],[.775,.137,1.22]]) {
      const bx=j*ux,by=j*uy, start=(1-sqrt(1-j))*duration+.057, span=.36+reach*1.23;
      shard(bx,by,b,reach,start,span,width,j===.436?tint:ice,1);
      if (j===.436 || j===.615) {
        const ox=bx+reach*.57*cos(b),oy=by+reach*.57*sin(b);
        shard(ox,oy,b+side*PI/3,.36*reach,start+.42*span,.245,.96,blue,2);
        shard(ox,oy,a,.33*reach,start+.42*span,.255,.91,mint,2);
      }
    }
  }
}

const snowDust=Array.from({length:138},(_,i)=>({
  a:TAU*(i+rand()*.8)/138, reach:.46+.88*sqrt(rand()),drag:1.4+rand()*1.85,
  gravity:.04+rand()*.082,weight:rand(),delay:rand(),color:[mint,ice,blue,frost][i%4]
}));

function snowflake({quad,fallback},t,x,y,R,seed) {
  const unit=max(.48,R/150), fall=max(0,t-1.44);
  const spin=sin(seed)*.18-.1+.105*(1-exp(-2.4*t))+.045*t-PI/2;
  const co=cos(spin),si=sin(spin);
  const cx=x+R*.05*cos(seed)*(.15*t+fall**2*.4),cy=y+R*(.015*t*t+.095*fall**2);
  const size=R*(1-.15*exp(-1.7*t)+.045*fall);
  const shine=smooth(.4,1.17,t)*(1-smooth(1.39,1.97,t));
  dot(quad,iceHaze,cx,cy,2.14*size,.19*(1-smooth(1.39,2.12,t)));
  for (const p of snowDust) {
    const age=t-p.delay*.12,w=p.weight;
    const alpha=smooth(0,.1,age)*(1-smooth(.35+w*.38,1.55+w*1.31,age))*
      (.55+.26*sin(p.a*27+9*t)+.17*p.delay);
    if (alpha<.01) continue;
    const ux=cos(p.a+seed),uy=sin(p.a+seed);
    const d=R*p.reach*(1-exp(-p.drag*age));
    const px=x+ux*d,py=y+uy*d+R*p.gravity*age*age;
    const tail=R*p.reach*exp(-p.drag*age)*(exp(p.drag*min(age,.08+p.delay*.14))-1);
    line(quad,blueLine,px,py,px-tail*ux,py-tail*uy-R*p.gravity*age*.27,unit*(1+2*w),alpha*.65);
    dot(quad,p.color,px,py,unit*(7+13*w),alpha);
  }
  for (const p of shards) {
    const age=t-p.birth;
    if (age<=0) continue;
    const progress=1-(1-clamp(age/p.duration))**2;
    const len=size*p.len, d=progress*len, weight=unit*p.width;
    const ux=cos(p.angle+spin),uy=sin(p.angle+spin);
    const bx=cx+size*(co*p.x-si*p.y),by=cy+size*(si*p.x+co*p.y);
    const ex=bx+d*ux,ey=by+d*uy;
    const light=(1-smooth(1.43+p.fade,1.97+p.fade,t))*smooth(0,.09,age)*
      (.72+.17*sin(t*5+p.phase)+.1*shine);
    if (light>.005) {
      quad(crystal,(bx+ex)/2,(by+ey)/2,d,weight*(3.78+1.58*shine),light,ux,uy);
      const hot=1-smooth(p.duration*.73,p.duration+.15,age);
      dot(quad,p.tint,ex,ey,unit*((p.level?15:31)+hot*13),light);
      if (p.level<2) {
        dot(quad,coldStar,ex,ey,unit*(p.level?13:28)*(1+hot*.5+.22*sin(p.phase+t*10)),light);
      }
    }
    for (const s of p.sparks) {
      if (s.at>progress) break;
      const detach=max(0,t-1.34-.58*s.delay);
      const fade=1-smooth(1.53+.43*s.speed,2.24+1.32*s.tint,t);
      if (fade<.01) continue;
      const along=len*s.at+R*detach*(s.speed-.24)*.17;
      const across=s.cross*(weight*(3+8*s.delay)+R*detach*(.08+.29*s.tint));
      const px=bx+ux*along-uy*across+detach*unit*sin(t*4+s.at*17)*3;
      const py=by+uy*along+ux*across+detach*detach*R*(.025+.19*s.speed);
      const pulse=.65+.35*sin(t*(7+7*s.tint)+s.delay*31);
      const alpha=fade*(.23+.77*pulse);
      dot(quad,s.tint>.72?frost:s.cross>0?p.tint:ice,px,py,unit*(5.5+12.4*s.speed**2),alpha);
      if (s.tint>.97) dot(quad,coldStar,px,py,unit*14,alpha);
    }
    if (p.level!==0) continue;
    // A small secondary burst at each of the six tips.
    const ageTip=t-p.duration-p.fade*.7;
    if (ageTip<=0) continue;
    const burst=smooth(0,.065,ageTip)*(1-smooth(.04,.53,ageTip));
    dot(quad,iceHaze,ex,ey,R*.46,burst*.42);
    dot(quad,coldStar,ex,ey,unit*(18+24*burst),burst);
    for (let i=0;i<17;i++) {
      const s=p.sparks[i],a=TAU*(i+.55*s.at)/17+p.angle;
      const alpha=(1-smooth(.24+.4*s.tint,.91+1.35*s.delay,ageTip))*(.68+.32*cos(15*ageTip+9*s.speed));
      const d=R*(.093+.192*s.tint)*(1-exp(-3.8*ageTip));
      const px=ex+d*cos(a),py=ey+d*sin(a)+R*(.06+.16*s.speed)*ageTip*ageTip;
      dot(quad,i%3===0?frost:p.tint,px,py,unit*(8+11*s.tint),alpha);
      if (!fallback && i%7===1) dot(quad,coldStar,px,py,unit*(6+6*s.tint),alpha);
    }
  }
}

// Aurora orbit. Project a spherical core and three inclined rings, then
// release each point into its own descending path as the rings dissolve.
const globe=Array.from({length:226},(_,i)=>{
  const a=i*2.3999632, r=sqrt(1-(i/113-1)**2)*(.34+.14*rand());
  return {dx:r*cos(a),dy:r*sin(a),phase:a*4,v:rand(),color:i%8===0?cream:rand()<.45?rose:violet};
});
const rings=[[223,1.163,mint],[173,1.01,ice],[94,.808,cream]].map(([n,size,color])=>({
  size,color,stars:Array.from({length:n},(_,i)=>{
    const u=rand(),w=rand(),gap=(rand()-.5)*(.023+u**3*.07);
    return {angle:TAU*i/n,u,w,gap};
  })
}));

function orbit({quad,fallback},t,x,y,R,seed) {
  const unit=max(.48,R/180),tilt=-.43+.1*sin(t*1.6+seed);
  const co=cos(tilt),si=sin(tilt),dissolve=max(0,t-1.74);
  const fade=clamp(3.37-t),expand=R*(1-exp(-2.24*t));
  y+=R*.026*t*t;
  dot(quad,purpleHaze,x,y,R*2.5,fade*.31);
  for (let i=0;i<globe.length;i++) {
    const p=globe[i],dx=p.dx*expand,dy=p.dy*expand;
    const px=x+dx+R*(p.v-.5)*dissolve*.23,py=y+dy+R*dissolve*dissolve*(.08+.22*p.v);
    const alpha=clamp((2.63+.65*p.v-t)*1.52)*(.61+.37*sin(p.phase+t*9));
    if (!fallback || i%2===0) {
      line(quad,lilacLine,x+dx*.23,y+dy*.23,px,py,unit*2.1,alpha*.72*clamp(1.6-t*.58));
    }
    dot(quad,p.color,px,py,unit*(12+17*p.v),alpha*.81);
    if (i%9===0) dot(quad,coldStar,px,py,unit*32,alpha);
  }
  for (let j=0;j<rings.length;j++) {
    const {size,color,stars}=rings[j];
    const radius=R*size*(1-exp(-2.47*t)),roll=.286*min(t,2.26)+j*4;
    for (let i=0;i<stars.length;i++) {
      const p=stars[i],a=p.angle+roll,s=sin(a);
      const dx=(cos(a)+p.gap)*radius,dy=(.288*s+p.gap*.76)*radius;
      const px=x+dx*co-dy*si+R*(p.w-.55)*dissolve*.33;
      const py=y+dx*si+dy*co+R*(.064+.21*p.u)*dissolve*dissolve;
      const alpha=clamp((2.52+p.w*.86-t)*1.58)*(.51+.485*sin(19*p.u+9*t))*(s<-.75?.54:1);
      dot(quad,color,px,py,unit*(16+14*p.u),alpha*.89);
      if (i%15===0) dot(quad,coldStar,px,py,unit*(32+10*sin(10*t+i)),alpha);
      if (i%3===0 && t<.85) line(quad,blueLine,x+.42*dx,y+.42*dy,px,py,unit*2,alpha*(.85-t));
    }
    const life=clamp((2.46-t)*1.64);
    for (let i=0;life>0 && i<38;i++) {
      const a=t*(1.5+.4*j)+j*2.9-i*.015;
      const dx=cos(a)*radius,dy=sin(a)*radius*.288;
      const px=x+dx*co-dy*si,py=y+dx*si+dy*co;
      dot(quad,color,px,py,unit*(1-i/38)*27,life*.6);
      if (!i) dot(quad,coldStar,px,py,unit*78,life);
    }
  }
  for (let i=0;i<83;i++) {
    const p=snowDust[i],a=p.a+seed,d=R*(.62+.42*p.weight)*(1-exp(-1.57*t));
    const px=x+cos(a)*d,py=y+sin(a)*d+R*.11*p.delay*t*t;
    const alpha=clamp((2.64+p.weight*.85-t)*1.74)*(.31+.66*(.5+.5*sin(p.weight*17+t*9))**2);
    line(quad,blueLine,x+(px-x)*.71,y+(py-y)*.71,px,py,unit*1.8,alpha*clamp(1.56-t*.73));
    dot(quad,i%2?mint:rose,px,py,unit*(12+16*p.weight),alpha);
    if (i%3===0) dot(quad,coldStar,px,py,unit*32,alpha);
  }
  dot(quad,rose,x,y,unit*69,fade);
  dot(quad,coldStar,x,y,unit*(76+26*sin(t*6)),fade);
}

export const bursts={willow,snowflake,orbit};
