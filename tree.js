import { paint, bough, ball, star, glint, glow, random, TAU } from './textures.js';

export const themes = [
  { balls: ['red','gold','red','pearl','gold'], lights: ['#fff49a','#ff970b','#ff4424'] },
  { balls: ['blue','pearl','blue','lilac','pearl'], lights: ['#c2ffff','#28caff','#607aff'] },
  { balls: ['pink','pearl','lilac','pink','gold'], lights: ['#ffe7fb','#ff6abd','#c864ff'] },
  { balls: ['jade','gold','red','blue','pink'], lights: ['#ffee9a','#ff9b18','#20ffaf'] }
];
const { sin, cos, min, max, abs, sqrt } = Math;
const envelope = t => 12 + 407 * t ** .96;
const sprites = {};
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
    this.rest = 0;
    const rng = random(25122026);
    const add = (kind, t, a, r, props) => this.items.push({
      kind, y:t * 980, r, ca:cos(a), sa:sin(a), phase:rng() * TAU, ...props
    });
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
  }

  textures() {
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
  }

  pick(x, y) {
    const dx = (x - this.cx) / this.scale, dy = (y - this.cy) / this.scale;
    if (dy > 895 && dy < 1100 && abs(dx) < 422) return 'present';
    if (Math.hypot(dx,dy+54) < 100) return 'star';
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

  project() {
    const s = sin(this.angle), c = cos(this.angle);
    for (const p of this.items) {
      p.dir = p.sa*c + p.ca*s;
      p.facing = p.ca*c - p.sa*s;
      p.z = p.facing * p.r;
      p.x = p.dir * p.r * this.widthFactor;
      p.py = p.y + p.z*.076;
      p.depth = p.z;
      if (p.kind==='branch') p.depth -= p.reach*.34*p.facing;
      if (p.kind==='ornament') p.depth += p.size*.58;
      if (p.kind==='light' || p.kind==='wire' || p.kind==='dot') p.depth += 7;
    }
    this.items.sort((a,b) => a.depth - b.depth);
  }

  draw(layer, time, dt, idle) {
    if (this.spin) {
      const u = min(1, (time-this.spin.at)/1.12);
      this.angle = this.spin.angle + 2.4 * (1 - (1-u)**3);
      if (u === 1) this.spin = null;
    } else if (idle && time > this.rest) {
      this.angle += (.044 + this.velocity) * dt;
      this.velocity *= Math.exp(-3.15 * dt);
    }
    if (this.wave && time - this.wave.at > 1.7) this.wave = null;
    this.project();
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
    quad(sprites.core,0,526,720,1052);
    const wave = this.wave;
    const radius = wave ? (time-wave.at)*833 : 0;
    for (const p of this.items) {
      const x=p.x, y=p.py;
      if (p.kind === 'branch') {
        if (p.facing < -.72 && p.r>100) continue;
        const dx = p.reach*p.dir*this.widthFactor, dy = p.drop + p.reach*p.facing*.076;
        const length = sqrt(dx*dx+dy*dy);
        const height = (length*.27 + p.reach*.27)*p.thickness;
        quad(branch[p.index],x-dx*.5,y-dy*.5,length,height,1,dx/length,dy/length);
        continue;
      }
      if (p.facing < -.22 && p.kind!=='dust') continue;
      if (p.kind==='dust' && p.facing<-.35 && abs(x)<envelope(p.y/980)) continue;
      const pulse = wave ? max(0,1-abs(Math.hypot(x-wave.x,y-wave.y) - radius)/150) : 0;
      const tw = .5 + .5*sin(time*2.75 + p.phase);
      switch (p.kind) {
        case 'ornament': {
          const r = p.size * (1+.17*pulse);
          box(dark,x+2,y+6,r*1.72);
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
          if (!p.last || p.last.facing<-.23) break;
          const dx=x-p.last.x, dy=y-p.last.py;
          const length=Math.max(.001,sqrt(dx*dx+dy*dy));
          quad(tex.string,x-dx/2,y-dy/2,length+1.2,4.5,.84,dx/length,dy/length);
          if (p.lamp) box(tex.bulb,x,y, (37+p.y*.012)*(1+pulse)*(.85+.34*tw));
          else box(tex.bulb,x,y,11*(1+tw*.4+pulse));
          if (p.glint) box(tex.flare,x,y,28+52*tw);
          break;
        }
        case 'light': {
          const r = p.size * (.73+.55*tw+pulse);
          box(p.accent ? tex.accent : tex.bulb,x,y,r);
          if (p.glint) box(tex.flare,x,y,r*1.55);
          break;
        }
        case 'dot':
          box(tex.bulb,x,y,p.size*(1.65+tw+pulse*4));
          break;
        case 'dust': {
          const sy = y + 7*sin(time+p.phase);
          box(tex.bulb,x,sy,p.size*(.8+tw+pulse),.22+.78*tw);
          if (p.glint) box(tex.flare,x,sy,15+24*tw,.22+.78*tw);
          break;
        }
      }
    }
    layer.additive(true);
    for (const p of this.items) {
      if (p.facing < -.08) continue;
      if (p.kind==='wire' && p.lamp) box(tex.bloom,p.x,p.py,77+12*sin(time*3+p.phase),.055 + .088*p.facing);
      if (p.kind==='light' && p.size>35) box(tex.bloom,p.x,p.py,p.size*2.4,.19);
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
    layer.additive(true);
    box(warmth,0,-53,443,.39+.1*sin(time*2.3));
    box(hot,0,-53,304,.59);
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
