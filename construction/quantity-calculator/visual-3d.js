"use strict";
/* Mii mama interactive 3D schematic (Canvas2D software projection).
 * No remote libraries, textures, WebGL requirement, or data persistence.
 * Dimensions affect proportions but the drawing is NOT a construction detail or to scale. */
(function(root){
 const palette={
  concrete:["#a9c2ca","#8da8b3","#d3e2e5","#738e99","#b4cad0","#6f909b"],
  formwork:["#d6ad71","#b58b57","#ecd2a0","#986f41","#c29a62","#9d7646"],
  block:["#d99a72","#b87455","#f0c6a4","#b57658","#dfab83","#9d634a"],
  plaster:["#b5d6d1","#76afa3","#d6e9df","#68a296","#a6cdc3","#648f85"],
  glass:["#aad1e8","#7aafc8","#d9ecf5","#729ebc","#beddea","#639abd"],
  steel:["#cf8750","#a7673b","#efc18b","#925c32","#dba16c","#a47548"],
  cement:["#d1d9cc","#a3b7a6","#f1f4e9","#91a89b","#c7d8c2","#92a395"],
  sand:["#d9b877","#b8965b","#eed6a0","#aa8953","#c7ab72","#9f8755"],
  aggregate:["#8b9b9a","#687e7d","#b7c3bf","#5f7675","#9caeae","#698382"],
  water:["#82c9e4","#4d9dbd","#c8eafa","#408daf","#92d0ec","#4082aa"]
 };
 const legends={
  concrete:[["#91b1bf","បេតុង / Concrete"]],
  rebar:[["#b77b49","ដែកមេ / Main Bars"],["#e9bd72","កង/ដែកចែក / Ties & Distribution"]],
  formwork:[["#c99556","ផ្ទៃពុម្ព / Form Contact"]],
  brick:[["#d7906a","ឥដ្ឋ / Brick"],["#d0bda6","ថ្នេរបាយអ / Joint"]],
  mortar:[["#8fc3b8","ផ្ទៃបូក / Plastered Face"]],
  mix:[["#becfc2","ស៊ីម៉ង់"],["#ddbd7a","ខ្សាច់"],["#8b9e9b","ថ្ម"],["#81cbe8","ទឹក"]]
 };
 const name={
  slab:"ប្លង់សេ / Slab",beam:"ធ្នឹម / Beam",column:"សសរ / Column",
  footing:"ជើងតាង / Footing",wall:"ជញ្ជាំង / Wall",
  pile:"សសរគ្រឹះ / Pile",stair:"ជណ្ដើរ / Stair",
  manual:"ដែកតាម BBS / Manual Steel"
 };
 function num(v,fallback,min=.01,max=1e4){
  const n=Number(v);return Number.isFinite(n)?Math.min(max,Math.max(min,n)):fallback;
 }
 const mm=(v,fallback)=>num(v,fallback*1000)/1000;
 const ratio=(a,b,min=.36,max=3.9)=>Math.max(min,Math.min(max,a/Math.max(b,.001)));
 function scene(tab,type,values,wall){
  const d=values||{},s={tab,type,faces:[],segments:[],points:[],name:"",dimensions:"",legend:legends[tab]||[]};
  const n=(id,f)=>num(d[id],f),m=(id,f)=>mm(d[id],f);
  const point=(x,y,z)=>[x,y,z];
  const polygon=(vertices,color,alpha=1,stroke="#516b7375")=>{
   if(!vertices.every(v=>v.every(Number.isFinite)))return;
   s.faces.push({vertices,fill:color,alpha,stroke});
   s.points.push(...vertices);
  };
  function box(x,y,z,w,depth,height,paint,alpha=1){
   const p=(xx,yy,zz)=>point(xx,yy,zz),x2=x+w,y2=y+depth,z2=z+height;
   const faces=[
    [p(x,y,z),p(x2,y,z),p(x2,y2,z),p(x,y2,z)],
    [p(x,y,z2),p(x2,y,z2),p(x2,y2,z2),p(x,y2,z2)],
    [p(x,y,z),p(x2,y,z),p(x2,y,z2),p(x,y,z2)],
    [p(x2,y,z),p(x2,y2,z),p(x2,y2,z2),p(x2,y,z2)],
    [p(x2,y2,z),p(x,y2,z),p(x,y2,z2),p(x2,y2,z2)],
    [p(x,y2,z),p(x,y,z),p(x,y,z2),p(x,y2,z2)]
   ];
   faces.forEach((face,i)=>polygon(face,paint[i],alpha));
  }
  function tube(x,y,z,r,h,paint,alpha=1,segments=20){
   const bottom=[],top=[];
   for(let i=0;i<segments;i++){
    const a=i*2*Math.PI/segments;
    bottom.push(point(x+r*Math.cos(a),y+r*Math.sin(a),z));
    top.push(point(x+r*Math.cos(a),y+r*Math.sin(a),z+h));
   }
   polygon([...bottom].reverse(),paint[0],alpha);
   for(let i=0;i<segments;i++)polygon(
    [bottom[i],bottom[(i+1)%segments],top[(i+1)%segments],top[i]],
    paint[[2,1,4,3,5,1][Math.floor(i/segments*6)]],alpha
   );
   polygon(top,paint[2],alpha);
  }
  function cone(x,y,z,r,h,paint,sections=18){
   const apex=point(x,y,z+h),base=[];
   for(let i=0;i<sections;i++){
    const a=i*2*Math.PI/sections;
    base.push(point(x+r*Math.cos(a),y+r*Math.sin(a),z));
   }
   polygon(base.slice().reverse(),paint[0]);
   for(let i=0;i<sections;i++)polygon([base[i],base[(i+1)%sections],apex],paint[(i%4)+1]);
  }
  function line(a,b,color="#c38c54",width=2.7,alpha=1){
   if(!a.every(Number.isFinite)||!b.every(Number.isFinite))return;
   s.segments.push({a,b,color,width,alpha});s.points.push(a,b);
  }
  function polyline(points,color="#c38c54",width=2.7,alpha=1){
   for(let i=1;i<points.length;i++)line(points[i-1],points[i],color,width,alpha);
  }
  function rectangleWire(x,y,z,w,d,h,color="#b36c34",width=2.6){
   const b=[[x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z]];
   const t=b.map(p=>[p[0],p[1],p[2]+h]);
   for(let i=0;i<4;i++){
    line(b[i],b[(i+1)%4],color,width);line(t[i],t[(i+1)%4],color,width);line(b[i],t[i],color,width);
   }
  }
  function shapeDims(type){
   if(type==="column")return {w:ratio(m("width",.3),m("depth",.3),.78,1.8),d:1.05,h:2.8};
   if(type==="beam")return {w:3.6,d:.9,h:.8};
   if(type==="slab")return {w:3.8,d:2.45,h:.28};
   if(type==="footing")return {w:3,d:2.5,h:.52};
   if(type==="wall")return {w:3.8,d:.33,h:2.4};
   if(type==="pile")return {w:1.1,d:1.1,h:3.2};
   if(type==="stair")return {w:3.7,d:1.55,h:2.2};
   return {w:3.5,d:2.2,h:1.6};
  }
  const rawDim=(kind)=>{
   if(["slab","footing"].includes(kind))return n("length",kind==="slab"?6:2)+" × "+n("width",kind==="slab"?4:2)+" m";
   if(kind==="beam")return n("length",6)+" m · "+n("width",250)+" × "+n("depth",500)+" mm";
   if(kind==="column")return d.shape==="round"?"Ø "+n("diameter",400)+" mm · H "+n("height",3)+" m":n("width",300)+" × "+n("depth",300)+" mm · H "+n("height",3)+" m";
   if(kind==="wall")return n("length",6)+" × "+n("height",3)+" m";
   if(kind==="pile")return "Ø "+n("diameter",400)+" mm · "+n(d.depth!==undefined?"depth":"height",12)+" m";
   if(kind==="stair")return n("treads",12)+" steps";
   return "";
  };
  if(tab==="mix"){
   s.name="លាយបេតុង / Concrete Mix";
   s.dimensions="C"+String(d.grade||"30").replace(/^C/,"")+" · "+num(d.volume,1)+" m³ · រូបតំណាងសម្ភារៈ";
   box(-3.4,-.55,0,1.2,1.12,1.35,palette.cement);
   box(-3.3,-.47,1.14,1,.92,.12,palette.cement);
   cone(-.95,0,0,.82,1.28,palette.sand);
   cone(1.1,0,0,.9,1.08,palette.aggregate);
   tube(3.1,0,0,.55,1.4,palette.water,.93);
   tube(3.1,0,1.38,.59,.12,palette.water,.9);
   line([2.75,-.06,1.5],[3.4,-.06,1.5],"#d4f1fa",2);
   return s;
  }
  if(tab==="brick"||tab==="mortar"){
   const g=wall||{},L=num(g.length,10),H=num(g.height,3),open=num(g.openings,0,0);
   const height=2.35,depth=tab==="brick"?num((d.presets||{})[d.type]?.wallT,100)/230:.26;
   const w=3.7;const hole=open>0&&open<L*H*.86;
   s.name=tab==="brick"?"រៀបឥដ្ឋ / Bricklaying":"បូកជញ្ជាំង / Plastering";
   s.dimensions=L+" × "+H+" m · Openings "+open+" m²"+(tab==="brick"?" · ឥដ្ឋ "+String(d.type||"10"):" · "+String(d.faces||"2")+" faces");
   if(tab==="mortar"){
    if(hole){
     box(-w/2,0,0,w*.37,depth,height,palette.plaster);
     box(w*.13,0,0,w*.37,depth,height,palette.plaster);
     box(-w*.13,0,height*.72,w*.26,depth,height*.28,palette.plaster);
     box(-w*.13,0,0,w*.26,depth,height*.16,palette.plaster);
    }else box(-w/2,0,0,w,depth,height,palette.plaster);
    // Plaster spread tool stroke: finish areas are represented as solid teal surfaces.
    line([-w/2,depth,height*.6],[w/2,depth,height*.6],"#f4fff5",1.1,.55);
   }else{
    const brickW=.48,joint=.022,rowH=.29;
    const rows=8,cols=8;
    for(let row=0;row<rows;row++){
     const offset=(row%2)*brickW/2;
     for(let col=-1;col<cols+1;col++){
      let left=-w/2+col*brickW+offset,right=left+brickW-joint;
      if(right<=-w/2||left>=w/2)continue;
      left=Math.max(left,-w/2);right=Math.min(right,w/2);
      const z=row*rowH+.022;
      if(hole&&left>w*(-.15)&&right<w*.15&&z<height*.73&&z>height*.15)continue;
      box(left,0,z,right-left,depth,rowH-joint,palette.block);
     }
    }
   }
   return s;
  }
  type=String(d.type||type||((tab==="concrete")?"slab":"column"));
  const {w, d:depth,h}=shapeDims(type);
  s.name=(tab==="formwork"?"ពុម្ព / Formwork — ":tab==="rebar"?"ដែក / Reinforcement — ":"បេតុង / Concrete — ")+(name[type]||"Model");
  s.dimensions=rawDim(type)||"គំរូទម្រង់ 3D";
  const steel="#a96f3e",secondary="#ecc089",ghost="#9eb6b9";
  if(tab==="rebar"){
   if(type==="column"||type==="beam"){
    const beam=type==="beam",length=beam?3.8:1.05,section=beam?.9:1.05,height=beam?.88:2.7;
    if(beam)box(-length/2,0,0,length,section,height,palette.concrete,.13);
    else box(-section/2,-section/2,0,section,section,height,palette.concrete,.12);
    const bars=beam?Math.max(4,Math.min(10,Number(d.topBars||2)+Number(d.bottomBars||2))):Math.max(4,Math.min(12,Number(d.mainBars||8)));
    if(beam){
     for(let i=0;i<bars;i++){
      const y=.14+((i%4)/3)*(.9-.28),z=i<Math.ceil(bars/2)?height-.12:.13;
      line([-length/2+.1,y,z],[length/2-.1,y,z],steel,3.5);
     }
     for(let i=0;i<11;i++){
      const x=-length/2+.16+i*(length-.32)/10;
      polyline([[x,.08,.1],[x,.82,.1],[x,.82,height-.1],[x,.08,height-.1],[x,.08,.1]],secondary,2.2);
     }
    }else{
     for(let i=0;i<bars;i++){
      const a=i*2*Math.PI/bars;
      const x=Math.cos(a)*section*.38,y=Math.sin(a)*section*.38;
      line([x,y,.07],[x,y,height-.07],steel,3);
     }
     for(let i=0;i<10;i++){
      const z=.1+i*(height-.2)/9;
      polyline([[-.43,-.43,z],[.43,-.43,z],[.43,.43,z],[-.43,.43,z],[-.43,-.43,z]],secondary,2.2);
     }
    }
   }else if(type==="slab"||type==="footing"){
    const baseH=type==="slab"?.2:.6,z=baseH+.015,WW=type==="slab"?3.6:2.8,DD=type==="slab"?2.2:2.3;
    box(-WW/2,-DD/2,0,WW,DD,baseH,palette.concrete,.15);
    const layers=Number(d.layers)||1;
    for(let layer=0;layer<Math.min(layers,2);layer++){
     const z0=z-layer*.12;
     for(let i=0;i<10;i++)line([-WW/2+.08,-DD/2+.1+i*(DD-.2)/9,z0],[WW/2-.08,-DD/2+.1+i*(DD-.2)/9,z0],steel,2.5);
     for(let i=0;i<8;i++)line([-WW/2+.1+i*(WW-.2)/7,-DD/2+.08,z0+.015],[-WW/2+.1+i*(WW-.2)/7,DD/2-.08,z0+.015],secondary,2.5);
    }
   }else if(type==="wall"){
    box(-1.85,0,0,3.7,.25,2.4,palette.concrete,.14);
    for(let i=0;i<11;i++)line([-1.75+i*.35,.3,.1],[-1.75+i*.35,.3,2.3],steel,2.6);
    for(let i=0;i<9;i++)line([-1.8,.31,.16+i*.27],[1.8,.31,.16+i*.27],secondary,2.3);
   }else if(type==="pile"){
    tube(0,0,0,.62,3.15,palette.concrete,.11);
    for(let i=0;i<10;i++){
     const a=i*2*Math.PI/10;line([.49*Math.cos(a),.49*Math.sin(a),0],[.49*Math.cos(a),.49*Math.sin(a),3.15],steel,3);
    }
    const helix=[];for(let i=0;i<=180;i++){
     const t=i/180*3.15,a=i/180*2*Math.PI*11;
     helix.push([.53*Math.cos(a),.53*Math.sin(a),t]);
    }polyline(helix,secondary,2.1);
   }else if(type==="stair"){
    for(let i=0;i<9;i++){
     const x=-1.9+i*.42,z=i*.23;
     line([x,-.7,z],[x+.46,-.7,z+.21],steel,3);
     line([x,.65,z],[x+.46,.65,z+.21],steel,3);
     line([x,-.7,z],[x,.65,z],secondary,2.5);
    }
   }else{
    for(let i=0;i<9;i++)line([-1.7,-1+i*.24,.05],[1.7,-1+i*.24,.05],i%2?steel:secondary,2.9);
   }
   return s;
  }
  const paint=tab==="formwork"?palette.formwork:palette.concrete,alpha=tab==="formwork"?.87:1;
  if(type==="column"){
   const height=2.9,round=d.shape==="round";
   if(round){
    tube(0,0,0,.6,height,paint,alpha);
    if(tab==="formwork")for(let i=0;i<12;i++){const a=i*2*Math.PI/12;line([.6*Math.cos(a),.6*Math.sin(a),0],[.6*Math.cos(a),.6*Math.sin(a),height],"#855b32",1);}
   }else{
    box(-.67,-.56,0,1.34,1.12,height,paint,alpha);
    if(tab==="formwork")for(let z=.55;z<height;z+=.65)rectangleWire(-.69,-.58,z,1.38,1.16,.035,"#967045",1.5);
   }
  }else if(type==="pile"){
   tube(0,0,0,.65,3.2,paint);
  }else if(type==="beam"){
   box(-1.9,-.43,0,3.8,.86,.83,paint,alpha);
   if(tab==="formwork"){
    for(let i=0;i<7;i++){
     let x=-1.9+i*.62;
     line([x,-.45,0],[x,-.45,.83],"#966b3d",1.35);
    }
   }
  }else if(type==="slab"){
   box(-1.9,-1.17,0,3.8,2.34,.28,paint,alpha);
   if(tab==="formwork"){
    for(let i=-1.9;i<1.9;i+=.66)line([i,-1.18,-.02],[i,1.18,-.02],"#946e48",1.1);
    for(let i=-1.17;i<1.17;i+=.5)line([-1.92,i,-.02],[1.92,i,-.02],"#946e48",1.1);
   }
  }else if(type==="footing"){
   if(d.shape==="round")tube(0,0,0,1.4,.55,paint,alpha);
   else{
    box(-1.58,-1.16,0,3.16,2.32,.5,paint,alpha);
    if(d.shape==="stepped")box(-.53,-.43,.5,1.06,.86,.8,paint,alpha);
   }
  }else if(type==="wall"){
   const w=3.7,z=2.4,depth=.34;
   const hole=tab==="concrete"&&Number(d.openings||0)>0;
   if(hole){
    box(-w/2,0,0,w*.35,depth,z,paint,alpha);
    box(w*.14,0,0,w*.36,depth,z,paint,alpha);
    box(-w*.15,0,z*.72,w*.29,depth,z*.28,paint,alpha);
    box(-w*.15,0,0,w*.29,depth,z*.16,paint,alpha);
   }else box(-w/2,0,0,w,depth,z,paint,alpha);
  }else if(type==="stair"){
   const steps=Math.max(4,Math.min(12,Math.round(num(d.treads,12))));
   const stepW=3.6/steps;
   for(let i=0;i<steps;i++)box(-1.8+i*stepW,-.75,0,stepW,1.5,(i+1)*2.3/steps,paint,alpha);
  }else box(-1.75,-1.1,0,3.5,2.2,.4,paint,alpha);
  return s;
 }
 /* Softly scale visual proportions with edited dimensions, while keeping tiny
    thicknesses readable. The preview is schematic, never a scaled drawing. */
 function resizeScene(model,data){
  const v=data?.values||{},wall=data?.wall||{};
  const t=data?.type,tab=data?.tab;
  const safe=(x,f)=>{const n=Number(x);return Number.isFinite(n)&&n>0?n:f;};
  const factor=(x,base)=>Math.max(.55,Math.min(1.65,Math.sqrt(safe(x,base)/base)));
  let x=1,y=1,z=1;
  if(tab==="mix"){
   const f=factor(v.volume,1);x=f;y=f;z=f;
  }else if(tab==="brick"||tab==="mortar"){
   x=factor(wall.length,10);z=factor(wall.height,3);
  }else if(t==="column"){
   x=factor(v.shape==="round"?v.diameter:v.width,v.shape==="round"?400:300);
   y=factor(v.shape==="round"?v.diameter:v.depth,v.shape==="round"?400:300);
   z=factor(v.height,3);
  }else if(t==="beam"){
   x=factor(v.length,6);y=factor(v.width,250);z=factor(v.depth,500);
  }else if(t==="slab"){
   x=factor(v.length,6);y=factor(v.width,4);
   z=factor(v.thickness,120);
  }else if(t==="footing"){
   x=factor(v.length,2);y=factor(v.width,2);z=factor(v.thickness,500);
   if(v.shape==="round"){x=factor(v.diameter,1600);y=x;}
  }else if(t==="wall"){
   x=factor(v.length,10);z=factor(v.height,3);
   y=factor(v.thickness,200);
  }else if(t==="pile"){
   x=factor(v.diameter,400);y=x;z=factor(v.depth??v.height,12);
  }else if(t==="stair"){
   x=factor(v.treads,12);z=factor(v.riser,170);
   y=factor(v.width,1.2);
  }
  const all=new Set(model.points);
  for(const point of all){point[0]*=x;point[1]*=y;point[2]*=z;}
  return model;
 }
 /* Dimensions are labels from the selected input values, not inferred from
    schematic screen proportions. Never imply the preview is a scaled drawing. */
 function dimensionSpecs(data){
  const tab=data?.tab||"concrete",type=data?.type||"slab",v=data?.values||{},wall=data?.wall||{};
  const get=(key,fallback)=>{const n=Number(v[key]);return v[key]!==""&&Number.isFinite(n)&&n>=0?n:fallback;};
  const w=(key,f)=>{const n=Number(wall[key]);return wall[key]!==""&&Number.isFinite(n)&&n>=0?n:f;};
  const f=n=>Number(n).toLocaleString("en-US",{maximumFractionDigits:2});
  const m=(key,def,label)=>label+" "+f(get(key,def))+" m";
  const mm=(key,def,label)=>label+" "+f(get(key,def))+" mm";
  if(tab==="mix")return {x:"",y:"",z:"",tags:["V "+f(get("volume",1))+" m³",String(v.grade||"C30")+" Target"]};
  if(tab==="brick"||tab==="mortar"){
   const p=v.presets&&v.presets[v.type]||{},t=tab==="brick"?Number(p.wallT||100):get("thickness",15);
   return {x:"L "+f(w("length",10))+" m",y:(tab==="brick"?"Wall ":"Plaster ")+f(t)+" mm",z:"H "+f(w("height",3))+" m",tags:[]};
  }
  if(type==="column"){
   const circular=v.shape==="round";
   return {x:circular?mm("diameter",400,"Ø"):mm("width",300,"W"),y:circular?"":mm("depth",300,"D"),z:m("height",3,"H"),tags:[]};
  }
  if(type==="beam")return {x:m("length",6,"L"),y:mm("width",250,"W"),z:mm("depth",500,"D"),tags:[]};
  if(type==="slab")return {x:m("length",6,"L"),y:m("width",4,"W"),z:tab==="rebar"?"":mm("thickness",120,"T"),tags:[]};
  if(type==="footing"){
   const circular=v.shape==="round";
   return {x:circular?mm("diameter",1600,"Ø"):m("length",2,"L"),y:circular?"":m("width",2,"W"),z:tab==="rebar"?"":mm("thickness",500,"T"),tags:[]};
  }
  if(type==="wall")return {x:m("length",tab==="rebar"?6:10,"L"),y:tab==="rebar"?"":mm("thickness",200,"T"),z:m("height",3,"H"),tags:[]};
  if(type==="pile")return {x:mm("diameter",400,"Ø"),y:"",z:m(tab==="rebar"?"height":"depth",tab==="rebar"?12:12,"L"),tags:[]};
  if(type==="stair"){
   if(tab==="rebar")return {x:"",y:"",z:"",tags:["Main Ø "+f(get("mainDia",12))+" mm","Bar L "+f(get("mainLen",4))+" m","BBS: schematic only"]};
   const t=get("treads",12),r=get("riser",170),run=get("tread",280);
   return {x:"Run "+f(t*run/1000)+" m",y:m("width",1.2,"W"),z:"Rise "+f(t*r/1000)+" m",tags:[]};
  }
  if(type==="manual")return {x:"",y:"",z:"",tags:["Ø "+f(get("dia",12))+" mm","L "+f(get("len",6))+" m"]};
  return {x:"",y:"",z:"",tags:[]};
 }
 function drawDimensions(ctx,scene,project,width,height){
  const d=scene.dimensionSpecs||{x:"",y:"",z:"",tags:[]},pts=scene.points;
  if(!pts.length)return;
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),zs=pts.map(p=>p[2]);
  const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys),
    zmin=Math.min(...zs),zmax=Math.max(...zs);
  const axes=[
   {text:d.x,a:[xmin,ymin,zmin],b:[xmax,ymin,zmin]},
   {text:d.y,a:[xmax,ymin,zmin],b:[xmax,ymax,zmin]},
   {text:d.z,a:[xmax,ymax,zmin],b:[xmax,ymax,zmax]}
  ];
  const color="#1a654c";
  ctx.save();ctx.lineJoin="round";ctx.lineCap="round";
  ctx.font="700 12px Arial,sans-serif";ctx.textBaseline="middle";
  for(const item of axes){
   if(!item.text)continue;
   const a=project.map(item.a),b=project.map(item.b),dx=b[0]-a[0],dy=b[1]-a[1];
   const len=Math.hypot(dx,dy);if(len<12)continue;
   const cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;
   let nx=-dy/len,ny=dx/len;
   if(nx*(cx-width/2)+ny*(cy-height/2)<0){nx=-nx;ny=-ny;}
   const offset=19,ax=a[0]+nx*offset,ay=a[1]+ny*offset,bx=b[0]+nx*offset,by=b[1]+ny*offset;
   ctx.strokeStyle="#338465";ctx.lineWidth=1.25;
   for(const p of [[a[0],a[1],ax+nx*7,ay+ny*7],[b[0],b[1],bx+nx*7,by+ny*7]]){
    ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(p[2],p[3]);ctx.stroke();
   }
   ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();
   const ux=dx/len,uy=dy/len;
   for(const [px,py,sign] of [[ax,ay,1],[bx,by,-1]]){
    ctx.beginPath();ctx.moveTo(px,py);
    ctx.lineTo(px+sign*ux*8+nx*3,py+sign*uy*8+ny*3);
    ctx.moveTo(px,py);ctx.lineTo(px+sign*ux*8-nx*3,py+sign*uy*8-ny*3);ctx.stroke();
   }
   const tx=Math.max(8,Math.min(width-8,cx+nx*offset)),ty=Math.max(10,Math.min(height-9,cy+ny*offset));
   const tw=ctx.measureText?ctx.measureText(item.text).width:Math.max(45,item.text.length*6.5);
   const labelW=Math.min(148,tw+14),lx=Math.max(5,Math.min(width-labelW-5,tx-labelW/2)),ly=Math.max(6,Math.min(height-24,ty-12));
   ctx.fillStyle="#fffdf1";ctx.fillRect(lx,ly,labelW,23);
   ctx.strokeStyle="#9abca9";ctx.strokeRect(lx,ly,labelW,23);
   ctx.fillStyle=color;ctx.fillText(item.text,lx+7,ly+12,Math.max(30,labelW-14));
  }
  const tags=(d.tags||[]).slice(0,3);
  tags.forEach((tag,i)=>{
   const str=String(tag),labelW=Math.min(150,(ctx.measureText?ctx.measureText(str).width:str.length*7)+18);
   const x=10,y=12+i*29;
   ctx.fillStyle="#fffef6";ctx.fillRect(x,y,labelW,24);
   ctx.strokeStyle="#aecbb8";ctx.strokeRect(x,y,labelW,24);
   ctx.fillStyle=color;ctx.fillText(str,x+8,y+12);
  });
  ctx.restore();
 }
 function projection(scene,yaw,elevation,viewportW,viewportH,zoom){
  const pts=scene.points.length?scene.points:[[0,0,0],[1,1,1]];
  const xmin=Math.min(...pts.map(p=>p[0])),xmax=Math.max(...pts.map(p=>p[0]));
  const ymin=Math.min(...pts.map(p=>p[1])),ymax=Math.max(...pts.map(p=>p[1]));
  const zmin=Math.min(...pts.map(p=>p[2])),zmax=Math.max(...pts.map(p=>p[2]));
  const cx=(xmin+xmax)/2,cy=(ymin+ymax)/2,cz=(zmin+zmax)/2;
  const cos=Math.cos(yaw),sin=Math.sin(yaw),ce=Math.cos(elevation),se=Math.sin(elevation);
  function p(point){
   const x=point[0]-cx,y=point[1]-cy,z=point[2]-cz;
   const xx=x*cos-y*sin,depth=x*sin+y*cos;
   return [xx,depth*se-z*ce,depth];
  }
  const pix=pts.map(p),left=Math.min(...pix.map(x=>x[0])),right=Math.max(...pix.map(x=>x[0])),
    top=Math.min(...pix.map(x=>x[1])),bottom=Math.max(...pix.map(x=>x[1]));
  const spanX=Math.max(.8,right-left),spanY=Math.max(.8,bottom-top);
  const scale=Math.min(118,Math.min((viewportW-116)/spanX,(viewportH-115)/spanY))*zoom;
  const ox=viewportW/2-((left+right)/2)*scale,oy=viewportH/2-((top+bottom)/2)*scale+5;
  return {map(point){const v=p(point);return [ox+v[0]*scale,oy+v[1]*scale,v[2]];},depth(point){return p(point)[2];},scale};
 }
 function draw(canvas,scene,yaw,elevation,zoom){
  if(!canvas||!canvas.getContext)return;
  const w=Math.max(canvas.clientWidth||580,160),h=Math.max(canvas.clientHeight||255,160);
  const dpr=Math.min(1.5,Math.max(1,root.devicePixelRatio||1));
  const width=Math.round(w*dpr),height=Math.round(h*dpr);
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  const ctx=canvas.getContext("2d");if(!ctx)return;
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,"#f1f8f2");bg.addColorStop(1,"#e0ebe4");
  ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  const radial=ctx.createRadialGradient(w*.48,h*.35,20,w*.48,h*.5,w*.7);
  radial.addColorStop(0,"#ffffff9c");radial.addColorStop(1,"#e2eee100");ctx.fillStyle=radial;ctx.fillRect(0,0,w,h);
  const proj=projection(scene,yaw,elevation,w,h,zoom);
  // Subtle drafting grid for depth cues.
  ctx.strokeStyle="#61957f1c";ctx.lineWidth=1;
  const origin=[-4,-3,0];
  for(let i=-5;i<=5;i++){
   const a=proj.map([i*.85,-3.6,-.08]),b=proj.map([i*.85,3.6,-.08]);
   ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
  }
  for(let i=-5;i<=5;i++){
   const a=proj.map([-4.5,i*.7,-.08]),b=proj.map([4.5,i*.7,-.08]);
   ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
  }
  const faces=scene.faces.map(f=>({...f,depth:f.vertices.reduce((a,v)=>a+proj.depth(v),0)/f.vertices.length}));
  faces.sort((a,b)=>a.depth-b.depth);
  for(const f of faces){
   ctx.globalAlpha=f.alpha;ctx.fillStyle=f.fill;ctx.strokeStyle=f.stroke;ctx.lineWidth=.85;
   ctx.beginPath();
   f.vertices.forEach((pt,i)=>{const p=proj.map(pt);if(i===0)ctx.moveTo(p[0],p[1]);else ctx.lineTo(p[0],p[1]);});
   ctx.closePath();ctx.fill();ctx.stroke();
  }
  ctx.globalAlpha=1;
  // Bars/edges are projected in a second pass for legibility at small sizes.
  const bars=scene.segments.map(l=>({...l,depth:(proj.depth(l.a)+proj.depth(l.b))/2}));
  bars.sort((a,b)=>a.depth-b.depth);
  for(const line of bars){
   const a=proj.map(line.a),b=proj.map(line.b);
   ctx.globalAlpha=line.alpha;ctx.strokeStyle=line.color;ctx.lineWidth=line.width;ctx.lineCap="round";ctx.lineJoin="round";
   ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
  }
  ctx.globalAlpha=1;
  // Restrained orientation axes.
  const baseX=w-53,baseY=h-28,axisLen=17;
  ctx.save();ctx.lineWidth=2.1;ctx.lineCap="round";
  const o=proj.map([0,0,0]),px=proj.map([.5,0,0]),py=proj.map([0,.5,0]),pz=proj.map([0,0,.5]);
  for(const [end,color,label] of [[px,"#b57952","X"],[py,"#6e9f7b","Y"],[pz,"#688cae","Z"]]){
   const dx=end[0]-o[0],dy=end[1]-o[1],length=Math.hypot(dx,dy)||1;
   const x=baseX+dx/length*axisLen,y=baseY+dy/length*axisLen;
   ctx.strokeStyle=color;ctx.fillStyle=color;
   ctx.beginPath();ctx.moveTo(baseX,baseY);ctx.lineTo(x,y);ctx.stroke();
   ctx.font="700 10px Arial";ctx.fillText(label,x+2,y+2);
  }
  ctx.restore();
  drawDimensions(ctx,scene,proj,w,h);
 }
 function mount({canvas,title,detail,legend}){
  if(!canvas)return {update(){},reset(){},rotate(){},zoom(){}};
  let data={tab:"concrete",type:"slab",values:{}},model=scene("concrete","slab",{}),yaw=.62,elevation=.50,scale=1,drag=null;
  let framePending=false;
  const paint=()=>{
   if(typeof root.requestAnimationFrame==="function"){
    if(framePending)return;
    framePending=true;
    root.requestAnimationFrame(()=>{
     framePending=false;
     if(canvas.isConnected===false)return;
     draw(canvas,model,yaw,elevation,scale);
    });
   }else draw(canvas,model,yaw,elevation,scale);
  };
  function update(next){
   data=next||data;
   model=resizeScene(scene(data.tab,data.type,data.values,data.wall),data);
   model.dimensionSpecs=dimensionSpecs(data);
   if(title)title.textContent=model.name;
   if(detail)detail.textContent=model.dimensions+" · រូបភាព 3D គំរូ (មិនមែនប្លង់តាមខ្នាតពិត)";
   if(legend&&root.document){
    legend.replaceChildren();
    for(const [color,label] of model.legend){
     const chip=root.document.createElement("span"),dot=root.document.createElement("i");
     dot.style.background=color;chip.className="visual-legend-chip";chip.append(dot,root.document.createTextNode(label));legend.appendChild(chip);
    }
   }
   paint();
  }
  function reset(){yaw=.62;elevation=.50;scale=1;paint();}
  function rotate(delta){yaw+=delta;paint();}
  function zoom(delta){scale=Math.max(.7,Math.min(1.7,scale+delta));paint();}
  canvas.addEventListener("pointerdown",event=>{
   drag={id:event.pointerId,x:event.clientX,y:event.clientY};
   if(canvas.setPointerCapture)canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove",event=>{
   if(!drag||drag.id!==event.pointerId)return;
   yaw+=(event.clientX-drag.x)*.011;
   elevation=Math.min(1.05,Math.max(.12,elevation-(event.clientY-drag.y)*.006));
   drag.x=event.clientX;drag.y=event.clientY;paint();
  });
  const end=()=>{drag=null;};
  canvas.addEventListener("pointerup",end);canvas.addEventListener("pointercancel",end);canvas.addEventListener("lostpointercapture",end);
  canvas.addEventListener("dblclick",reset);
  if(typeof root.ResizeObserver==="function"){const observer=new root.ResizeObserver(paint);observer.observe(canvas);}
  else if(root.addEventListener)root.addEventListener("resize",paint);
  update(data);
  return {update,reset,rotate,zoom};
 }
 root.Mii3DPreview={scene,mount,dimensionSpecs};
})(typeof window!=="undefined"?window:globalThis);