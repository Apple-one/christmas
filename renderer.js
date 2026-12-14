// All sprites live on one sheet. Send the depth-sorted quads to WebGL in
// a few batches, flushing only at changes between normal and additive light.
// The 2D path uses the same projected coordinates on browsers without WebGL.
const SIZE = 2048;
const MAX = 6144;

function makeSheet(textures) {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = SIZE;
  const c = sheet.getContext('2d');
  const coords = new Map();
  let left=8, top=8, row=0;
  const sorted = [...new Set(textures)].sort((a,b) => b.height-a.height);
  for (const img of sorted) {
    const width = Math.min(img.width, 1440), height = Math.round(img.height * width/img.width);
    if (left + width + 8 > SIZE) {
      top += row + 16;
      left = 8;
      row = 0;
    }
    if (top + height + 8 > SIZE) throw new Error('Texture sheet too small');
    c.drawImage(img,left,top,width,height);
    coords.set(img, [left/SIZE,top/SIZE,(left+width)/SIZE,(top+height)/SIZE]);
    left += width+16;
    row = Math.max(height,row);
  }
  return {sheet, coords};
}

function shader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s,src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

export function renderer(canvas, textures) {
  const gl = canvas.getContext('webgl', {alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true});
  if (!gl) return canvasRenderer(canvas);
  const {sheet, coords} = makeSheet(textures);
  const vertices = new Float32Array(MAX*4*5);
  const indices = new Uint16Array(MAX*6);
  for (let i=0; i<MAX; i++) {
    const k=i*4;
    indices.set([k,k+1,k+2,k,k+2,k+3],i*6);
  }
  let viewport, count=0, light=false;
  function init() {
    const program = gl.createProgram();
    const vs=shader(gl,gl.VERTEX_SHADER,`
      attribute vec2 position;
      attribute vec2 uv;
      attribute float alpha;
      uniform vec4 transform;
      varying vec2 vUV;
      varying float opacity;
      void main(){
        vUV=uv;
        opacity=alpha;
        gl_Position=vec4(position*transform.xy+transform.zw,0.,1.);
      }`);
    const fs=shader(gl,gl.FRAGMENT_SHADER,`
      precision mediump float;
      varying vec2 vUV;
      varying float opacity;
      uniform sampler2D sprites;
      void main(){gl_FragColor=texture2D(sprites,vUV)*opacity;}`);
    gl.attachShader(program,vs);
    gl.attachShader(program,fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    viewport=gl.getUniformLocation(program,'transform');
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    for (const [attr,size,offset] of [['position',2,0],['uv',2,8],['alpha',1,16]]) {
      const id=gl.getAttribLocation(program,attr);
      gl.enableVertexAttribArray(id);
      gl.vertexAttribPointer(id,size,gl.FLOAT,false,20,offset);
    }
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  }
  init();
  canvas.addEventListener('webglcontextlost', e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored', init);
  function flush() {
    if (!count) return;
    gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices.subarray(0,count*20));
    gl.drawElements(gl.TRIANGLES,count*6,gl.UNSIGNED_SHORT,0);
    count=0;
  }
  function quad(img,x,y,w,h,alpha=1,cos=1,sin=0) {
    if (count===MAX) flush();
    const t = coords.get(img);
    const ax=cos*w*.5, ay=sin*w*.5, bx=-sin*h*.5, by=cos*h*.5;
    let j=count++ * 20;
    vertices[j++]=x-ax-bx; vertices[j++]=y-ay-by; vertices[j++]=t[0]; vertices[j++]=t[1]; vertices[j++]=alpha;
    vertices[j++]=x+ax-bx; vertices[j++]=y+ay-by; vertices[j++]=t[2]; vertices[j++]=t[1]; vertices[j++]=alpha;
    vertices[j++]=x+ax+bx; vertices[j++]=y+ay+by; vertices[j++]=t[2]; vertices[j++]=t[3]; vertices[j++]=alpha;
    vertices[j++]=x-ax+bx; vertices[j++]=y-ay+by; vertices[j++]=t[0]; vertices[j++]=t[3]; vertices[j++]=alpha;
  }
  return {
    quad, flush,
    begin(x,y,s) {
      const w=canvas.width, h=canvas.height;
      gl.viewport(0,0,w,h);
      gl.clear(gl.COLOR_BUFFER_BIT);
      this.origin(x,y,s);
    },
    origin(x,y,s) {
      flush();
      const w=canvas.width, h=canvas.height;
      gl.uniform4f(viewport,2*s/w,-2*s/h,2*x/w-1,1-2*y/h);
    },
    additive(on) {
      if (on===light) return;
      flush();
      gl.blendFunc(gl.ONE,on ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
      light=on;
    }
  };
}

function canvasRenderer(canvas) {
  const ctx=canvas.getContext('2d');
  let cx,cy,k;
  return {
    begin(x,y,s) {
      ctx.resetTransform();
      ctx.clearRect(0,0,canvas.width,canvas.height);
      this.origin(x,y,s);
    },
    origin(x,y,s) {
      cx=x; cy=y; k=s;
    },
    quad(img,x,y,w,h,alpha=1,cos=1,sin=0) {
      ctx.globalAlpha=alpha;
      ctx.setTransform(k*cos,k*sin,-k*sin,k*cos,cx+x*k,cy+y*k);
      ctx.drawImage(img,-w/2,-h/2,w,h);
    },
    additive(on) { ctx.globalCompositeOperation=on ? 'lighter' : 'source-over'; },
    flush() {}
  };
}
