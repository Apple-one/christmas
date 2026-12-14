import { paint, bough, ball, star, glint, glow, random, TAU } from './textures.js';

export const themes = [
  { balls: ['red','gold','red','pearl','gold'], lights: ['#fff49a','#ff970b','#ff4424'] },
  { balls: ['blue','pearl','blue','lilac','pearl'], lights: ['#c2ffff','#28caff','#607aff'] },
  { balls: ['pink','pearl','lilac','pink','gold'], lights: ['#ffe7fb','#ff6abd','#c864ff'] },
  { balls: ['jade','gold','red','blue','pink'], lights: ['#ffee9a','#ff9b18','#20ffaf'] }
];
const { sin, cos, min, max, abs, sqrt } = Math;
const envelope = t => 12 + 407 * t ** .96;
function smooth(t) {
  const u = max(0,min(t,1));
  return u*u*(3-2*u);
}
export const presents = new Image();
presents.src = new URL('./assets/presents.webp', import.meta.url).href;

// Tree coordinates run from 0 at the shoot to 1000 on the snow. Positive Z
// faces the observer. Store cylindrical coordinates for a cheap turntable.
export class Tree {
  constructor() {
    this.items = [];
    this.angle = 0;
    this.velocity = 0;
    this.theme = 0;
    this.wave = null;
    this.spin = null;
    this.dispersed = false;
    this.spread = 0;
    this.orbitTurn = 0;
    const rng = random(25122026);
    const add = (kind, t, a, r, props) => this.items.push({
      kind, y:t * 980, r, ca:cos(a), sa:sin(a), phase:rng() * TAU, ...props
    });
    const sprites = this.sprites = {};
    sprites.branch = Array.from({length: 12}, (_, i) => bough(i));
    sprites.balls = Object.fromEntries([...new Set(themes.flatMap(v => v.balls))].map(k => [k, ball(k)]));
    sprites.star = star();
    sprites.shine = glint('#ffe497');
    sprites.core = paint(300,432,c=>{
      c.scale(300/720,432/1052);
      c.translate(360,0);
      const bark = c.createLinearGradient(-37,0,37,0);
      for (const [i,color] of ['#160c06','#563018','#23130c','#482414','#291411','#8a4a20','#281714'].entries()) {
        bark.addColorStop(i/6,color);
      }
      c.fillStyle = bark;
      c.fillRect(-35,928,70,115);
      c.beginPath();
      c.moveTo(0,0);
      c.lineTo(-337,931);
      c.quadraticCurveTo(0,1010,337,931);
      c.fillStyle = '#031b1e';
      c.fill();
    });
    sprites.hot = glow('#fff7bd','#ffb639',true);
    sprites.warmth = glow('#ffb742','#ff8d20');
    sprites.dark = glow('#000916','#061020');
    sprites.theme = themes.map(({lights:[a,b,c]}) => ({
      string:paint(24,16,ctx=>{
        ctx.fillStyle=b;
        ctx.fillRect(0,2,24,12);
        ctx.fillStyle=a;
        ctx.fillRect(0,3,24,7);
      }),
      bulb:glow(a,b,true), bloom:glow(b,c), accent:glow('#fffaff',c,true), flare:glint(a)
    }));
    for (let i=0; i<19; i++) {
      const v = (i + .65) / 19;
      const n = Math.round(9 + 24 * v);
      const start = rng() * TAU;
      for (let j=0; j<n; j++) {
        const a = start + (j + rng() * .33) * TAU / n;
        const t = v + (rng() - .5) * .04;
        const reach = min(envelope(t) * .9, 61 + t * 140) * (.78 + rng() * .34);
        const drop = (37 + rng() * 52) * (.65 + t * .62);
        const r = envelope(t) * (.89 + rng() * .19 + .08 * Math.cos(i*2.05));
        add('branch', t, a, r, {
          reach, drop, index:Math.floor(rng() * 12), thickness:.86+rng()*.32
        });
        if (i > 0 && j%3!==0) {
          add('branch', t-.023, a + .08, r * .78, {
            reach:reach*.78, drop:drop*1.23, index:Math.floor(rng() * 8), thickness:1.25
          });
        }
      }
    }

    // String of warm bulbs, a finer companion strand, and loose stardust.
    let last = null;
    for (let i=0; i<=715; i++) {
      const u = i/715;
      const a = u * 5.42 * TAU - .15;
      const t = .078 + u * .865 + .023 * sin(a * 2.22) + .012 * sin(a * 1.28);
      const r = envelope(t) * .97 + 5;
      add('wire', t, a, r, {last, lamp:i % 4 === 0, glint:i % 32 === 8});
      last = this.items.at(-1);
      if (i % 2 === 0) {
        add('dot', t + .019 + .01 * sin(a*1.5), a, r + 9, {size:2+rng()*5});
      }
    }
    for (let i=0; i<750; i++) {
      const t = .03+.94*sqrt(rng()), a = rng()*TAU;
      add('light', t, a, envelope(t) * (.63 + .42*rng()), {
        size: 15 + rng()**2 * 38,
        accent:i%8 === 2, glint:i%22 === 4
      });
    }
    // Keep glass ornaments spaced on the conical surface, including at the seam.
    const occupied = [];
    for (let i=0; i<1500 && occupied.length<216; i++) {
      const t = .065 + .895 * sqrt(rng());
      const a = rng() * TAU;
      const size = (occupied.length < 84 ? 41 + rng()*17 : 15 + rng()*21) * (.69 + t*.36);
      const r = envelope(t)*.92;
      if (occupied.some(p => (p.t-t)**2 * 980**2 +
        2*r*p.r*(1-cos(a-p.a)) < ((p.size+size)*.74)**2)) continue;
      occupied.push({t,a,r,size});
      add('ornament', t, a, r, {
        size, color:Math.floor(rng()*5), isStar:occupied.length%11===0
      });
    }
    for (let i=0; i<500; i++) {
      const t = rng()*.96+.015;
      add('dust', t, rng()*TAU, envelope(t) * (1 + .18*rng()) + rng()**2*46, {
        size:3 + rng()**4 * 20, glint:i%17===0
      });
    }

    // Two winding streams carry the lights. Ornaments and boughs occupy
    // a wider volume on both sides of the luminous disk.
    for (const p of this.items) {
      const stream = p.kind==='wire' || p.kind==='dot' || (p.kind==='dust' && rng()<.65);
      const big = p.kind==='ornament';
      p.radius = stream ? .105+.855*rng() : .13+.84*sqrt(rng());
      p.azimuth = stream ? p.radius*6.4 + (rng()<.5 ? Math.PI : 0) + (rng()-.5)*.26 : p.phase;
      const height = stream ? .069 : (big ? .67 : .86)*sqrt(1-p.radius**2);
      p.altitude = height*(rng()*2-1);
      p.sweep = 1.8 + rng()*1.45;
      p.lift = 140+340*rng();
      p.delay = .008 + .16*p.y/1000 + .099*rng();
    }
  }

  textures() {
    const {sprites} = this;
    return [sprites.core, ...sprites.branch, ...Object.values(sprites.balls),
      sprites.star, sprites.shine, sprites.hot, sprites.warmth, sprites.dark,
      ...sprites.theme.flatMap(Object.values), ...(presents.naturalWidth ? [presents] : [])];
  }

  resize(w, h, bottom, safeTop) {
    const mobile = w/h <= .8 || (w<=600 && h>w);
    const edge = bottom - Math.min(h*.021, 19);
    const space = edge - (mobile ? h*.128 : h*.045) - safeTop;
    this.scale = Math.min(space / 1215, w / 910);
    this.widthFactor = min(1, w / (1015 * this.scale));
    this.floor = edge - Math.max(0, space-1215*this.scale) * .45;
    this.cx = w*.5;
    this.cy = this.floor - 1072 * this.scale;
    this.orbitWidth = min(1390, .464*w/this.scale);
    this.orbitHeight = min(586, (this.cy+417*this.scale-safeTop)/this.scale);
    this.incline = mobile ? .81 : .59;
    this.orbitScale = min(1, sqrt(this.orbitWidth/850));
  }

  pick(x, y) {
    const dx = (x - this.cx) / this.scale, dy = (y - this.cy) / this.scale;
    if (dy > 895 && dy < 1100 && abs(dx) < 422) return 'present';
    if (this.dispersed) {
      return Math.hypot(dx/this.orbitWidth,(dy-417)/this.orbitHeight)<1 ? 'gather' : 'sky';
    }
    if (Math.hypot(dx,dy-this.starY) < 100) return 'star';
    if (dy >= 0 && dy < 1030 && abs(dx) < envelope(dy/1000) + 45) return 'branch';
    return 'sky';
  }

  next(time) {
    this.theme = (this.theme + 1) % themes.length;
    this.spin = {at:time, angle:this.angle};
    this.velocity = 0;
    this.wave = {at:time, x:0, y:1000};
  }

  light(time,x,y) {
    this.wave = {at:time,x:(x-this.cx)/this.scale,y:(y-this.cy)/this.scale};
  }

  toggleSpread(reduceMotion=false) {
    this.dispersed = !this.dispersed;
    this.spin = this.wave = null;
    this.velocity = 0;
    if (reduceMotion) this.spread = Number(this.dispersed);
    return this.dispersed;
  }

  get starY() {
    return -53 + 470 * smooth(this.spread);
  }

  // A reversible travel clock and fixed per-item delays preserve positions
  // when the viewer changes direction during a flight.
  project() {
    const s = sin(this.angle), c = cos(this.angle);
    const phase = this.angle + this.orbitTurn;
    const tilt = this.incline, rise = sqrt(1-tilt*tilt);
    for (const p of this.items) {
      p.dir = p.sa*c + p.ca*s;
      p.facing = p.ca*c - p.sa*s;
      const z = p.facing * p.r;
      const x = p.dir * p.r * this.widthFactor, y = p.y + z*.076;
      const f = smooth((this.spread-p.delay)/.72);
      p.fly = f;
      p.prevX = p.x;
      p.prevY = p.py;
      if (f > 0) {
        // Tilt a rotating 3D disk toward the viewer, then roll it in the sky.
        const a = p.azimuth + phase + (1-f)*p.sweep;
        const u = sin(a)*p.radius;
        const v = cos(a)*p.radius;
        const h = p.altitude*rise + v*tilt;
        const depth = v*rise - p.altitude*tilt;
        p.x = x + (this.orbitWidth*(.928*u+.372*h)-x)*f;
        p.py = y + (417+this.orbitHeight*(.928*h-.372*u)-y)*f - p.lift*f*(1-f);
        p.z = z + (depth*550-z)*f;
        p.zoom = 1 + ((.85 + .37*depth)*this.orbitScale-1)*f;
      } else {
        p.x=x;
        p.py=y;
        p.z=z;
        p.zoom=1;
      }
      p.depth = p.z;
      if (p.kind==='branch') p.depth -= p.reach*.34*p.facing*(1-f);
      if (p.kind==='ornament') p.depth += p.size*.58*p.zoom;
      if (p.kind==='light' || p.kind==='wire' || p.kind==='dot') p.depth += 7;
    }
    this.items.sort((a,b) => a.depth - b.depth);
  }

  draw(layer, time, dt, idle) {
    if (this.spin) {
      const u = min(1, (time-this.spin.at)/1.12);
      this.angle = this.spin.angle + 2.4 * (1 - (1-u)**3);
      if (u === 1) this.spin = null;
    } else if (idle) {
      this.angle += (.044 + this.velocity) * dt;
      this.velocity *= Math.exp(-3.15 * dt);
    }
    if (this.wave && time - this.wave.at > 1.7) this.wave = null;
    const before = this.spread;
    this.spread = this.dispersed ? min(1,before+dt/2.05) : max(0,before-dt/1.82);
    if (idle) this.orbitTurn += .19*this.spread*dt;
    const moving = before!==this.spread;
    if (moving && this.spread===0) this.light(time,this.cx,this.cy+940*this.scale);
    const open = smooth(this.spread);
    const flash = 4*open*(1-open);
    this.project();
    const {sprites} = this;
    const tex = sprites.theme[this.theme];
    const theme = themes[this.theme];
    const {branch,shine,hot,warmth,star,dark} = sprites;
    layer.origin(this.cx,this.cy,this.scale);
    const {quad} = layer;
    const box=(img,x,y,r,alpha=1)=>quad(img,x,y,r,r,alpha);
    quad(dark,0,1028,1240,185,.68);
    quad(dark,0,1034,964,120,.48);
    layer.additive(true);
    quad(warmth,0,1050,1322,245,.40);
    quad(tex.bloom,0,567,998,1150,.15);
    layer.additive(false);
    const trunk = 1-smooth(this.spread/.23);
    if (trunk>0) quad(sprites.core,0,526,720,1052,trunk);
    const cord = 1-smooth(this.spread/.15);
    const wave = this.wave;
    const radius = wave ? (time-wave.at)*833 : 0;
    for (const p of this.items) {
      const {x,py:y,fly:f,zoom}=p;
      if (p.kind === 'branch') {
        const leaf = 1-smooth(f*2.8);
        if (leaf>0 && (p.facing>=-.72 || p.r<=100)) {
          const dx = p.reach*p.dir*this.widthFactor, dy = p.drop + p.reach*p.facing*.076;
          const length = sqrt(dx*dx+dy*dy);
          const height = (length*.27 + p.reach*.27)*p.thickness;
          const spin = (1-leaf)*(p.phase-3);
          const u=dx*cos(spin)-dy*sin(spin), v=dx*sin(spin)+dy*cos(spin);
          quad(branch[p.index],x-u*leaf*.5,y-v*leaf*.5,length*leaf,height*leaf,leaf,u/length,v/length);
        }
        if (f>0) {
          const size = zoom*(13+14*(1+sin(time*2+p.phase))+14*flash);
          box(p.index%4===0 ? tex.accent : tex.bulb,x,y,size,1-leaf);
          if (p.index===0) box(tex.flare,x,y,size*1.6,1-leaf);
        }
        continue;
      }
      const back = p.kind==='dust' ? p.facing<-.35 && abs(x)<envelope(p.y/980) : p.facing<-.22;
      const visible = back ? smooth(f*4) : 1;
      if (!visible) continue;
      const pulse = wave ? max(0,1-abs(Math.hypot(x-wave.x,y-wave.y) - radius)/150) : 0;
      const tw = .5 + .5*sin(time*2.75 + p.phase);
      switch (p.kind) {
        case 'ornament': {
          const r = p.size * (1+.17*pulse)*zoom*visible;
          if (f<1) box(dark,x+2,y+6,r*1.72,1-f);
          if (p.isStar) {
            box(tex.bulb,x,y,r*2.6);
            box(star,x,y,r*1.29);
          } else {
            quad(sprites.balls[theme.balls[p.color]],x,y-r*.075,r,r*1.15);
            if (tw > .8) box(shine,x-r*.19,y-r*.26, r*(tw-.8)*4);
          }
          break;
        }
        case 'wire': {
          if (cord>0 && p.last && p.last.facing>=-.23) {
            const dx=x-p.last.x, dy=y-p.last.py;
            const length=Math.max(.001,sqrt(dx*dx+dy*dy));
            if (length<30) quad(tex.string,x-dx/2,y-dy/2,length+1.2,4.5,.84*cord,dx/length,dy/length);
          }
          if (p.lamp) box(tex.bulb,x,y,(37+p.y*.012)*(1+pulse)*(.85+.34*tw)*zoom,visible);
          else box(tex.bulb,x,y,(11+16*f)*(1+tw*.4+pulse)*zoom,visible);
          if (p.glint) box(tex.flare,x,y,(28+52*tw)*zoom,visible);
          break;
        }
        case 'light': {
          const r = p.size * (.73+.55*tw+pulse)*zoom;
          box(p.accent ? tex.accent : tex.bulb,x,y,r,visible);
          if (p.glint) box(tex.flare,x,y,r*1.55,visible);
          break;
        }
        case 'dot':
          box(tex.bulb,x,y,p.size*(1.65+tw+pulse*4+3*f)*zoom,visible);
          break;
        case 'dust': {
          const sy = y + 7*sin(time+p.phase);
          box(tex.bulb,x,sy,p.size*(.8+tw+pulse)*zoom,(.22+.78*tw)*visible);
          if (p.glint) box(tex.flare,x,sy,(15+24*tw)*zoom,(.22+.78*tw)*visible);
          break;
        }
      }
    }
    layer.additive(true);
    for (const p of this.items) {
      if (moving && p.fly>0 && p.fly<1 && p.prevX!==undefined &&
          (p.kind==='light' || p.kind==='ornament' || p.lamp)) {
        // Tangent streaks follow the actual direction, including on reversal.
        const dx=p.x-p.prevX, dy=p.py-p.prevY;
        const distance=sqrt(dx*dx+dy*dy);
        if (distance>0) {
          const length=min(145, distance*.10/dt)*p.zoom;
          const u=dx/distance, v=dy/distance;
          quad(tex.bulb,p.x-u*length*.25,p.py-v*length*.25,length*1.5,10*p.zoom,
            1.5*p.fly*(1-p.fly),u,v);
        }
      }
      if (p.facing < -.08 && p.fly===0) continue;
      if (p.kind==='wire' && p.lamp) {
        const alpha=(.055 + .088*p.facing)*(1-p.fly)+.097*p.fly;
        box(tex.bloom,p.x,p.py,(77+12*sin(time*3+p.phase))*p.zoom,max(0,alpha));
      }
      if (p.kind==='light' && p.size>35) box(tex.bloom,p.x,p.py,p.size*2.4*p.zoom,.19*(1-.65*p.fly));
      if (wave && p.kind==='light') {
        const f=max(0,1-abs(Math.hypot(p.x-wave.x,p.py-wave.y)-radius)/120);
        if (f>.02) box(hot,p.x,p.py,150*f,.24);
      }
    }
    layer.additive(false);
    if (presents.naturalWidth) {
      quad(dark,0,1041,932,91,.84);
      quad(presents,0,974+96*(1-this.widthFactor),750*this.widthFactor,250*this.widthFactor);
    }
    // Eight rays slowly turn behind the five gilded facets.
    layer.origin(this.cx,this.cy+this.scale*(this.starY+53),this.scale*(1+.16*flash));
    layer.additive(true);
    box(warmth,0,-53,443+195*flash,.39+.1*sin(time*2.3)+.2*flash);
    box(hot,0,-53,304+148*flash,.59);
    quad(shine,0,-53,301,301,.58,cos(time*.12),sin(time*.12));
    layer.additive(false);
    box(star,0,-53,152+3*sin(2*time));
    layer.additive(true);
    box(hot,0,-53,102,.44);
    box(shine,0,-53,137,.58);
    box(shine,-22,-76,77,.46+.35*sin(3.2*time));
    layer.additive(false);
    layer.flush();
  }
}
