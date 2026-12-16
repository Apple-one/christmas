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
