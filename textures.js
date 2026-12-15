// Textures for optical effects. The tree itself is a cloud of 3D points.
export const TAU = Math.PI * 2;
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function paint(w, h, draw) {
  const texture = document.createElement('canvas');
  texture.width = w;
  texture.height = h;
  draw(texture.getContext('2d'));
  return texture;
}

function ramp(g, stops) {
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

export function glow(color, edge, hot = false) {
  return paint(96, 96, c => {
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    c.fillStyle = ramp(g, hot
      ? [[0, '#fffffe'], [.055, '#ffffff'], [.13, color], [.27, edge + '85'], [.55, edge + '32'], [1, edge + '00']]
      : [[0, color], [.3, color + '9a'], [.66, edge + '36'], [1, edge + '00']]);
    c.fillRect(0, 0, 96, 96);
  });
}

export function glint(color) {
  return paint(128, 128, c => {
    c.translate(64, 64);
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      c.rotate(TAU / 8);
      const r = i % 2 === 0 ? 31 : 64;
      c.fillStyle = ramp(c.createLinearGradient(0, 0, r, 0),
        [[0, '#ffffff'], [.18, color + 'eb'], [.55, color + '6f'], [1, color + '00']]);
      c.beginPath();
      c.moveTo(-1, -6);
      c.quadraticCurveTo(7, -1.7, r, 0);
      c.quadraticCurveTo(7, 1.7, -1, 6);
      c.fill();
    }
  });
}

// Diffracted light, long on the main axes with shorter diagonal rays.
export function flare(color) {
  return paint(256,256,c=>{
    c.translate(128,128);
    c.globalCompositeOperation='lighter';
    for(let i=0;i<8;i++) {
      c.rotate(TAU/8);
      const len=i%2 ? 128 : 46;
      c.fillStyle=ramp(c.createLinearGradient(0,0,len,0),
        [[0,'#ffffff'],[.12,'#fffbff'],[.35,color+'ad'],[1,color+'00']]);
      c.beginPath();
      c.moveTo(-2,-9);
      c.bezierCurveTo(1,-1.3,10,-1.4,len,0);
      c.bezierCurveTo(10,1.4,1,1.3,-2,9);
      c.fill();
    }
  });
}

// A transparent, faceted outline catches the moving particles at the crown.
export function crown(color) {
  return paint(320,320,c=>{
    const r = random(25);
    c.translate(160,160);
    c.globalCompositeOperation='lighter';
    const vertices=Array.from({length:10},(_,i)=>{
      const a=TAU*i/10, radius=i%2 ? 64 : 146;
      return [Math.sin(a)*radius,-Math.cos(a)*radius];
    });
    c.lineJoin='round';
    for(let i=0;i<10;i++) {
      const a=vertices[i], b=vertices[(i+1)%10];
      c.beginPath();
      c.moveTo(0,0);c.lineTo(...a);c.lineTo(...b);c.closePath();
      c.fillStyle=i%2 ? color+'53' : '#ffffff12';
      c.fill();
      c.strokeStyle=color+'7a';c.lineWidth=1.1;c.stroke();
      for(let j=0;j<95;j++){
        const t=r(), f=1-.42*r()**4;
        c.fillStyle=r()<.37?'#ffffff':color;
        c.globalAlpha=.24+r()*.75;
        c.beginPath();
        c.arc(f*(a[0]*(1-t)+b[0]*t)+(r()-.5)*8,
              f*(a[1]*(1-t)+b[1]*t)+(r()-.5)*8, .6+2*r(),0,TAU);
        c.fill();
      }
      c.globalAlpha=1;
    }
    c.beginPath();
    vertices.forEach(p=>c.lineTo(...p));
    c.closePath();
    c.shadowColor=color;c.shadowBlur=15;
    c.strokeStyle='#fff8ff';c.lineWidth=2.7;c.stroke();
  });
}
