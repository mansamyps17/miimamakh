"use strict";
/* Wall materials estimation — wall size shared between bricklaying and plastering.
 * Presets 10/20/30 are editable illustrative nominal wall thicknesses, not a
 * guarantee of supplier brick dimensions. Use actual approved brick sizes. */
(function(root){
const F=(id,label,value,unit="",help="",wide=false)=>({id,label,default:value,type:"number",unit,help,wide});
const S=(id,label,opts,wide=false)=>({id,label,type:"select",opts,wide});
const presets={
 "10":{brickL:190,brickH:90,brickT:90,wallT:100},
 "20":{brickL:390,brickH:190,brickT:190,wallT:200},
 "30":{brickL:390,brickH:190,brickT:290,wallT:300},
 custom:{brickL:190,brickH:90,brickT:90,wallT:100}
};
const defaultShared={length:10,height:3,openings:2,number:1};
const brickDefaults={type:"10",joint:10,cement:1,sand:6,dry:1.33,density:1440,bag:50,brickWaste:5,mortarWaste:5,presets:JSON.parse(JSON.stringify(presets))};
const plasterDefaults={faces:"2",thickness:15,cement:1,sand:4,dry:1.33,density:1440,bag:50,waste:5};
const descriptions={
 brick:{title:"រៀបឥដ្ឋ និងសម្ភារៈបាយអ / Bricklaying",intro:"បញ្ចូលប្រវែង × កម្ពស់ជញ្ជាំង រួចជ្រើសឥដ្ឋ 10/20/30 ដើម្បីគណនាឥដ្ឋ ស៊ីម៉ង់ និងខ្សាច់",note:"«ឥដ្ឋ 10/20/30» សំដៅកម្រាស់ជញ្ជាំងគំរូ 100/200/300 mm ប៉ុណ្ណោះ។ ទំហំឥដ្ឋក្នុងប្រអប់គឺជាសន្មត់សម្រាប់សាកល្បង ហើយត្រូវកែតាមឥដ្ឋពិតនៅការដ្ឋាន។ មិនគិត Concrete Grout, Hollow Cores, Reinforcement, ឬបរិមាណជំនួសចំពោះ Bond Pattern ពិសេស។"},
 mortar:{title:"បូកជញ្ជាំង / Wall Plastering",intro:"បរិមាណជញ្ជាំង × ចំនួនផ្ទៃបូក × កម្រាស់បូក ដើម្បីគណនាស៊ីម៉ង់ និងខ្សាច់",note:"រៀបឥដ្ឋ និងបូកជញ្ជាំងត្រូវបានគិតដាច់ពីគ្នា។ បញ្ចូលផ្ទៃទ្វារ/បង្អួចដែលដកចេញជាម៉ែត្រការ៉េ និងជ្រើស ១ ឬ ២ ខាង។ Dry factor 1.33 និង density 1440 kg/m³ គ្រាន់តែជាសន្មត់អាចកែបាន។ មិនគិតថ្ម ព្រោះមិនប្រើក្នុងបាយអបូក/រៀបឥដ្ឋធម្មតា។"}
};
function ensure(state,kind){
 if(!state.wallShared||typeof state.wallShared!=="object"||Array.isArray(state.wallShared)){
  const old=state.brick||{};
  state.wallShared={
   length:Number.isFinite(Number(old.L))&&Number(old.L)>0?Number(old.L):defaultShared.length,
   height:Number.isFinite(Number(old.H))&&Number(old.H)>0?Number(old.H):defaultShared.height,
   openings:Number.isFinite(Number(old.open))&&Number(old.open)>=0?Number(old.open):defaultShared.openings,
   number:defaultShared.number
  };
 }
 for(const [k,v] of Object.entries(defaultShared)){
  if(state.wallShared[k]===undefined||state.wallShared[k]===null)state.wallShared[k]=v;
 }
 const defaults=kind==="brick"?brickDefaults:plasterDefaults;
 if(!state[kind]||typeof state[kind]!=="object"||Array.isArray(state[kind]))state[kind]={};
 const v=state[kind];
 for(const [k,value] of Object.entries(defaults)){
  if(v[k]===undefined||v[k]===null)v[k]=k==="presets"?JSON.parse(JSON.stringify(presets)):value;
 }
 if(kind==="brick"){
  if(!Object.prototype.hasOwnProperty.call(presets,v.type))v.type="10";
  if(!v.presets||typeof v.presets!=="object"||Array.isArray(v.presets))v.presets=JSON.parse(JSON.stringify(presets));
  for(const [type,values] of Object.entries(presets)){
   if(!v.presets[type]||typeof v.presets[type]!=="object")v.presets[type]={...values};
   for(const [key,value] of Object.entries(values))if(v.presets[type][key]===undefined||v.presets[type][key]===null)v.presets[type][key]=value;
  }
 }
 return v;
}
function model(state,kind,id){
 const v=ensure(state,kind);
 if(["length","height","openings","number"].includes(id))return state.wallShared;
 if(kind==="brick"&&["brickL","brickH","brickT","wallT"].includes(id))return v.presets[v.type];
 return v;
}
function inputs(state,kind){
 const v=ensure(state,kind),g=state.wallShared;
 const geometry=[
  F("length","ប្រវែងជញ្ជាំង / Wall Length",g.length,"m"),
  F("height","កម្ពស់ជញ្ជាំង / Wall Height",g.height,"m"),
  F("openings","ផ្ទៃទ្វារ/បង្អួចក្នុង ១ ជញ្ជាំង / Openings",g.openings,"m²","បើគ្មាន ដាក់ 0"),
  F("number","ចំនួនជញ្ជាំងទំហំដូចគ្នា / Wall Count",g.number,"No.")
 ];
 const mix=[
  F("cement","ស៊ីម៉ង់ / Cement Ratio",v.cement,"part"),
  F("sand","ខ្សាច់ / Sand Ratio",v.sand,"part"),
  F("dry","មេគុណបាយអស្ងួត / Dry Factor",v.dry,"×","ឧ. 1.33 (អាចកែបាន)"),
  F("density","ដង់ស៊ីតេស៊ីម៉ង់ស្ងួត / Bulk Density",v.density,"kg/m³","ឧ. 1440 kg/m³"),
  F("bag","ទម្ងន់ស៊ីម៉ង់មួយបាវ",v.bag,"kg","ឧ. 50 kg")
 ];
 if(kind==="brick"){
  const t=v.type,d=v.presets[t];
  return [
   ...geometry,
   S("type","ជ្រើសឥដ្ឋ/កម្រាស់ជញ្ជាំង / Wall Type",[["10","ឥដ្ឋ 10 — ជញ្ជាំង 100 mm"],["20","ឥដ្ឋ 20 — ជញ្ជាំង 200 mm"],["30","ឥដ្ឋ 30 — ជញ្ជាំង 300 mm"],["custom","ទំហំផ្សេង / Custom"]],true),
   F("brickL","ប្រវែងឥដ្ឋពិត / Actual Brick Length",d.brickL,"mm","កែតាមឥដ្ឋពី Supplier"),
   F("brickH","កម្ពស់ឥដ្ឋពិត / Actual Brick Height",d.brickH,"mm"),
   F("brickT","កម្រាស់ឥដ្ឋពិត / Actual Brick Depth",d.brickT,"mm"),
   F("wallT","កម្រាស់ជញ្ជាំង / Nominal Wall Thickness",d.wallT,"mm"),
   F("joint","កម្រាស់ថ្នេរបាយអ / Joint",v.joint,"mm"),
   ...mix,
   F("brickWaste","សំណល់ឥដ្ឋ / Brick Waste",v.brickWaste,"%"),
   F("mortarWaste","សំណល់បាយអ / Mortar Waste",v.mortarWaste,"%")
  ];
 }
 return [
  ...geometry,
  S("faces","បូកប៉ុន្មានខាង / Plaster Faces",[["1","១ ខាង / One side"],["2","២ ខាង / Both sides"]],true),
  F("thickness","កម្រាស់បូកក្នុង ១ ខាង / Plaster Thickness",v.thickness,"mm","ឧ. 15 mm ក្នុង ១ ខាង"),
  ...mix,
  F("waste","សំណល់បាយអ / Mortar Waste",v.waste,"%")
 ];
}
function numeric(p,key,positive=true,max=1e8){
 const raw=p[key],v=Number(raw);
 if(raw===""||raw===null||raw===undefined||!Number.isFinite(v)||v<0||(positive&&v===0)||v>max)throw Error("សូមបញ្ចូលតម្លៃត្រឹមត្រូវ / Invalid "+key);
 return v;
}
function fixed(n){return Number(n).toLocaleString("en-US",{maximumFractionDigits:5});}
function line(title,qty,unit,detail){return {title,qty:Number(qty.toFixed(5)),unit,detail};}
function materials(wet,v,waste){
 const dryFactor=numeric(v,"dry"),cementRatio=numeric(v,"cement"),sandRatio=numeric(v,"sand"),density=numeric(v,"density"),bag=numeric(v,"bag");
 const dry=wet*dryFactor*(1+waste),cementKg=dry*cementRatio/(cementRatio+sandRatio)*density;
 const bagsExact=cementKg/bag,sandM3=dry*sandRatio/(cementRatio+sandRatio);
 return {dry,cementKg,bagsExact,bags:Math.ceil(bagsExact-1e-10),sandM3,ratio:fixed(cementRatio)+":"+fixed(sandRatio),dryFactor};
}
function calculate(state,kind){
 const v=ensure(state,kind),g=state.wallShared;
 const length=numeric(g,"length"),height=numeric(g,"height"),openings=numeric(g,"openings",false),count=numeric(g,"number");
 if(!Number.isInteger(count))throw Error("ចំនួនជញ្ជាំងត្រូវជាចំនួនគត់");
 const gross=length*height;if(openings>=gross)throw Error("ផ្ទៃទ្វារ/បង្អួចត្រូវតូចជាងផ្ទៃជញ្ជាំង");
 const area=(gross-openings)*count;
 let metrics=[["ផ្ទៃជញ្ជាំងសរុប (ដក Openings)",area,"m²"],["ចំនួនជញ្ជាំង",count,"No."]];
 const baseFormula="Wall area = ("+fixed(length)+" m × "+fixed(height)+" m − "+fixed(openings)+" m²) × "+fixed(count)+" = "+fixed(area)+" m²";
 let lines,amount,unit,title,detail,formula;
 if(kind==="brick"){
  const p=v.presets[v.type],a=numeric(p,"brickL")/1000,b=numeric(p,"brickH")/1000,t=numeric(p,"brickT")/1000,wall=numeric(p,"wallT")/1000,j=numeric(v,"joint",false)/1000;
  const bw=numeric(v,"brickWaste",false,100)/100,mw=numeric(v,"mortarWaste",false,100)/100;
  if(t>wall)throw Error("កម្រាស់ឥដ្ឋពិតមិនត្រូវធំជាងកម្រាស់ជញ្ជាំងគំរូ");
  if(j>0.05)throw Error("Joint ខ្ពស់ពេក សូមពិនិត្យ mm ឡើងវិញ");
  const modules=(a+j)*(b+j);const exact=area/modules,bricks=Math.ceil(exact*(1+bw)-1e-10);
  const wallVol=area*wall,brickVol=exact*a*b*t,wet=wallVol-brickVol;
  if(wet<0)throw Error("ទំហំឥដ្ឋមិនសមនឹងកម្រាស់ជញ្ជាំង — សូមពិនិត្យ Dimensions");
  const m=materials(wet,v,mw);
  amount=bricks;unit="ដុំ / pcs";
  title="ឥដ្ឋសម្រាប់រៀបជញ្ជាំង / Bricks to Order";
  detail="ឥដ្ឋ "+(v.type==="custom"?"Custom":v.type)+" · "+fixed(a*1000)+"×"+fixed(b*1000)+"×"+fixed(t*1000)+" mm (actual)";
  metrics.push(["ចំនួនឥដ្ឋមិនទាន់បន្ថែមសំណល់",exact,"pcs"],["ចំនួនឥដ្ឋត្រូវទិញ",bricks,"pcs"],["មាឌបាយអសើមសម្រាប់រៀបឥដ្ឋ",wet,"m³"],["ស៊ីម៉ង់សម្រាប់រៀបឥដ្ឋ",m.cementKg,"kg"],["ស៊ីម៉ង់ត្រូវទិញ",m.bags,"bags"],["ខ្សាច់សម្រាប់រៀបឥដ្ឋ",m.sandM3,"m³"]);
  formula=baseFormula+"\nBrick modules = (Brick L + Joint) × (Brick H + Joint) = "+fixed(modules)+" m²/pc\nBricks = ceil("+fixed(area)+" ÷ "+fixed(modules)+" × (1 + "+fixed(bw*100)+"%)) = "+fixed(bricks)+" pcs\nWet Mortar ≈ (Wall area × Wall thickness) − (Bricks without waste × External brick L×H×T) = "+fixed(wet)+" m³\nDry mortar = "+fixed(wet)+" × "+fixed(m.dryFactor)+" × (1+"+fixed(mw*100)+"%) = "+fixed(m.dry)+" m³\nCement = "+fixed(m.cementKg)+" kg ≈ ceil("+fixed(m.bagsExact)+") = "+fixed(m.bags)+" bags; Sand = "+fixed(m.sandM3)+" m³ (1:"+fixed(v.sand)+" ratio)";
  lines=[
   line("រៀបឥដ្ឋ / Bricks "+v.type,bricks,"pcs",detail),
   line("ស៊ីម៉ង់រៀបឥដ្ឋ / Laying Cement",m.bags,"bags","1:"+fixed(v.sand)+"; "+fixed(v.bag)+" kg/bag"),
   line("ខ្សាច់រៀបឥដ្ឋ / Laying Sand",m.sandM3,"m³",detail)
  ];
 }else{
  const faces=Number(v.faces);
  if(![1,2].includes(faces))throw Error("ជ្រើសចំនួនខាងបូកជញ្ជាំង");
  const thick=numeric(v,"thickness")/1000,w=numeric(v,"waste",false,100)/100;
  const plasterArea=area*faces,wet=plasterArea*thick;
  const m=materials(wet,v,w);
  amount=plasterArea;unit="m²";title="ផ្ទៃបូកជញ្ជាំង / Plaster Area";
  detail=fixed(faces)+" sides × "+fixed(v.thickness)+" mm; Cement:Sand = "+m.ratio;
  metrics.push(["ចំនួនខាងបូក",faces,"No."],["កម្រាស់បូកក្នុងមួយខាង",thick,"m"],["មាឌបាយអសើមបូក",wet,"m³"],["ស៊ីម៉ង់សម្រាប់បូក",m.cementKg,"kg"],["ស៊ីម៉ង់ត្រូវទិញ",m.bags,"bags"],["ខ្សាច់សម្រាប់បូក",m.sandM3,"m³"]);
  formula=baseFormula+"\nPlaster Area = "+fixed(area)+" × "+faces+" sides = "+fixed(plasterArea)+" m²\nWet mortar = "+fixed(plasterArea)+" m² × "+fixed(thick)+" m = "+fixed(wet)+" m³\nDry mortar = "+fixed(wet)+" × "+fixed(m.dryFactor)+" × (1+"+fixed(w*100)+"%) = "+fixed(m.dry)+" m³\nCement = "+fixed(m.cementKg)+" kg ≈ ceil("+fixed(m.bagsExact)+") = "+fixed(m.bags)+" bags; Sand = "+fixed(m.sandM3)+" m³";
  lines=[
   line("ការងារបូកជញ្ជាំង / Plaster Work",plasterArea,"m²",detail),
   line("ស៊ីម៉ង់បូកជញ្ជាំង / Plaster Cement",m.bags,"bags",fixed(v.bag)+" kg/bag; "+m.ratio),
   line("ខ្សាច់បូកជញ្ជាំង / Plaster Sand",m.sandM3,"m³",detail)
  ];
 }
 if(!Number.isFinite(amount)||amount>1e12)throw Error("បរិមាណធំពេក សូមពិនិត្យទំហំ");
 return {title,amount,unit,detail,metrics,formula,lines};
}
root.MiiWallMaterials={presets,defaults:{brick:brickDefaults,mortar:plasterDefaults},ensure,model,fields:inputs,calculate,info:kind=>descriptions[kind]};
})(typeof window!=="undefined"?window:globalThis);