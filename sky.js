// Align the shore and the tree axis throughout the camera move.
export class Sky {
  constructor(image){this.image=image}
  resize(w,h,dpr,inset){
    this.w=w;this.h=h;this.dpr=dpr;
    this.portrait=w/h<=1.05;
    const floor=this.portrait?.545*h:645*h/792;
    const k=this.portrait?Math.min(w/482,(floor-inset-62)/543):Math.min(h/792,w/924);
    this.unit=Math.max(.08,k);
    this.floor=floor;
    this.target=this.portrait?w/2:.70833*w;
    this.sx=Math.max(floor/645,this.target/1020,w/1640);
    this.sy=floor/645;
    const img=this.image.style;
    img.width=(1840*this.sx)+'px';
    img.height=(792*this.sy)+'px';
    this.previous=null;
  }
  position(tree,time){
    const u=Math.max(0,Math.min(1,(time-2.88)/3.03));
    if(u===this.previous)return;
    this.previous=u;
    const v=1-u*u*u*(u*(6*u-15)+10);
    const zoom=1+(this.portrait?.11:.065)*v;
    const x=this.target+v*(this.w/2-this.target);
    const floor=this.floor+(this.portrait?.132:.0204)*this.h*v;
    const k=this.unit*zoom;
    tree.cx=x*this.dpr;
    tree.cy=(floor-645*k)*this.dpr;
    tree.scale=k*this.dpr;
    const sx=this.sx*zoom,sy=Math.max(this.sy*zoom,floor/645);
    this.image.style.transform='translate3d('+(x-1020*sx)+'px,'+(floor-645*sy)+'px,0) scale('+zoom+','+(sy/this.sy)+')';
  }
}
