// Small reusable sprites for the projected 3D scene. All lengths here are in texture pixels.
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
      ? [[0, '#fffffe'], [.055, '#fffede'], [.13, color], [.27, edge + '85'], [.55, edge + '32'], [1, edge + '00']]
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

// Each spruce bough is a whorl of tapered, overlapping shoots. Draw the
// needles once at full resolution so fine branches stay cheap to rotate.
export function bough(variant) {
  const rnd = random(2318 + variant * 131);
  const frost = variant % 4;
  const dark = ['#031716', '#06262a', '#08292b', '#062128', '#071c20'];
  const mid = ['#085049', '#146154', '#0c493f', '#20604f', '#194e40', '#095453'];
  const bright = ['#287569', '#38a16a', '#4b9276', '#68a184', '#468375'];
  return paint(384, 196, c => {
    c.lineCap = 'round';
    const line = (x, y, x2, y2, width, ink) => {
      c.lineWidth = width;
      c.strokeStyle = ink;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x2, y2);
      c.stroke();
    };
    const pick = arr => arr[Math.floor(rnd() * arr.length)];
    function shoot(x, y, angle, len, light) {
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const tipX = x + dx * len, tipY = y + dy * len;
      line(x, y, tipX, tipY, 4, '#0b2e25');
      line(x, y, tipX, tipY, 1.5, '#584627');
      const count = Math.floor(len * 1.27);
      for (let i = 0; i < count; i++) {
        const p = 1 - i / count;
        const f = angle + (i % 2 ? 1 : -1) * (.25 + rnd() * .95) * (1 - .5 * p);
        const a = x + dx * p * len, b = y + dy * p * len;
        const n = (10 + rnd() * 19) * Math.min(1, len / 56) * (1.09 - p * p * .53);
        const endX = a + Math.cos(f) * n, endY = b + Math.sin(f) * n;
        const level = rnd() * .68 + p * .24 + light;
        line(a, b, endX, endY, 2.4, pick(dark));
        if (level > .32) line(a, b, endX, endY, 1.5, level > .84 ? pick(bright) : pick(mid));
        if (level > 1.04 && frost > 0) {
          line(endX, endY, endX - Math.cos(f) * n * .55, endY - Math.sin(f) * n * .55,
            1.8, frost >= 2 ? '#b8dedf' : '#7baea7');
        }
      }
      if (frost >= 2 && light > .14 && rnd() < (frost === 3 ? .83 : .22)) {
        for (let i = 0; i < 28; i++) {
          const t = rnd() * .65 + .31;
          const sx = x + dx * len * t, sy = y + dy * len * t - 6 + rnd() * 7;
          line(sx, sy, sx + rnd() * 10, sy, 3 + rnd() * 7, pick(['#d6edff', '#86afc7', '#b3d6f2']));
        }
      }
    }
    const curve = (rnd() - .5) * 44;
    for (let i = 0; i < 32; i++) {
      const t = i / 32, x = 4 + 310 * t, y = 98 + curve * Math.sin(t * Math.PI);
      const side = i % 2 ? 1 : -1;
      const ang = side * (.37 + rnd() * .44) * (1 - t * .45);
      shoot(x, y, ang, (82 + rnd() * 38) * (1.1 - t * .57), -.08);
      if (i % 3 === 0) shoot(x, y, ang * .34, 58 + rnd() * 31, -.17);
    }
    for (let i = 0; i < 24; i++) {
      const t = i / 24, x = 35 + 300 * t, y = 98 + curve * Math.sin(t * Math.PI);
      const a = (i % 2 ? -1 : 1) * (.16 + rnd() * .59) * (1 - t * .38);
      shoot(x, y, a, (65 + rnd() * 34) * (1.1 - t * .74), .035 + rnd() * .23);
    }
    shoot(288, 98, -.02, 81, .19);
  });
}

const lacquer = {
  red:   ['#ffaf74', '#ff5131', '#e00415', '#86011c', '#3a0010', '#ff3131'],
  gold:  ['#ffffca', '#ffdf79', '#eb941e', '#b34e08', '#62220b', '#ffd15c'],
  pearl: ['#ffffff', '#fff9ed', '#e5dcd1', '#9a8391', '#583c40', '#fff7c8'],
  blue:  ['#d2ffff', '#58eafa', '#1884e4', '#182bb2', '#0b124b', '#69f6ff'],
  pink:  ['#fff0dc', '#ffadd8', '#fa5c9c', '#bd2274', '#54053c', '#ffa1e8'],
  lilac: ['#f8edff', '#efc5ff', '#a96bff', '#742692', '#430258', '#e09bff'],
  jade:  ['#e1ffee', '#3affa2', '#00b786', '#006354', '#013837', '#39fff3']
};

export function ball(name) {
  const colors = lacquer[name];
  const rng = random(73);
  return paint(160, 184, c => {
    c.translate(80, 104);
    c.lineWidth = 3;
    c.strokeStyle = '#ffa833';
    c.beginPath();
    c.arc(0, -93, 8, 0, TAU);
    c.stroke();
    c.fillStyle = ramp(c.createLinearGradient(-18, 0, 18, 0),
      [[0, '#a8561c'], [.26, '#fff7b2'], [.43, '#dda33f'], [.7, '#995119'], [1, '#f9c35a']]);
    c.fillRect(-17, -90, 34, 17);
    c.beginPath();
    c.arc(0, 0, 79, 0, TAU);
    c.clip();
    const g = c.createRadialGradient(-25, -40, 0, -1, 2, 82);
    c.fillStyle = ramp(g, [[0, colors[0]], [.15, colors[1]], [.47, colors[2]],
      [.76, colors[3]], [.9, colors[4]], [1, colors[5]]]);
    c.fillRect(-80, -80, 160, 160);
    c.globalCompositeOperation = 'screen';
    const oval = (x, y, w, h, a, color) => {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, w, h, a, 0, TAU);
      c.fill();
    };
    oval(-29, -43, 21, 10, -.47, '#ffeedfc4');
    oval(-36, -41, 8, 7, 0, '#ffffff');
    oval(40, -40, 24, 5, .87, '#8ddcffe3');
    oval(-67, 3, 3.5, 18, .04, '#ffc66fd5');
    oval(9, 61, 29, 6, -.21, colors[1] + '60');
    const satin = name === 'gold' || name === 'pearl' || name === 'lilac';
    if (satin) {
      for (let i = 0; i < 1800; i++) {
        oval(rng() * 160 - 80, rng() * 160 - 80, rng() * 1.9, rng() * 1.5, 0, '#ffe3b473');
      }
    }
    for (let i = 0; i < 12; i++) {
      const x = rng() * 118 - 59, y = 6 + Math.cos(x / 21) * 10 + rng() * 20;
      oval(x, y, 3, 2.8, .3, '#ffda92d0');
    }
    const a = c.createRadialGradient(40, 32, 0, 40, 32, 32);
    c.fillStyle = ramp(a, [[0, '#fffce5'], [.12, '#ffcf5e'], [1, '#ff7d0000']]);
    c.fillRect(8, 0, 64, 64);
  });
}

export function star() {
  return paint(240, 240, c => {
    c.translate(120, 120);
    const pts = Array.from({length: 10}, (_, i) => {
      const r = i % 2 ? 51 : 118;
      const a = i * TAU / 10;
      return [Math.sin(a) * r, -Math.cos(a) * r];
    });
    const gold = ['#fff0a7', '#e58510', '#fffac8', '#ffb622', '#fff5ab',
      '#ffb734', '#ffe890', '#f99213', '#fff2af', '#fffde2'];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % 10];
      c.fillStyle = ramp(c.createLinearGradient(0, 0, ...(i % 2 ? q : p)),
        [[0, '#fff8c6'], [.52, gold[i]], [.86, gold[i]], [1, '#ffffff']]);
      c.strokeStyle = '#fff2a4';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(...p);
      c.lineTo(...q);
      c.closePath();
      c.fill();
      c.stroke();
    }
  });
}
