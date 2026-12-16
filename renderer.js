// Emit fine dust as WebGL points and the larger optical effects as textured
// quads. They share one coordinate system and the same additive light pass.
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

  // WebGL and 2D cannot share one canvas context. Keep all pointer/focus
  // listeners on the original canvas and draw beneath it while GL recovers.
  const active={};
  let backup=null;
  function switchTo2D() {
    if(backup) return;
    backup=document.createElement('canvas');
    backup.setAttribute('aria-hidden','true');
    backup.className='backup';
    canvas.before(backup);
    const local=canvasRenderer(backup);
    Object.assign(active,local,{
      begin(x,y,s) {
        if(backup.width!==canvas.width) backup.width=canvas.width;
        if(backup.height!==canvas.height) backup.height=canvas.height;
        local.begin(x,y,s);
      }
    });
  }
  function restore() {
    if(gl.isContextLost()) return switchTo2D();
    try {
      const gpu=webglRenderer(canvas,gl,textures);
      Object.assign(active,gpu,{fallback:false});
      backup?.remove();
      backup=null;
    } catch {
      switchTo2D();
    }
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    switchTo2D();
  });
  canvas.addEventListener('webglcontextrestored',restore);
  restore();
  return active;
}

function webglRenderer(canvas, gl, textures) {
  const {sheet, coords} = makeSheet(textures);
  const vertices = new Float32Array(MAX*4*5);
  const indices = new Uint16Array(MAX*6);
  for (let i=0; i<MAX; i++) {
    const k=i*4;
    indices.set([k,k+1,k+2,k,k+2,k+3],i*6);
  }
  let solidPass, viewport, count=0, light=false, transform, scale;
  let sprites, spriteBuffer, particles, particleBuffer;
  function link(vertex,fragment,names) {
    const program=gl.createProgram();
    const vs=shader(gl,gl.VERTEX_SHADER,vertex);
    const fs=shader(gl,gl.FRAGMENT_SHADER,fragment);
    gl.attachShader(program,vs);
    gl.attachShader(program,fs);
    names.forEach((name,i)=>gl.bindAttribLocation(program,i,name));
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    return program;
  }
  function useSprites() {
    gl.useProgram(sprites);
    gl.bindBuffer(gl.ARRAY_BUFFER,spriteBuffer);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,20,0);
    gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,8);
    gl.vertexAttribPointer(2,1,gl.FLOAT,false,20,16);
  }
  function init() {
    particles=link(`
      attribute vec2 position;
      attribute float diameter;
      attribute vec3 tint;
      uniform vec4 transform;
      uniform float scale;
      varying vec3 radiance;
      varying float coverage;
      void main(){
        gl_Position=vec4(position*transform.xy+transform.zw,0.,1.);
        float d=diameter*scale;
        gl_PointSize=max(1.65,d);
        coverage=min(1.,d/1.65);
        radiance=tint*coverage;
      }`, `
      precision mediump float;
      varying vec3 radiance;
      varying float coverage;
      uniform bool solid;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=dot(p,p);
        float edge=1.-smoothstep(.02,1.,r);
        if(solid){
          float a=.89*(1.-smoothstep(.44,1.,r));
          gl_FragColor=vec4(radiance*a,a*coverage);
          return;
        }
        vec3 rgb=radiance*edge;
        gl_FragColor=vec4(rgb,max(max(rgb.r,rgb.g),rgb.b));
      }`, ['position','diameter','tint']);
    solidPass=gl.getUniformLocation(particles,'solid');
    transform=gl.getUniformLocation(particles,'transform');
    scale=gl.getUniformLocation(particles,'scale');
    particleBuffer=gl.createBuffer();
    sprites=link(`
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
      }`, `
      precision mediump float;
      varying vec2 vUV;
      varying float opacity;
      uniform sampler2D sprites;
      void main(){gl_FragColor=texture2D(sprites,vUV)*opacity;}`, ['position','uv','alpha']);
    viewport=gl.getUniformLocation(sprites,'transform');
    spriteBuffer=gl.createBuffer();
    useSprites();
    gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    for(let i=0;i<3;i++) gl.enableVertexAttribArray(i);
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
  const projection=new Float32Array(4);
  let unit=1;
  return {
    quad, flush,
    points(data,length,solid=false) {
      if (!length) return;
      flush();
      gl.useProgram(particles);
      gl.uniform4fv(transform,projection);
      gl.uniform1f(scale,unit);
      gl.uniform1i(solidPass,solid?1:0);
      gl.bindBuffer(gl.ARRAY_BUFFER,particleBuffer);
      gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,length),gl.STREAM_DRAW);
      gl.vertexAttribPointer(0,2,gl.FLOAT,false,24,0);
      gl.vertexAttribPointer(1,1,gl.FLOAT,false,24,8);
      gl.vertexAttribPointer(2,3,gl.FLOAT,false,24,12);
      gl.drawArrays(gl.POINTS,0,length/6);
      useSprites();
    },
    begin(x,y,s) {
      const w=canvas.width, h=canvas.height;
      gl.viewport(0,0,w,h);
      gl.clear(gl.COLOR_BUFFER_BIT);
      this.origin(x,y,s);
    },
    origin(x,y,s) {
      flush();
      const w=canvas.width, h=canvas.height;
      unit=s;
      projection.set([2*s/w,-2*s/h,2*x/w-1,1-2*y/h]);
      gl.uniform4fv(viewport,projection);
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
  const plane=document.createElement('canvas');
  const dust=plane.getContext('2d');
  let frame;
  return {
    fallback:true,
    points(data,length,solid=false) {
      // Accumulate thousands of soft point sprites in one pixel buffer, then
      // composite once instead of issuing one paint operation per particle.
      const scale=Math.min(1,Math.sqrt(1500000/(canvas.width*canvas.height)));
      const width=Math.round(canvas.width*scale), height=Math.round(canvas.height*scale);
      if(!frame || frame.width!==width || frame.height!==height) {
        plane.width=width;
        plane.height=height;
        frame=dust.createImageData(width,height);
      }
      const pixels=frame.data;
      pixels.fill(0);
      for(let i=0;i<length;i+=6) {
        const x=(cx+data[i]*k)*scale-.5, y=(cy+data[i+1]*k)*scale-.5;
        const size=data[i+2]*k*scale;
        const radius=Math.max(.88,size*.5), inv=1/(radius*radius);
        const strength=255*Math.min(1,size/1.65);
        const endX=Math.min(width-1,Math.floor(x+radius));
        const endY=Math.min(height-1,Math.floor(y+radius));
        for(let v=Math.max(0,Math.ceil(y-radius));v<=endY;v++) {
          const yy=(v-y)*(v-y);
          for(let u=Math.max(0,Math.ceil(x-radius));u<=endX;u++) {
            const f=1-((u-x)*(u-x)+yy)*inv;
            if(f<=0) continue;
            const value=strength*f*f*(3-2*f);
            const j=(v*width+u)*4;
            if (solid) {
              const a=Math.min(1,f*1.8)*strength/255;
              if(a<.12) continue;
              for(let q=0;q<3;q++) pixels[j+q]+=(255*data[i+3+q]-pixels[j+q])*a;
              pixels[j+3]=Math.max(pixels[j+3],a*234);
              continue;
            }
            pixels[j]+=value*data[i+3];
            pixels[j+1]+=value*data[i+4];
            pixels[j+2]+=value*data[i+5];
            pixels[j+3]=Math.max(pixels[j],pixels[j+1],pixels[j+2]);
          }
        }
      }
      if(!solid){
        // ImageData uses straight alpha, whereas the WebGL points are premultiplied.
        for(let j=0;j<pixels.length;j+=4){
          if(!pixels[j+3])continue;
          const f=255/pixels[j+3];
          pixels[j]*=f; pixels[j+1]*=f; pixels[j+2]*=f;
        }
      }
      dust.putImageData(frame,0,0);
      ctx.resetTransform();
      ctx.globalAlpha=1;
      ctx.drawImage(plane,0,0,canvas.width,canvas.height);
    },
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
