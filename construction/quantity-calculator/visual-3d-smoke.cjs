"use strict";
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const assert=require("node:assert/strict");
const source=fs.readFileSync(path.join(__dirname,"visual-3d.js"),"utf8");
const sandbox={devicePixelRatio:2};
vm.createContext(sandbox);
vm.runInContext(source,sandbox,{timeout:4000,filename:"visual-3d.js"});
const M=sandbox.Mii3DPreview;assert(M&&M.scene&&M.mount);
const kinds={
 concrete:["slab","beam","column","footing","wall","pile","stair"],
 rebar:["column","beam","slab","footing","wall","pile","stair","manual"],
 formwork:["slab","beam","column","footing","wall"],
 brick:["brick"],mortar:["mortar"],mix:["mix"]
};
let checks=0;
for(const [tab,types] of Object.entries(kinds)){
 for(const type of types){
  const data={type,shape:type==="column"?"round":type==="footing"?"stepped":undefined,diameter:400,length:6,width:250,depth:500,thickness:120,height:3,treads:9,grade:"C30",volume:1,presets:{"10":{wallT:100}},faces:"2"};
  const wall={length:10,height:3,openings:2};
  const s=M.scene(tab,type,data,wall);
  assert(s.faces.length+s.segments.length>0,tab+"/"+type+" has no geometry");
  assert(s.points.length>0,tab+"/"+type+" no projected vertices");
  for(const v of s.points)assert(v.every(Number.isFinite),tab+"/"+type+" has invalid vertex");
  for(const f of s.faces)assert(/^#[0-9a-fA-F]{6}$/.test(f.fill),tab+"/"+type+" invalid fill");
  assert(s.name&&s.dimensions&&s.legend.length,tab+"/"+type+" missing accessible labels");
  checks++;
 }
}
const round=M.scene("concrete","column",{type:"column",shape:"round",height:4,diameter:550});
const rect=M.scene("concrete","column",{type:"column",shape:"rect",height:4,width:300,depth:500});
assert(round.faces.length>rect.faces.length,"Round and rectangular columns should have visibly different meshes");
const baseMix=M.scene("mix","mix",{grade:"C30",volume:1});
assert(baseMix.faces.length>=50,"Mix should show 3D cement, sand, aggregate and water");
const calls={draw:0};
const gradient={addColorStop(){}};
const ctx={
 createLinearGradient(){return gradient;},createRadialGradient(){return gradient;},setTransform(){},clearRect(){},
 fillRect(){calls.draw++;},beginPath(){},moveTo(){},lineTo(){},stroke(){},closePath(){},fill(){},
 save(){},restore(){},fillText(){},
 set globalAlpha(x){if(!Number.isFinite(x))throw Error("bad alpha")},
 set lineWidth(x){if(!Number.isFinite(x))throw Error("bad lineWidth")}
};
const listeners={};
const canvas={clientWidth:450,clientHeight:250,getContext(){return ctx;},addEventListener(n,fn){listeners[n]=fn;},setPointerCapture(){}};
const title={textContent:""},detail={textContent:""};
const viewer=M.mount({canvas,title,detail,legend:null});
viewer.update({tab:"concrete",type:"column",values:{type:"column",shape:"round",diameter:400,height:3}});
assert(title.textContent.includes("Column"));
assert(detail.textContent.includes("Ø 400 mm"));
assert(canvas.width===675&&canvas.height===375,"Crisp but performance-capped DPR canvas rendering");
const before=calls.draw;
listeners.pointerdown({pointerId:7,clientX:120,clientY:80});
listeners.pointermove({pointerId:7,clientX:175,clientY:95});
listeners.pointerup({pointerId:7});
viewer.rotate(.3);viewer.zoom(.3);viewer.reset();
assert(calls.draw>before,"Orbit, zoom and reset redraw the model");
viewer.update({tab:"brick",type:"brick",values:{type:"20",presets:{"20":{wallT:200}}},wall:{length:11,height:3,openings:1}});
assert(title.textContent.includes("Bricklaying"));
viewer.update({tab:"mix",type:"mix",values:{grade:"C30",volume:2}});
assert(title.textContent.includes("Concrete Mix"));
console.log("PASS: "+checks+" distinct 3D member/category scenes, circular column, 4-material mix and touch orbit/zoom rendering.");
