function createAirPoints(width) {
  return Array.from({length:width<760?5800:16500},()=>({u:Math.random()*Math.PI*2,v:(Math.random()-.5),z:Math.random(),x:0,y:0,initialized:false}));
}

function drawAirField(ctx, width, height, points, pointer, t, dt) {
  const mobile=width<760,cx=width*(mobile?.60:.66),cy=height*(mobile?.59:.50),rx=width*(mobile?.53:.37),ry=height*(mobile?.15:.31);
  // A folded annular ribbon: dense layers form a continuous, breathing surface.
  for(let layer=0;layer<4;layer++) {
    ctx.fillStyle=["rgba(47,125,143,.30)","rgba(69,159,170,.35)","rgba(119,182,189,.44)","rgba(50,114,141,.25)"][layer];
    for(let k=layer;k<points.length;k+=4){
      const p=points[k],u=p.u+t*.000075,v=p.v;
      const fold=Math.sin(u*2+t*.00021),radius=1+v*.30;
      const tx=cx+Math.cos(u)*rx*radius+Math.sin(u*3+t*.00012)*width*.035;
      const ty=cy+Math.sin(u)*ry*radius+v*height*.12*fold+Math.cos(u*2+t*.00018)*height*.045;
      if(!p.initialized){p.x=tx;p.y=ty;p.initialized=true;}
      const dx=p.x-pointer.x,dy=p.y-pointer.y,dist=Math.hypot(dx,dy),force=Math.max(0,1-dist/155);
      p.x+=(tx-p.x)*.055*dt+(-dy/Math.max(1,dist)*4+pointer.dx*.35)*force*dt;
      p.y+=(ty-p.y)*.055*dt+(dx/Math.max(1,dist)*4+pointer.dy*.35)*force*dt;
      const size=.55+p.z*.9;ctx.fillRect(p.x,p.y,size,size);
    }
  }
}
