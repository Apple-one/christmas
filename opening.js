import {random, TAU, glow, glint, paint} from './textures.js?v=4';

const {PI,sin,cos,abs,min,max,pow,exp,sqrt}=Math;
const X=0,Y=645;
const sat=x=>max(0,min(1,x));
const ramp=(t,a,b)=>sat((t-a)/(b-a));
const smooth=(t,a=0,b=1)=>{const f=ramp(t,a,b);return f*f*(3-2*f)};
const mix=(a,b,u)=>a+(b-a)*u;
const pulse=(t,a,w)=>exp(-(((t-a)/w)**2));
const create=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const r=random(228104);
const rn=(s=1)=>(r()+r()+r()-1.5)*s;
const pick=items=>items[Math.floor(items.length*r())];
const ice=glow('#c5edff','#6eb6ff',true),mint=glow('#80fff3','#49c1fa',true);
const gold=glow('#ffe1b7','#ffb357',true),pale=glow('#eefaff','#b8e2ff',true);
const shine=glow('#ffecbc','#ffad59'),frost=glow('#ecfaff','#9fd3ff'),ivory=glow('#fffef1','#fcf8ee');
const rays=glint('#ffe6c1'),haze=glow('#ffc983','#ff9746');
const stroke=paint(16,32,c=>{
  const f=c.createLinearGradient(0,0,0,32);
  for(const [at,col] of [[0,'#ff731200'],[.42,'#ffce89'],[.5,'#fff2c9'],[.58,'#ffce89'],[1,'#ff731200']])f.addColorStop(at,col);
  c.fillStyle=f;c.fillRect(0,0,16,32);
});

// The first strong piano note hits the water. The same light then leads the
// ascending streams, winding behind and in front of the growing branches.
export class Opening {
  textures=[ice,mint,gold,pale,shine,frost,ivory,rays,haze,stroke];
  constructor(pts){
    let quad, incomingWidth=1;
    function spark(x,y,s,tex,a=1,w=s){
      if(a>.008)quad(tex,x,y,2*w,2*s,a);
    }
    function dot(x,y,s,tex,a){
      if(a>.018)quad(tex,x,y,3.7*s,3.7*s,a);
    }
    function line(x,y,x2,y2,w,tex,a){
      if(a<.014)return;
      const dx=x2-x,dy=y2-y,len=sqrt(dx*dx+dy*dy);
      if(len>.01)quad(tex,(x+x2)/2,(y+y2)/2,len+.42,2.1*w,a*Math.min(1,len*1.25),dx/len,dy/len);
    }
    function star(x,y,s,tex,a){quad(rays,x,y,s*3.5,s*3.8,a)}
    const wave=pts.filter((p,i)=>p.kind==='pine'&&i%4===0).map((p,i)=>{
     const idx=i%3
     const ph=TAU*idx/3+rn(.097)
     const cold=pick([ice,ice,ice,pale,pale,mint,gold,ice])
     let birth=.996+.46*r()+1.68*pow(r(),1.12)*p.alt+.052*rn()
     const base=(.13+.87*smooth(birth,.956,1.62))*(48+219*r()),size=.23+r()**3*.94
     return {p,birth,ph,f:r(),base,angle:TAU*r(),size,cold,idx,n:r(),sway:rn(1),swoop:r(),wob:rn(.7)}
    })
    const seeds=create(1574,i=>({a:r()*TAU,d:92+r()*281,ph:r()*TAU,sz:r(),life:.91+r()*1.2,birth:.963+.43*r(),col:i%8?ice:gold}))
    function lakeParticles(t){
     if(t<.96||t>4.59)return
     let bloom=pulse(t,1.135,.135)
     for(const p of seeds){
        let v=ramp(t,p.birth,p.birth+p.life)
        if(v<=0||v>=1)continue
        let a=p.a+1.56*v,d=p.d*(1-.92*smooth(v))*smooth(t,.96,1.52)
        let x=X+d*sin(a),y=Y+.095*d*cos(a)-sin(v*PI)*(4+p.sz*18)
        let s=.31+.91*p.sz,alpha=sin(v*PI)*(.42+.24*p.sz)
        spark(x,y,4.3*s,p.col,alpha)
        line(x,y+(Y-y)*1.9,x+6*s,y+(Y-y)*1.9,s,frost,.31*alpha)
     }
     spark(X,Y,19+bloom*46,pale,.41*bloom,39+bloom*75)
     for(const u of wave){
       const p=u.p
       if(t<u.birth||t>p.riseTime+.37) continue
       let v=ramp(t,u.birth,p.riseTime+.05),h=p.alt
       // The initial ellipse tightens into three lifted streams. Each stream uncoils into its own snow-laden branch.
       let wind=sin(PI*v),close=smooth(v,.54,1)
       let arc=wind*(24+35*u.swoop+12*u.sway+52*(1-h))
       let height=(Y-p.y-.171*p.z)*smooth(v)-u.sway*9*wind+arc
       let un=sat(height/540)
       let angle=u.ph+7.62*un+1.46*t+.28+u.wob*(.31+.19*wind)+.09*sin(u.n*14+t)
       let d=mix(u.base,(194-151*un)*(1+.18*u.sway)+19*sin(6*un+u.idx),smooth(v,0,.42))*(1+.15*u.wob)
       let xc=X+sin(angle)*d+wind*14*u.sway
       let x=mix(xc,p.x,close)
       let a=angle
       let y=Y-height+(cos(a)*d*(.093+.072*wind)+7*u.sway)*(1-close)
       const aa=smooth(v,0,.105)*(1-smooth(t,p.riseTime-.08,p.riseTime+.31))
       let s=u.size*(.98+.32*cos(a)+.19*wind)
       const lum=aa*(.32+.23*u.n+.129*cos(9*t+u.angle))
       if(u.n>.89&&wind>.2){
        let dx=(1-close)*4*cos(a)+.012*(p.x-x),dy=(p.y-Y)*.0085-(1-v)*1.8
        line(x,y,x-dx*wind*2,y-dy*wind*2,.71,u.cold===gold?shine:frost,lum*.53)
       }
       if(s>.67||u.f>.83)spark(x,y,s*4.45,u.cold,lum)
       else dot(x,y,s,u.cold===gold?shine:frost,lum*.91)
       if(u.f>.995&&s>.76)star(x,y,s*4.9,ivory,aa*.84)
       if(v<.28&&u.n>.7)spark(x,Y+(Y-y)*.53,1.1,ice,.31*aa,6*s)
     }
    }
    const hit=.92,apex=4.10
    function track(t){
      if(t<=hit){
        const u=ramp(t,.01,hit),v=1-u
        return [-incomingWidth*(645*v**3+3*397*v*v*u+3*295*v*u*u),
          50*v**3+3*96*v*v*u+3*341*v*u*u+Y*u**3,1]
      }
      const v=ramp(t,hit,apex),h=v*(.82+.18*v)
      const angle=TAU*(2.32*v+1.64*v*v)
      const radius=241*(1-h)**.90
      return [X+radius*sin(angle),634-h*532+radius*cos(angle)*.0457,cos(angle)]
    }
    const mistTrail=create(7310,i=>{
     const birth=hit+(apex-hit)*i/7309
     const [x,y,z]=track(birth),p=r()**2.9
     return {birth,x,y,z,dx:rn(8+p*33),dy:rn(10+p*29),sz:.12+.99*r()**3,l:1+r()*.81,ph:r()*TAU,d:r(),col:i%9?gold:ice}
    })
    const dustTail=create(2130,i=>{
     const birth=.035+i*.885/2129,[x,y]=track(birth)
     return {birth,x,y,dx:rn(26),dy:rn(32),ph:TAU*r(),s:.21+1.06*r()**2.8,life:.19+r()*.43}
    })
    const sheen=create(950,i=>{
      const t=hit+(apex-hit)*i/949
      const [x,y,z]=track(t)
      return {x,y,z,t,w:sin(t*9.75)}
    })
    function comet(t,front){
     if(t>5.68)return
     let last=null
     for(let u of sheen){
       if(u.t>t)break
       if(last&&(u.z>=0)===front){
         let age=t-u.t
         let a=(1-smooth(age,.44,2.71))*(1-smooth(t,4.12,5.36))*(.63+.35*u.z)
         if(a>.024){
           line(last.x,last.y,u.x,u.y,11.4,stroke,a*.152)
           line(last.x,last.y,u.x,u.y,2.38,stroke,a*.57)
           line(last.x,last.y,u.x,u.y,1.26,stroke,a*.74)
           line(last.x,last.y+4.42*last.w,u.x,u.y+4.42*u.w,.76,stroke,a*.61)
           line(last.x,last.y-4.36*last.w,u.x,u.y-4.36*u.w,.61,stroke,a*.43)
         }
       }
       last=u
     }
     for(let u of mistTrail){
       if(t<u.birth)break
       if((u.z>=0)!==front)continue
       const v=(t-u.birth)/u.l
       if(v>1)continue
       let x=u.x+u.dx*(.39+v*1.3),y=u.y+u.dy*(.36+.92*v)+v*v*34
       let a=(1-v)**1.38*(.69+.31*u.z)*(.68+.3*sin(t*9+u.ph))
       if(u.d>.986)star(x,y,u.sz*5.3,shine,a)
       else if(u.sz>.73)spark(x,y,u.sz*5.2,u.col,a)
       else dot(x,y,u.sz,shine,a)
     }
     if(front && t<1.55)for(let u of dustTail){
       if(t<u.birth)break
       let v=(t-u.birth)/u.life
       if(v>=1)continue
       let x=u.x*incomingWidth+v*u.dx+sin(u.ph+4*v)*1.8,y=u.y+v*u.dy+19*v*v
       let a=(1-v)**1.6*(.69+.31*cos(t*12+u.ph))
       if(y>Y+3)continue
       if(u.s>.81)spark(x,y,u.s*5.3,gold,a*.8)
       else dot(x,y,u.s,shine,a)
     }
     let [x,y,z]=track(t)
     const w=smooth(t,.035,.19)*(1-smooth(t,4.04,4.18))*(1-.29*pulse(t,.95,.084))
     if(w>.0001){
       for(let i=1,px=x,py=y;i<166;i++){
          let past=min(apex,t)-i*.00225
          if(past<.015)break
          let [xx,yy,zz]=track(past),d=1-i/166
          if((zz>=0)===front){
            const alpha=w*d*d*(.58+.19*zz)*(.85+.15*cos(2*t))
            line(px,py,xx,yy,2.81*d+.31,stroke,alpha)
            line(px,py,xx,yy,12*d,stroke,.24*alpha)
            line(px,py,xx,yy,32*d,stroke,.073*alpha)
            for(let sign of [-1,1]){
              let shift=sin((i-1)*.022)*sign*6.5,shift1=sin(i*.022)*sign*6.5,hor=sin(t*4+.02*i)
              line(px+shift*hor,py+shift,xx+shift1*hor,yy+shift1,.83,stroke,.87*alpha)
            }
          }
          px=xx;py=yy
       }
       if((z>=0)===front){
         const a=w*(.78+.22*z)
         let v=.46*pulse(t,.5,.09)+.59*pulse(t,.75,.083)+.72*pulse(t,.92,.13)+.57*pulse(t,3.21,.097)
         quad(haze,x,y,188,176,(.29+.13*v)*a)
         spark(x,y,36+9*v,gold,a)
         spark(x,y,13,pale,a)
         quad(haze,x,y,76,76,a*.55);star(x,y,(12+v*5)*a,shine,a);
         quad(haze,x,y,2*(108+39*v),2.52,.86*a)
         if(y>332 && y<=Y+.15){
           let refl=smooth(y,332,607)*a
           let yr=Y+min(122,(Y-y)*.63)
           quad(haze,x,yr,132,56,.52*refl)
           for(let i=0;i<37;i++){
             let o=yr+29*sin(i*44.51+t*2)
             if(o>Y)spark(x+sin(i*7.31+t*4.7)*24,o,1.23,gold,.46*refl,4+19*(.5+.5*sin(i*2.1+t*1.6)))
           }
         }
       }
     }
    }
    const drops=create(1320,i=>{
     const a=r()*TAU,h=.41+r()**1.45*1.04,dx=80+237*r()**.76
     const speedX=cos(a)*dx+13,depth=sin(a)*dx
     const born=hit+.076*r()+.044*(1-h*.62)
     const s=.22+1.12*(r()**2.2)
     return {born,h,speedX,depth,s,ph:TAU*r(),col:i%8===0?pale:i%4===0?gold:ice}
    })
    function splash(t){
     if(t<hit||t>2.64)return
     const m=t-hit
     let a=pulse(m,.057,.083)
     quad(haze,X,Y,920,6.6,.68*a)
     quad(haze,X,Y,418,188,.36*a)
     spark(X,Y,30,gold,.64*a,99)
     for(let p of drops){
       let u=t-p.born
       if(u<=0||u>p.h)continue
       let q=u/p.h,r=1.17*u-.37*u*u,x=X+p.speedX*r
       let base=Y+.125*p.depth*r
       let y=base-240*u*(p.h-u)
       let alpha=smooth(q,0,.18)*(1-smooth(q,.55,1))*(.68+.31*sin(p.ph+t*10))
       let rad=p.s*(.73+.27*cos(p.ph+t*7))
       if(p.s>.89){
          line(x,y,x-p.speedX*.013*(1.17-.74*u),y+.013*240*(p.h-2*u),.81,ivory,alpha*.41)
          spark(x,y,5.1*rad,p.col,alpha)
       }else dot(x,y,rad,p.col===gold?shine:frost,.85*alpha)
       if(p.s>.94) spark(x,base+.46*(base-y),1,p.col,alpha*.27,7)
     }
    }
    function bottomGlints(t){
      if(t<.922||t>3.52)return
      let m=t-hit
      for(let i=0;i<3;i++){
        let k=m-i*.081
        if(k<=0)continue
        let f=1-exp(-2.64*k)
        let b=smooth(k,.0,.068)*(1-smooth(k,.13,1.68))
        let radius=f*(350-i*12)
        for(let j=0;j<430;j++){
          let a=j*TAU/430,d=radius+sin(a*65+2*t)*3.14
          let x=X+sin(a)*d,y=Y+cos(a)*d*.138
          spark(x,y,.68+1.38*(1+sin(a*73.1+t*1.54)),i==0?gold:ice,b*(.58+.37*sin(a*16.73+t*3)),1.01+5.35*abs(cos(a)))
        }
      }
    }
    this.behind=(layer,t,halfWidth)=>{
      incomingWidth=min(1,halfWidth/645);
      quad=layer.quad;
      bottomGlints(t);
      splash(t);
      comet(t,false);
    };
    this.above=(layer,t)=>{
      quad=layer.quad;
      lakeParticles(t);
      comet(t,true);
      const elapsed=t-apex;
      if(elapsed<=0||elapsed>1.25)return;
      for(let i=0;i<94;i++){
        const v=sin(i*211.323897)*.5+.5,b=i*2.39996;
        const radius=(37+95*v)*(1-exp(-3.4*elapsed));
        const x=radius*sin(b),y=102+.82*radius*cos(b)+47*elapsed*elapsed;
        spark(x,y,1.7+3.8*v,i%3?gold:pale,(1-smooth(elapsed,.18,.71+.5*v))*.89*smooth(elapsed,.036,.156));
      }
    };
  }
}
