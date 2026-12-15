import { random, paint, TAU } from './textures.js';

// Multiscale noise gives the veil of distant dust a soft, uneven edge.
// The result is cached between frames and recolored with the tree.
function field() {
  const r=random(821);
  const noise=Float32Array.from({length:65536},()=>r());
  function sample(x,y) {
    const i=Math.floor(x),j=Math.floor(y);
    let u=x-i,v=y-j;
    u=u*u*(3-2*u); v=v*v*(3-2*v);
    const k=(i+256*j)&65535;
    return (noise[k]*(1-u)+noise[(k+1)&65535]*u)*(1-v)+
      (noise[(k+256)&65535]*(1-u)+noise[(k+257)&65535]*u)*v;
  }
  function clouds(x,y) {
    let a=.5,sum=0;
    for(let i=0;i<6;i++) {
      sum+=sample(x,y)*a;
      const nx=1.65*x-1.27*y+61;
      y=1.27*x+1.65*y+89; x=nx; a*=.53;
    }
    return sum;
  }
  const w=900,h=600;
  const layers=new Float32Array(w*h*3);
  for(let j=0;j<h;j++) {
    const y=j/h;
    for(let i=0;i<w;i++) {
      const x=i/w;
      const bend=clouds(2.4*x+.6,3.6*y)-.5;
      const f=clouds(5*x+1.3*bend,5*y+2*bend);
      const u=y+.61*x-.75+.14*bend+.095*Math.sin(7*x);
      const v=y-.35*x-.17-.31*bend;
      const band=Math.exp(-19*u*u);
      const core=Math.exp(-37*(x-.5)**2-4*(y-.53)**2);
      const deep=Math.exp(-42*v*v);
      const k=3*(i+w*j);
      const mist=Math.max(0,f-.18)**2;
      layers[k]=.005+mist*(.32*band+.09*deep)+.12*core;
      layers[k+1]=.012+mist*(.27*deep+.048)+Math.max(0,bend)*.19;
      layers[k+2]=r()*2+3*core;
    }
  }
  return paintSky;
  function paintSky(palette) {
    const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
    const a=rgb(palette[0]),b=rgb(palette[3]);
    return paint(w,h,c=>{
      const image=c.createImageData(w,h);
      const out=image.data;
      for(let k=0,i=0;k<layers.length;k+=3,i+=4) {
        const nebula=layers[k], haze=layers[k+1], dust=layers[k+2];
        out[i]=1+dust+a[0]*nebula+b[0]*haze;
        out[i+1]=2+dust+a[1]*nebula+b[1]*haze;
        out[i+2]=9+dust+a[2]*nebula+b[2]*haze;
        out[i+3]=255;
      }
      c.putImageData(image,0,0);
    });
  }
}

export class Sky {
  constructor(canvas,palettes) {
    this.canvas=canvas;
    const paintSky=field();
    this.veils=palettes.map(paintSky);
    this.palettes=palettes;
    const r=random(965);
    this.stars=Array.from({length:4400},(_,i)=>{
      const x=r(),v=r();
      let y=r();
      if(i>1800) y=.75-.61*x-.095*Math.sin(7*x)+(r()+r()+r()-1.5)*.25;
      return {x,y,d:.18+r()**5*.86,alpha:.08+.67*v**2,ink:i%5};
    });
  }
  draw(theme,w,h) {
    if(theme===this.last && w===this.width && h===this.height) return;
    this.last=theme;this.width=w;this.height=h;
    const scale=Math.min(2,devicePixelRatio,Math.sqrt(3800000/(w*h)));
    this.canvas.width=Math.round(w*scale);
    this.canvas.height=Math.round(h*scale);
    const c=this.canvas.getContext('2d');
    c.scale(scale,scale);
    c.drawImage(this.veils[theme],0,0,w,h);
    const density=Math.min(1, w*h/870000);
    const palette=this.palettes[theme];
    const step=density<.7?2:1;
    for(let i=0;i<this.stars.length;i+=step) {
      const p=this.stars[i];
      const x=p.x*w, y=p.y*h;
      if(p.y>.82 || p.y<0) continue;
      c.fillStyle=p.ink===0?palette[1]:p.ink===1?palette[4]:'#f6f5ff';
      c.globalAlpha=p.alpha*Math.min(1,(.82-p.y)*9)*.83;
      c.beginPath();
      c.arc(x,y,p.d,0,TAU);
      c.fill();
    }
  }
}
