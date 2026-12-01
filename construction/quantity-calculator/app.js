"use strict";
(function(){
const $=id=>document.getElementById(id);
const TABLE_KEY="miimama_construction_takeoff_v1",FORM_KEY="miimama_construction_qty_forms_v1";
const cfg={
 concrete:{title:"គិតបរិមាណបេតុង",intro:"គណនាមាឌបេតុងសម្រាប់ Slab, Beam, Column, Footing ឬ Wall",note:"កាត់បន្ថយបរិមាណត្រួតគ្នារវាង Slab/Beam/Column តាមប្លង់ពិត មុនយកទៅបញ្ជាទិញ។",defaults:{type:"slab",L:6,W:4,H:.12,qty:1,waste:3}},
 rebar:{title:"គិតបរិមាណដែក",intro:"គណនាប្រវែងសរុប និងទម្ងន់ដែកសរសៃ",note:"សម្រាប់ប៉ាន់ស្មានទម្ងន់ដែកត្រង់។ Hooks, Bends, Laps និង Cutting Waste ត្រូវបន្ថែមតាម Bar Bending Schedule (BBS) ពិត។",defaults:{mode:"count",dia:12,len:6,count:20,span:4,spacing:150,cover:25,extra:0,waste:3}},
 formwork:{title:"គិតបរិមាណពុម្ព",intro:"គណនាផ្ទៃពុម្ពប៉ះបេតុង (Contact Area)",note:"គិតតែផ្ទៃដែលត្រូវប្រើពុម្ពពិត មិនគិតផ្ទៃប៉ះដី ឬផ្ទៃដែលបានទ្រដោយសមាសធាតុផ្សេង។",defaults:{type:"beam",L:6,W:.25,H:.5,slab:.12,edge:0,faces:"2",qty:1,waste:5}},
 mix:{title:"សម្ភារៈលាយបេតុង / Concrete Mix",intro:"ប៉ាន់ស្មានសម្ភារៈសម្រាប់លាយបេតុងតាមអនុបាតមាឌ",note:"Ratio 1:2:4 និង Dry factor 1.54 ជាការប៉ាន់ស្មានប៉ុណ្ណោះ។ សម្រាប់បេតុងរចនាសម្ព័ន្ធ ត្រូវប្រើ Approved Mix Design និងបរិមាណពី Supplier។ មិនគិតទឹក/Admixture ទេ។",defaults:{volume:1,cement:1,sand:2,stone:4,dry:1.54,density:1440,bag:50,waste:0}},
 mortar:{title:"គិតបរិមាណបាយអ",intro:"គិតស៊ីម៉ង់ និងខ្សាច់សម្រាប់បាយអ ឬការបូកជញ្ជាំង",note:"ចំនួនបាវបង្ហាញជាចំនួនបង្គត់ឡើង។ Dry factor និង Density ជាសន្មត់សម្រាប់ការប៉ាន់ស្មាន មិនមែនជាការបញ្ជាក់ Mix Specification។",defaults:{mode:"plaster",area:50,thick:15,volume:.75,cement:1,sand:4,dry:1.33,density:1440,bag:50,waste:5}},
 brick:{title:"គិតបរិមាណឥដ្ឋ",intro:"គណនាចំនួនឥដ្ឋ និងបរិមាណបាយអក្នុងជញ្ជាំង",note:"សម្រាប់ជញ្ជាំងឥដ្ឋតម្រៀបតែមួយស្រទាប់/ប៉ុន្មានស្រទាប់។ ប្លង់បណ្ដោយ ឬ Bond Pattern ពិតអាចធ្វើឱ្យចំនួនខុសគ្នា។",defaults:{L:10,H:3,open:2,brickL:190,brickH:90,brickT:90,joint:10,leaves:1,waste:5}}
};
const typeOpt=[["slab","ស្លាប (Slab)"],["beam","ធ្នឹម (Beam)"],["column","សសរ (Column)"],["footing","គ្រឹះ (Footing)"],["wall","ជញ្ជាំង (Wall)"]];
const F=(id,label,val,unit="",help="",wide=false)=>({id,label,type:"number",default:val,unit,help,wide});
const S=(id,label,opts,wide=false)=>({id,label,type:"select",opts,wide});
const fZero=(id,label,value,unit="",help="")=>F(id,label,value,unit,help);
const fmt=(v,d=3)=>Number(v).toLocaleString("en-US",{minimumFractionDigits:0,maximumFractionDigits:d});
const round=(v,n=5)=>Number(v.toFixed(n));
let state={};
try{const saved=JSON.parse(localStorage.getItem(FORM_KEY)||"{}");if(saved&&typeof saved==="object")state=saved;}catch(e){}
for(const [tab,c] of Object.entries(cfg))state[tab]={...c.defaults,...(state[tab]||{})};
let items=[];try{const saved=JSON.parse(localStorage.getItem(TABLE_KEY)||"[]");if(Array.isArray(saved))items=saved.filter(x=>x&&typeof x.title==="string"&&Number.isFinite(Number(x.qty))&&typeof x.unit==="string").slice(0,1000);}catch(e){}
let active="concrete",current=null,toastTimeout;
// Lightweight on-demand 3D: keeps calculation responsive on mobile and low-power PCs.
let visual3D=null,visualIsOpen=false;
const visualToggle=$("toggleVisual3D"),visualContent=$("visualContent");
if(visualToggle&&visualContent)visualToggle.addEventListener("click",()=>{
 visualIsOpen=!visualIsOpen;
 visualContent.hidden=!visualIsOpen;
 visualToggle.setAttribute("aria-expanded",String(visualIsOpen));
 const arrow=$("visualChevron");if(arrow)arrow.textContent=visualIsOpen?"−":"＋";
 if(visualIsOpen){
  try{
   if(!visual3D&&window.Mii3DPreview)visual3D=window.Mii3DPreview.mount({
    canvas:$("visualCanvas"),title:$("visualName"),detail:$("visualDetail"),legend:$("visualLegend")
   });
   renderVisual3D();
  }catch(e){
   const detail=$("visualDetail");
   if(detail)detail.textContent="មិនអាចបង្ហាញ 3D បាន។ ការគណនានៅដំណើរការធម្មតា។";
  }
 }
});
for(const [id,fn] of [
 ["visualLeft",()=>visual3D&&visual3D.rotate(-.35)],
 ["visualRight",()=>visual3D&&visual3D.rotate(.35)],
 ["visualMinus",()=>visual3D&&visual3D.zoom(-.12)],
 ["visualPlus",()=>visual3D&&visual3D.zoom(.12)],
 ["visualReset",()=>visual3D&&visual3D.reset()]
]){const element=$(id);if(element)element.addEventListener("click",fn);}
function renderVisual3D(){
 if(!visualIsOpen||!visual3D)return;
 const tab=active;let type="slab",values={},wall=null;
 try{
  if(tab==="concrete"||tab==="formwork"){
   type=window.MiiMemberDetail.activeType(state[tab],tab);
   values={...window.MiiMemberDetail.memberStore(state[tab],tab),type};
  }else if(tab==="rebar"){
   values={...window.MiiRebarDetail.current(state.rebar),type:state.rebar.type};type=state.rebar.type;
  }else if(tab==="brick"||tab==="mortar"){
   window.MiiWallMaterials.ensure(state,tab);
   values={...state[tab],type:state[tab].type||tab};
   wall={...state.wallShared};type=tab;
  }else if(tab==="mix"){values={...state.mix};type="mix";}
  visual3D.update({tab,type,values,wall});
 }catch(e){
  const detail=$("visualDetail");if(detail)detail.textContent="3D Preview មានបញ្ហា។ ការគណនានៅធម្មតា។";
 }
}

const saveForms=()=>{try{localStorage.setItem(FORM_KEY,JSON.stringify(state));}catch(e){showToast("មិនអាចរក្សាទុក Input ក្នុង Browser បាន");}};
const saveItems=()=>{try{localStorage.setItem(TABLE_KEY,JSON.stringify(items));}catch(e){showToast("Browser Storage ពេញ ឬមិនអាចសរសេរបាន");}};
function showToast(msg){const t=$("toast");clearTimeout(toastTimeout);t.textContent=msg;t.classList.add("visible");toastTimeout=setTimeout(()=>t.classList.remove("visible"),3200);}
function num(data,key,min=0,max=1e9){const v=Number(data[key]);if(data[key]===""||data[key]===null||!Number.isFinite(v)||v<min||v>max)throw new Error("សូមបញ្ចូលលេខត្រឹមត្រូវសម្រាប់ «"+(labelFor(key)||key)+"»");return v;}
function labelFor(id){const el=document.querySelector('[data-field="'+id+'"]');return el?el.closest(".field")?.querySelector("label")?.textContent||id:id;}
const val=(x,label,defaultVal=1,min=0)=>({name:label,value:fmt(x),unit:""});
const line=(title,qty,unit,detail)=>({title,qty:round(qty),unit,detail});
function fieldSet(){
 const v=state[active],d=cfg[active].defaults;
 if((active==="concrete"||active==="formwork")&&window.MiiMemberDetail)return window.MiiMemberDetail.fields(active,v);
 if(active==="rebar"&&window.MiiRebarDetail)return window.MiiRebarDetail.fields(v);
 if((active==="brick"||active==="mortar")&&window.MiiWallMaterials)return window.MiiWallMaterials.fields(state,active);
 if(active==="mix"&&window.MiiConcreteMix)return window.MiiConcreteMix.fields(v);
 const waste=()=>F("waste","សំណល់ / Waste (%)",d.waste,"%","បន្ថែមភាគរយសម្រាប់ការទិញ");
 if(active==="concrete"){
  const t=v.type,labels=t==="column"?["កម្ពស់សសរ / Height","ទទឹងសសរ / Width","ជម្រៅសសរ / Depth"]:t==="wall"?["បណ្ដោយជញ្ជាំង / Length","កម្រាស់ជញ្ជាំង / Thickness","កម្ពស់ជញ្ជាំង / Height"]:t==="slab"?["បណ្ដោយស្លាប / Length","ទទឹងស្លាប / Width","កម្រាស់ស្លាប / Thickness"]:t==="footing"?["បណ្ដោយគ្រឹះ / Length","ទទឹងគ្រឹះ / Width","កម្រាស់គ្រឹះ / Thickness"]:["ប្រវែងធ្នឹម / Length","ទទឹងធ្នឹម / Width","ជម្រៅធ្នឹម / Depth"];
  return [S("type","ប្រភេទធាតុសំណង់ / Member",typeOpt,true),F("L",labels[0],d.L,"m"),F("W",labels[1],d.W,"m"),F("H",labels[2],d.H,"m"),F("qty","ចំនួនធាតុ / Number",d.qty,"No."),waste()];
 }
 if(active==="rebar"){
  return [S("mode","របៀបគណនា / Method",[["count","បញ្ចូលចំនួនដែក / By count"],["spacing","គណនាតាមគម្លាត / By spacing"]],true),F("dia","អង្កត់ផ្ចិតដែក / Diameter",d.dia,"mm"),F("len","ប្រវែងដែកមួយសរសៃ / Bar length",d.len,"m"),...(v.mode==="spacing"?[F("span","ទទឹងដែលត្រូវដាក់ដែក / Distribution span",d.span,"m"),F("spacing","គម្លាតអតិបរមា / Max spacing",d.spacing,"mm"),F("cover","Concrete cover ម្ខាង",d.cover,"mm")]:[F("count","ចំនួនសរសៃដែក / Number of bars",d.count,"No.")]),F("extra","ប្រវែងបន្ថែមក្នុងមួយសរសៃ / Lap + anchorage",d.extra,"m"),waste()];
 }
 if(active==="formwork"){
  const t=v.type;const labs=t==="column"?["កម្ពស់ / Height","ទទឹង / Width","ជម្រៅ / Depth"]:t==="slab"?["បណ្ដោយ / Length","ទទឹង / Width","កម្រាស់ / Thickness"]:t==="wall"?["បណ្ដោយ / Length","ទទឹង (មិនប្រើ)","កម្ពស់ / Height"]:t==="footing"?["បណ្ដោយ / Length","ទទឹង / Width","កម្រាស់ / Thickness"]:["ប្រវែង / Length","ទទឹង / Width","ជម្រៅ / Depth"];
  return [S("type","ប្រភេទពុម្ព / Member",typeOpt,true),F("L",labs[0],d.L,"m"),...(t==="wall"?[]:[F("W",labs[1],d.W,"m")]),F("H",labs[2],d.H,"m"),...(t==="beam"?[F("slab","កម្រាស់ស្លាបដែលភ្ជាប់ / Slab thickness",d.slab,"m","កាត់ចេញពីផ្នែកចំហៀងធ្នឹម")]:[]),...(t==="slab"?[F("edge","ប្រវែងគែមដែលត្រូវដាក់ពុម្ព / Edge length",d.edge,"m")]:[]),...(t==="wall"?[S("faces","ចំនួនផ្ទៃជញ្ជាំងដាក់ពុម្ព",[["1","១ ផ្ទៃ"],["2","២ ផ្ទៃ"]])]:[]),F("qty","ចំនួនធាតុ / Number",d.qty,"No."),waste()];
 }
 if(active==="mix"){
  return [F("volume","បរិមាណបេតុង / Concrete volume",d.volume,"m³"),F("cement","ស៊ីម៉ង់ / Ratio",d.cement,"part"),F("sand","ខ្សាច់ / Ratio",d.sand,"part"),F("stone","ថ្ម / Ratio",d.stone,"part"),F("dry","មេគុណមាឌស្ងួត / Dry volume factor",d.dry,"×"),F("density","ដង់ស៊ីតេស៊ីម៉ង់ / Bulk density",d.density,"kg/m³"),F("bag","ទម្ងន់មួយបាវ / Bag weight",d.bag,"kg"),waste()];
 }
 if(active==="mortar"){
  return [S("mode","គណនាតាម / Calculate by",[["plaster","ផ្ទៃបូក / Plaster area"],["volume","មាឌបាយអ / Wet volume"]],true),...(v.mode==="plaster"?[F("area","ផ្ទៃបូកសរុប / Plaster area",d.area,"m²"),F("thick","កម្រាស់បូក / Thickness",d.thick,"mm")]:[F("volume","មាឌបាយអ / Wet mortar",d.volume,"m³")]),F("cement","ស៊ីម៉ង់ / Ratio",d.cement,"part"),F("sand","ខ្សាច់ / Ratio",d.sand,"part"),F("dry","មេគុណមាឌស្ងួត / Dry factor",d.dry,"×"),F("density","ដង់ស៊ីតេស៊ីម៉ង់ / Bulk density",d.density,"kg/m³"),F("bag","ទម្ងន់មួយបាវ / Bag weight",d.bag,"kg"),waste()];
 }
 return [F("L","ប្រវែងជញ្ជាំង / Length",d.L,"m"),F("H","កម្ពស់ជញ្ជាំង / Height",d.H,"m"),F("open","សរុបផ្ទៃរន្ធទ្វារ និងបង្អួច / Openings",d.open,"m²"),F("brickL","បណ្ដោយឥដ្ឋ / Brick length",d.brickL,"mm"),F("brickH","កម្ពស់ឥដ្ឋ / Brick height",d.brickH,"mm"),F("brickT","កម្រាស់ឥដ្ឋ / Brick thickness",d.brickT,"mm"),F("joint","កម្រាស់បាយអ / Joint",d.joint,"mm"),F("leaves","ចំនួនស្រទាប់ឥដ្ឋ / Leaves",d.leaves,"No."),waste()];
}
function renderFields(){
 const v=state[active], fields=fieldSet();
 // Keep calculations unchanged; present only everyday dimensions and quantities.
 // Technical coefficients remain editable when explicitly requested.
 const technical={
  concrete:new Set(["waste","overlap","slabThickness","topDeduct"]),
  formwork:new Set(["waste","slabOverlap","slabThickness"]),
  rebar:new Set(["waste","cover","mainExtra","tieHook","extraMain","extraDist","vertExtra","horizExtra","helixExtra","helixHook","extra"]),
  brick:new Set(["dry","density","bag","cement","sand","joint","brickWaste","mortarWaste","brickL","brickH","brickT","wallT"]),
  mortar:new Set(["dry","density","bag","cement","sand","waste"]),
  mix:new Set(["wc","waterPerM3","bag","waste","sandShare","airPercent","sandMoisture","stoneMoisture","cementSg","sandSg","stoneSg","sandBulk","stoneBulk"])
 };
 const complex=technical[active]||new Set();
 const simplified=fields.map(f=>({
  ...f,advanced:!!f.advanced||complex.has(f.id)&&!(active==="brick"&&state.brick?.type==="custom"&&["brickL","brickH","brickT","wallT"].includes(f.id))
 }));
 const member=(active==="concrete"||active==="formwork")&&window.MiiMemberDetail;
 const rebar=active==="rebar"&&window.MiiRebarDetail;
 const masonry=(active==="brick"||active==="mortar")&&window.MiiWallMaterials;
 $("fields").replaceChildren();
 const advancedPanel=simplified.some(f=>f.advanced)?document.createElement("details"):null;
 const advancedGrid=advancedPanel?document.createElement("div"):null;
 if(advancedPanel){
  advancedPanel.className="advanced-parameters";
  advancedGrid.className="advanced-grid";
 }
 simplified.forEach(f=>{
  const model=member&&f.id!=="type"?window.MiiMemberDetail.memberStore(v,active):
    rebar&&f.id!=="type"?window.MiiRebarDetail.current(v):
    masonry?window.MiiWallMaterials.model(state,active,f.id):v;
  const wrap=document.createElement("div");wrap.className="field"+(f.wide?" wide":"");
  const label=document.createElement("label");label.htmlFor="fld_"+f.id;label.textContent=f.label;wrap.appendChild(label);
  const input=document.createElement(f.type==="select"?"select":"input");
  input.id="fld_"+f.id;input.dataset.field=f.id;
  if(f.type==="select"){
   for(const [value,name] of f.opts){const op=document.createElement("option");op.value=value;op.textContent=name;input.appendChild(op);}
   input.value=String(model[f.id]??f.opts[0][0]);
   input.addEventListener("change",()=>{
    if(active==="mix"&&f.id==="grade"&&window.MiiConcreteMix)window.MiiConcreteMix.setGrade(model,input.value);
    else model[f.id]=input.value;
    saveForms();renderFields();loadNote();calculate();renderVisual3D();
   });
   wrap.appendChild(input);
  }else{
   input.type="number";input.step="any";input.min="0";input.inputMode="decimal";input.required=true;input.value=model[f.id]??f.default;
   input.addEventListener("input",()=>{model[f.id]=input.value;saveForms();calculate();});
   input.addEventListener("change",renderVisual3D);
   if(f.unit){
    const inputWrap=document.createElement("div");inputWrap.className="field-unit-wrap";
    const suffix=document.createElement("span");suffix.className="field-unit";suffix.textContent=f.unit;
    inputWrap.append(input,suffix);wrap.appendChild(inputWrap);
   }else wrap.appendChild(input);
  }
  if(f.help){const hint=document.createElement("small");hint.textContent=f.help;wrap.appendChild(hint);}
  (advancedPanel&&f.advanced?advancedGrid:$("fields")).appendChild(wrap);
 });
 if(advancedPanel){
  const toggle=document.createElement("summary");
  toggle.textContent="⚙ ការកំណត់បច្ចេកទេស (សម្រាប់អ្នកជំនាញប៉ុណ្ណោះ)";
  advancedPanel.append(toggle,advancedGrid);
  $("fields").appendChild(advancedPanel);
 }
}
function noteModel(){
 const v=state[active];
 if((active==="concrete"||active==="formwork")&&window.MiiMemberDetail)return window.MiiMemberDetail.memberStore(v,active);
 if(active==="rebar"&&window.MiiRebarDetail)return window.MiiRebarDetail.current(v);
 return v;
}
function loadNote(){
 const n=noteModel();$("entryNote").value=typeof n.note==="string"?n.note:"";
}
$("entryNote").addEventListener("input",()=>{
 const model=noteModel();model.note=$("entryNote").value;saveForms();
});
function makeResult(title,amount,unit,detail,metrics,formula,lines,mixVolume){
 return {title,amount,unit,detail,metrics,formula,lines,mixVolume};
}
function calculateValue(){
 const v=state[active];
 if((active==="concrete"||active==="formwork")&&window.MiiMemberDetail)return window.MiiMemberDetail.calculate(active,v);
 if(active==="rebar"&&window.MiiRebarDetail)return window.MiiRebarDetail.calculate(v);
 if((active==="brick"||active==="mortar")&&window.MiiWallMaterials)return window.MiiWallMaterials.calculate(state,active);
 if(active==="mix"&&window.MiiConcreteMix)return window.MiiConcreteMix.calculate(v);
 const waste=num(v,"waste",0,100)/100;
 if(active==="concrete"){
  const L=num(v,"L",.00001),W=num(v,"W",.00001),H=num(v,"H",.00001),q=num(v,"qty",1);
  const vol=L*W*H*q,order=vol*(1+waste);
  return makeResult("បរិមាណបេតុងសម្រាប់បញ្ជាទិញ",order,"m³",typeOpt.find(x=>x[0]===v.type)?.[1]||"Concrete",
   [["បរិមាណមុនបន្ថែមសំណល់",vol,"m³"],["បន្ថែម Waste",order-vol,"m³"],["ចំនួនធាតុ",q,"No."]],
   fmt(L)+" × "+fmt(W)+" × "+fmt(H)+" × "+fmt(q)+" = "+fmt(vol)+" m³\nបន្ថែមសំណល់ "+fmt(waste*100)+"% ⇒ "+fmt(order)+" m³",
   [line("បេតុង / Concrete",order,"m³",typeOpt.find(x=>x[0]===v.type)?.[1]||"Concrete")],order);
 }
 if(active==="rebar"){
  const dia=num(v,"dia",.1,100),len=num(v,"len",.0001),extra=num(v,"extra",0),l=len+extra;
  let q;
  if(v.mode==="spacing"){const span=num(v,"span",.0001),s=num(v,"spacing",.0001),cover=num(v,"cover",0);const available=span*1000-2*cover;if(available<=0)throw Error("Concrete cover ធំពេក ឬទទឹងមិនគ្រប់");q=Math.ceil(available/s)+1;}
  else q=num(v,"count",1);
  if(q>1e7)throw Error("ចំនួនសរសៃលើសកម្រិតសមរម្យ");
  const unitWeight=dia*dia/162.2,totalLen=l*q,netKg=unitWeight*totalLen,kg=netKg*(1+waste);
  return makeResult("ទម្ងន់ដែកសរុប",kg,"kg","Ø"+fmt(dia)+" mm",
  [["ចំនួនសរសៃ",q,"No."],["ប្រវែងសរុប",totalLen,"m"],["ទម្ងន់/ម៉ែត្រ",unitWeight,"kg/m"],["ទម្ងន់សរុប (តោន)",kg/1000,"t"]],
  "d² ÷ 162.2 = "+fmt(unitWeight)+" kg/m\n("+fmt(len)+" + "+fmt(extra)+") × "+fmt(q)+" × "+fmt(unitWeight)+" × "+fmt(1+waste)+" = "+fmt(kg)+" kg"+(v.mode==="spacing"?"\nចំនួនសរសៃ = ceil((ទទឹង−2×cover)/spacing)+1 = "+fmt(q):""),
  [line("ដែក / Rebar Ø"+fmt(dia)+" mm",kg,"kg",fmt(q)+" bars × "+fmt(l)+" m")]);
 }
 if(active==="formwork"){
  const L=num(v,"L",.00001),H=num(v,"H",.00001),q=num(v,"qty",1),t=v.type;let area=0,explain="";
  const W=t==="wall"?0:num(v,"W",.00001);
  if(t==="slab"){const edge=num(v,"edge",0);area=(L*W+edge*H)*q;explain="(L×W + Edge length×Thickness) × Count";}
  else if(t==="beam"){const slab=num(v,"slab",0);if(slab>=H)throw Error("ជម្រៅធ្នឹមត្រូវធំជាងកម្រាស់ស្លាប");area=(W+2*(H-slab))*L*q;explain="(Width + 2×(Depth−Slab Thickness)) × Length × Count";}
  else if(t==="column"){area=2*(W+H)*L*q;explain="2 × (Width + Depth) × Height × Count";}
  else if(t==="footing"){area=2*(L+W)*H*q;explain="2 × (Length + Width) × Depth × Count";}
  else{const faces=Number(v.faces)||2;area=L*H*faces*q;explain="Length × Height × Formed Faces × Count";}
  const qty=area*(1+waste);
  return makeResult("ផ្ទៃពុម្ពសរុប",qty,"m²",typeOpt.find(x=>x[0]===t)?.[1]||"Formwork",
    [["ផ្ទៃប៉ះបេតុងមុន Waste",area,"m²"],["បរិមាណសំណល់បន្ថែម",qty-area,"m²"],["ចំនួនធាតុ",q,"No."]],
    explain+"\n"+fmt(area)+" × "+fmt(1+waste)+" = "+fmt(qty)+" m²",
    [line("ពុម្ព / Formwork",qty,"m²",typeOpt.find(x=>x[0]===t)?.[1]||"Formwork")]);
 }
 if(active==="mix"){
  const vol=num(v,"volume",.00001),c=num(v,"cement",.00001),s=num(v,"sand",.00001),a=num(v,"stone",.00001),dry=num(v,"dry",.00001,3),density=num(v,"density",1,3000),bag=num(v,"bag",.00001);
  const dryvol=vol*dry*(1+waste),parts=c+s+a,cementM3=dryvol*c/parts,cementKg=cementM3*density,sand=dryvol*s/parts,stone=dryvol*a/parts,bags=cementKg/bag,buy=Math.ceil(bags-1e-10);
  return makeResult("ស៊ីម៉ង់ត្រូវទិញ (បង្គត់ឡើង)",buy,"បាវ / bags","បេតុង "+fmt(vol)+" m³ · Ratio "+fmt(c)+":"+fmt(s)+":"+fmt(a),
  [["ស៊ីម៉ង់ (ទម្ងន់)",cementKg,"kg"],["ចំនួនបាវគណនា",bags,"bags"],["ខ្សាច់ / Sand",sand,"m³"],["ថ្ម / Aggregate",stone,"m³"],["បរិមាណស្ងួត (រួម Waste)",dryvol,"m³"]],
  "មាឌស្ងួត = "+fmt(vol)+" × "+fmt(dry)+" × "+fmt(1+waste)+" = "+fmt(dryvol)+" m³\nចំណែកសម្ភារៈ = សរុប "+fmt(parts)+" parts; ស៊ីម៉ង់ = "+fmt(cementM3)+" m³ × "+fmt(density)+" kg/m³\nចំនួនបាវ = ceil("+fmt(cementKg)+" ÷ "+fmt(bag)+") = "+fmt(buy),
  [line("ស៊ីម៉ង់ / Cement",buy,"bags",fmt(bag)+" kg/bag; Mix "+fmt(c)+":"+fmt(s)+":"+fmt(a)),line("ខ្សាច់ / Sand",sand,"m³","Concrete "+fmt(vol)+" m³"),line("ថ្ម / Aggregate",stone,"m³","Concrete "+fmt(vol)+" m³")]);
 }
 if(active==="mortar"){
  const wet=v.mode==="plaster"?(num(v,"area",.00001)*num(v,"thick",.00001)/1000):num(v,"volume",.00001);
  const c=num(v,"cement",.00001),s=num(v,"sand",.00001),dry=num(v,"dry",.00001,3),density=num(v,"density",1,3000),bag=num(v,"bag",.00001),dryvol=wet*dry*(1+waste),cementM3=dryvol*c/(c+s),cementKg=cementM3*density,sand=dryvol*s/(c+s),bags=cementKg/bag,buy=Math.ceil(bags-1e-10);
  return makeResult("ស៊ីម៉ង់សម្រាប់បាយអ (បង្គត់ឡើង)",buy,"បាវ / bags","Mortar "+fmt(wet)+" m³ · Ratio "+fmt(c)+":"+fmt(s),
  [["បាយអសើម / Wet mortar",wet,"m³"],["ស៊ីម៉ង់ (ទម្ងន់)",cementKg,"kg"],["ចំនួនបាវគណនា",bags,"bags"],["ខ្សាច់ / Sand",sand,"m³"]],
  "Wet mortar = "+(v.mode==="plaster"?"Area × Thickness (mm) ÷ 1000":"បរិមាណបាយអបានបញ្ចូល")+" = "+fmt(wet)+" m³\nDry volume = "+fmt(wet)+" × "+fmt(dry)+" × "+fmt(1+waste)+" = "+fmt(dryvol)+" m³\nCement : Sand = "+fmt(c)+":"+fmt(s),
  [line("ស៊ីម៉ង់សម្រាប់បាយអ",buy,"bags",fmt(bag)+" kg/bag; "+fmt(c)+":"+fmt(s)),line("ខ្សាច់សម្រាប់បាយអ",sand,"m³","Wet mortar "+fmt(wet)+" m³")]);
 }
 const L=num(v,"L",.00001),H=num(v,"H",.00001),opening=num(v,"open",0),bl=num(v,"brickL",.1,1000)/1000,bh=num(v,"brickH",.1,1000)/1000,bt=num(v,"brickT",.1,1000)/1000,j=num(v,"joint",0,100)/1000,leaves=num(v,"leaves",1,20);
 const gross=L*H;if(opening>=gross)throw Error("ផ្ទៃរន្ធទ្វារ/បង្អួចត្រូវតូចជាងផ្ទៃជញ្ជាំង");
 const net=gross-opening,oneArea=(bl+j)*(bh+j),noWaste=net/oneArea*leaves,bricks=Math.ceil(noWaste*(1+waste)-1e-10),netWallVol=net*bt*leaves,brickVol=noWaste*bl*bh*bt,mortar=Math.max(0,netWallVol-brickVol);
 return makeResult("ចំនួនឥដ្ឋត្រូវទិញ",bricks,"ដុំ / pcs","ទំហំ "+fmt(bl*1000,0)+"×"+fmt(bh*1000,0)+"×"+fmt(bt*1000,0)+" mm",
 [["ផ្ទៃជញ្ជាំងសុទ្ធ",net,"m²"],["ឥដ្ឋមុន Waste",noWaste,"pcs"],["មាឌជញ្ជាំង",netWallVol,"m³"],["បាយអសើមប៉ាន់ស្មាន",mortar,"m³"]],
 "ផ្ទៃសុទ្ធ = "+fmt(L)+"×"+fmt(H)+" − "+fmt(opening)+" = "+fmt(net)+" m²\nចំនួនឥដ្ឋ = ceil(ផ្ទៃសុទ្ធ ÷ ((ប្រវែង+Joint)×(កម្ពស់+Joint)) × Leaves × "+fmt(1+waste)+")\nបាយអ≈មាឌជញ្ជាំង − មាឌឥដ្ឋ (មិនបន្ថែម Waste)",
 [line("ឥដ្ឋ / Bricks",bricks,"pcs",fmt(net)+" m²; "+fmt(leaves)+" leaves"),line("បាយអសើមសម្រាប់ជញ្ជាំង",mortar,"m³","Masonry "+fmt(net)+" m²")]);
}
function calculate(){
 const title=cfg[active];
 const detail=(active==="concrete"||active==="formwork")&&window.MiiMemberDetail?window.MiiMemberDetail.info(active,state[active]):
 (active==="rebar"&&window.MiiRebarDetail)?window.MiiRebarDetail.info(state[active]):
 ((active==="brick"||active==="mortar")&&window.MiiWallMaterials)?window.MiiWallMaterials.info(active):
 (active==="mix"&&window.MiiConcreteMix)?window.MiiConcreteMix.info:title;
 const simpleHelp={
  concrete:"បំពេញទំហំ និងចំនួនតាមប្លង់សំណង់។ លទ្ធផលជាបរិមាណប៉ាន់ស្មាន សូមផ្ទៀងផ្ទាត់ជាមួយប្លង់ពិត។",
  rebar:"បំពេញទំហំដែក និងចំនួនតាមប្លង់។ លទ្ធផលជាបរិមាណប៉ាន់ស្មាន សូមផ្ទៀងផ្ទាត់តារាងកាត់ដែក (BBS)។",
  formwork:"បំពេញទំហំ និងជ្រើសផ្ទៃដែលត្រូវដាក់ពុម្ព។ លទ្ធផលជាបរិមាណប៉ាន់ស្មាន។",
  brick:"បំពេញទំហំជញ្ជាំង និងជ្រើសប្រភេទឥដ្ឋ។ ប្រព័ន្ធគណនាចំនួនឥដ្ឋ ស៊ីម៉ង់ និងខ្សាច់ប៉ាន់ស្មាន។",
  mortar:"បំពេញប្រវែង កម្ពស់ កម្រាស់បូក និងចំនួនខាងបូក។ ប្រព័ន្ធគណនាស៊ីម៉ង់ និងខ្សាច់ប៉ាន់ស្មាន។",
  mix:"ជ្រើសបរិមាណ និងកម្លាំងបេតុង។ លទ្ធផលគ្រាន់តែជាប៉ាន់ស្មាន មិនមែនជាការធានាកម្លាំងបេតុងទេ។"
 };
 $("calcTitle").textContent=detail.title;
 $("calcIntro").textContent=active==="brick"||active==="mortar"?"បំពេញទំហំ និងជ្រើសប្រភេទការងារ":detail.intro;
 $("calcNote").textContent=simpleHelp[active]||detail.note;
 const warning=$("formWarning");
 try{
  const result=calculateValue();
  if(!Number.isFinite(result.amount)||result.amount<0||result.amount>1e12)throw new Error("បរិមាណធំពេក សូមពិនិត្យទំហំ/ឯកតាឡើងវិញ");
  current=result;warning.hidden=true;
  const summary=$("summary");summary.replaceChildren();
  const caption=document.createElement("div");caption.className="caption";caption.textContent=result.title;
  const number=document.createElement("div");number.className="number";number.append(document.createTextNode(fmt(result.amount)));
  const unit=document.createElement("span");unit.textContent=result.unit;number.appendChild(unit);
  const subtitle=document.createElement("div");subtitle.className="subvalue";subtitle.textContent=result.detail;
  summary.append(caption,number,subtitle);
  const metrics=$("breakdown");metrics.replaceChildren();
  const displayMetrics=active==="mix"?result.metrics.filter(([name])=>
    /Cement|Sand to Batch|Aggregate to Batch|Water to Add|ស៊ីម៉ង់ត្រូវទិញ|Loose/.test(name)
  ):result.metrics;
  for(const [name,value,unitText] of displayMetrics){
   const row=document.createElement("div");row.className="metric";const a=document.createElement("div");a.className="name";a.textContent=name;const b=document.createElement("div");b.className="value";b.textContent=fmt(value);
   const units=document.createElement("small");units.textContent=" "+unitText;b.appendChild(units);row.append(a,b);metrics.appendChild(row);
  }
  $("formulaText").textContent="";
  $("addItem").disabled=false;$("copyResult").disabled=false;$("useForMix").hidden=!(active==="concrete");
  $("useForPlaster").hidden=active!=="brick";
 }catch(e){
  current=null;warning.textContent=e.message||"សូមពិនិត្យទិន្នន័យ";warning.hidden=false;
  $("summary").replaceChildren();$("breakdown").replaceChildren();$("formulaText").textContent="—";
  $("addItem").disabled=true;$("copyResult").disabled=true;$("useForMix").hidden=true;
  $("useForPlaster").hidden=true;
 }
}
function switchTab(tab){
 if(!cfg[tab])return;
 active=tab;document.body.dataset.currentCalculator=tab;document.querySelectorAll("#tabs [data-tab]").forEach(x=>{const selected=x.dataset.tab===tab;x.classList.toggle("active",selected);x.setAttribute("aria-pressed",String(selected));});
 renderFields();loadNote();calculate();renderTable();renderVisual3D();
}
document.querySelectorAll("#tabs [data-tab]").forEach(btn=>btn.addEventListener("click",()=>switchTab(btn.dataset.tab)));
$("resetFields").addEventListener("click",()=>{
 if((active==="concrete"||active==="formwork")&&window.MiiMemberDetail){
  const type=window.MiiMemberDetail.activeType(state[active],active);
  if(!state[active].members)state[active].members={};
  state[active].members[type]={...window.MiiMemberDetail.defaults[active][type]};
 }else if(active==="rebar"&&window.MiiRebarDetail){
  const type=state.rebar.type||"column";
  state.rebar.members=state.rebar.members||{};
  state.rebar.members[type]={...window.MiiRebarDetail.defaults[type]};
 }else if(active==="mix"&&window.MiiConcreteMix){
  const savedNote=typeof state.mix.note==="string"?state.mix.note:"";
  state.mix={...window.MiiConcreteMix.defaults,note:savedNote};
 }else if((active==="brick"||active==="mortar")&&window.MiiWallMaterials){
  const mod=window.MiiWallMaterials;
  const savedNote=typeof state[active].note==="string"?state[active].note:"";
  state[active]={...JSON.parse(JSON.stringify(mod.defaults[active])),note:savedNote};
  state.wallShared={length:10,height:3,openings:2,number:1};
  mod.ensure(state,active);
 }else state[active]={...cfg[active].defaults};
 saveForms();renderFields();loadNote();calculate();renderVisual3D();showToast("បានកំណត់តម្លៃគំរូឡើងវិញ");
});
$("useForPlaster").addEventListener("click",()=>{
 if(active!=="brick"||!current)return;
 saveForms();switchTab("mortar");$("fields").scrollIntoView({behavior:"smooth",block:"nearest"});
 showToast("យកទំហំជញ្ជាំងដូចគ្នាមកគណនាការងារបូក");
});
$("useForMix").addEventListener("click",()=>{if(!current||!Number.isFinite(current.mixVolume))return;state.mix.volume=round(current.mixVolume,5);saveForms();switchTab("mix");$("fields").scrollIntoView({behavior:"smooth",block:"nearest"});});
function resultText(){
 if(!current)return "";
 const metrics=active==="mix"?current.metrics.filter(([name])=>
  /Cement|Sand to Batch|Aggregate to Batch|Water to Add|ស៊ីម៉ង់ត្រូវទិញ|Loose/.test(name)
 ):current.metrics;
 return cfg[active].title+"\n"+current.title+": "+fmt(current.amount)+" "+current.unit+"\n"+
 metrics.map(m=>m[0]+": "+fmt(m[1])+" "+m[2]).join("\n")+
 "";
}
$("copyResult").addEventListener("click",async()=>{if(!current)return;const txt=resultText();try{if(!navigator.clipboard||!navigator.clipboard.writeText)throw Error("Clipboard unavailable");await navigator.clipboard.writeText(txt);showToast("ចម្លងលទ្ធផលរួចរាល់");}catch(e){window.prompt("ចម្លងអត្ថបទខាងក្រោម",txt);}});
/* Each calculator has its own takeoff table. Stored legacy entries without
 * a category are assigned by their saved title at display/export time,
 * without deleting or rewriting existing browser records. */
const GROUPS=window.MiiTakeoffGroups;
function takeoffRows(category){
 return GROUPS.partition(items)[category]||[];
}
function makeTextNode(tag,text,className){
 const el=document.createElement(tag);
 el.textContent=String(text);
 if(className)el.className=className;
 return el;
}
function renderTable(focusCategory=""){
 const container=$("takeoffGroups");
 const categories=GROUPS.partition(items);
 container.replaceChildren();
 $("entryCount").textContent=String(categories[active]?.length||0);
 const currentCategory=GROUPS.categories.find(c=>c.key===active);
 if(!currentCategory)return;
 for(const c of [currentCategory]){
  const entries=categories[c.key];
  const section=document.createElement("details");
  section.className="takeoff-group";
  section.dataset.category=c.key;
  section.open=true;
  const heading=document.createElement("summary");
  heading.className="takeoff-group-heading";
  const left=document.createElement("span");left.className="group-name";
  left.append(makeTextNode("span",c.name,"group-label"),makeTextNode("span",c.english,"group-english"));
  const count=makeTextNode("span",entries.length+" ជួរ / rows","group-count");
  const right=document.createElement("span");right.className="group-summary";
  const totalCategory=["concrete","rebar","formwork"].includes(c.key);
  if(entries.length&&totalCategory){
   const totals=GROUPS.totals(entries);
   right.textContent=totals.map(x=>fmt(x.quantity)+" "+x.unit).join(" · ");
  }else if(entries.length){
   right.textContent="សម្ភារៈ "+entries.length+" មុខ";
  }else{
   right.textContent="មិនទាន់មានទិន្នន័យ";
  }
  heading.append(left,count,right,makeTextNode("span","⌄","group-chevron"));
  section.appendChild(heading);
  const body=document.createElement("div");body.className="takeoff-group-body";
  if(!entries.length){
   body.appendChild(makeTextNode("p","មិនទាន់មានបរិមាណសម្រាប់ "+c.name+" ទេ។ បញ្ចូលទិន្នន័យពីការគណនាខាងលើ ដើម្បីបន្ថែម។","group-empty"));
  }else{
   const actions=document.createElement("div");actions.className="group-actions no-print";
   const exportButton=document.createElement("button");exportButton.type="button";exportButton.className="group-export";
   exportButton.textContent="↓ Export "+c.english+" CSV";
   exportButton.addEventListener("click",()=>exportRows(c.key));
   actions.appendChild(exportButton);body.appendChild(actions);
   const scroll=document.createElement("div");scroll.className="table-scroll";
   const table=document.createElement("table");table.className="group-table";
   const thead=document.createElement("thead"),hr=document.createElement("tr");
   for(const [title,css] of [["#",""],["មុខការងារ / Item",""],["ពណ៌នា / Detail",""],["បរិមាណ / Quantity","right"],["ឯកតា / Unit",""],["សម្គាល់ / Note",""],["លុប","no-print"]]){
    const th=makeTextNode("th",title,css);hr.appendChild(th);
   }
   thead.appendChild(hr);table.appendChild(thead);
   const tbody=document.createElement("tbody");
   entries.forEach((item,i)=>{
    const tr=document.createElement("tr");
    for(const [value,cls] of [[i+1,""],[item.title,""],[item.detail,"detail"],[fmt(item.qty),"right"],[item.unit,""]]){
     tr.appendChild(makeTextNode("td",value??"",cls));
    }
    const noteCell=document.createElement("td");noteCell.className="note-col";
    const noteInput=document.createElement("textarea");noteInput.className="row-note";
    noteInput.rows=2;noteInput.maxLength=1200;noteInput.value=typeof item.note==="string"?item.note:"";
    noteInput.placeholder="ចំណាំ...";
    const notePrint=makeTextNode("span",noteInput.value,"print-only-note");
    noteInput.addEventListener("input",()=>{item.note=noteInput.value;notePrint.textContent=item.note;saveItems();});
    noteCell.append(noteInput,notePrint);tr.appendChild(noteCell);
    const cell=document.createElement("td");cell.className="no-print";
    const del=document.createElement("button");del.className="del";del.type="button";
    del.textContent="×";del.title="លុបចេញពីតារាង "+c.name;del.setAttribute("aria-label","លុប "+item.title);
    del.addEventListener("click",()=>{
      const index=items.indexOf(item);
      if(index<0)return;
      items.splice(index,1);saveItems();renderTable(c.key);
      showToast("បានលុបទិន្នន័យចេញពីតារាង "+c.name);
    });
    cell.appendChild(del);tr.appendChild(cell);tbody.appendChild(tr);
   });
   table.appendChild(tbody);
   if(totalCategory){
    const sums=GROUPS.totals(entries);
    if(sums.length){
     const foot=document.createElement("tfoot"),fr=document.createElement("tr");
     const name=makeTextNode("td","សរុប / Subtotal","subtotal-label");name.colSpan=3;fr.appendChild(name);
     fr.appendChild(makeTextNode("td",sums.map(x=>fmt(x.quantity)).join(" / "),"right subtotal-value"));
     fr.appendChild(makeTextNode("td",sums.map(x=>x.unit).join(" / "),"subtotal-unit"));
     fr.appendChild(makeTextNode("td","","note-col"));
     const last=makeTextNode("td","","no-print");fr.appendChild(last);foot.appendChild(fr);table.appendChild(foot);
    }
   }
   scroll.appendChild(table);body.appendChild(scroll);
  }
  section.appendChild(body);container.appendChild(section);
 }
}
$("addItem").addEventListener("click",()=>{
 if(!current)return;if(items.length+current.lines.length>1000){showToast("បញ្ជីបរិមាណពេញហើយ");return;}
 const stamp=Date.now();
 const userNote=String($("entryNote").value||"").trim().slice(0,1200);
 const added=current.lines.map((x,i)=>({id:stamp+"-"+i,category:active,title:x.title,detail:x.detail,qty:x.qty,unit:x.unit,note:userNote}));
 items.push(...added);saveItems();renderTable(active);showToast("បានបន្ថែម "+added.length+" ជួរទៅតារាង "+cfg[active].title);
});
$("clearItems").addEventListener("click",()=>{
 const records=takeoffRows(active);
 if(!records.length){showToast("តារាងនេះមិនមានទិន្នន័យទេ");return;}
 const label=GROUPS.categories.find(c=>c.key===active)?.name||active;
 if(!confirm("លុបទិន្នន័យតារាង «"+label+"» ចំនួន "+records.length+" ជួរមែនទេ? តារាងប្រភេទផ្សេងនឹងមិនត្រូវលុបទេ។"))return;
 const category=active;
 items=items.filter(item=>GROUPS.category(item)!==category);
 saveItems();renderTable();showToast("បានលុបតារាង "+label+" រួចហើយ");
});
function csvSafe(value){
 let s=String(value??"");
 if(/^[\s]*[=+@-]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
}
function exportRows(onlyCategory=""){
 const groups=GROUPS.partition(items);
 const rows=[["Category / ប្រភេទ","No.","Item / មុខការងារ","Detail / ពណ៌នា","Quantity / បរិមាណ","Unit / ឯកតា","Note / សម្គាល់"]];
 for(const category of GROUPS.categories){
  if(onlyCategory&&category.key!==onlyCategory)continue;
  const records=groups[category.key];
  for(let i=0;i<records.length;i++){
   const x=records[i];
   rows.push([category.name+" / "+category.english,i+1,x.title,x.detail,x.qty,x.unit,x.note||""]);
  }
 }
 if(rows.length===1){showToast("មិនមានទិន្នន័យសម្រាប់ Export");return;}
 const csv="\uFEFF"+rows.map(row=>row.map(csvSafe).join(",")).join("\r\n");
 const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="MiiMama-Quantity-Takeoff"+(onlyCategory?"-"+onlyCategory:"-All")+".csv";
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 showToast("បានទាញយក CSV ដែលរៀបចំតាមប្រភេទការងារ");
}
$("exportCsv").addEventListener("click",()=>exportRows(active));
let manualPdfUrl=null;
function closePdfSavePanel(){
 const panel=$("pdfSavePanel");if(panel)panel.hidden=true;
 if(manualPdfUrl){URL.revokeObjectURL(manualPdfUrl);manualPdfUrl=null;}
}
if($("pdfSaveClose"))$("pdfSaveClose").addEventListener("click",closePdfSavePanel);
$("printTakeoff").addEventListener("click",async()=>{
 const rows=takeoffRows(active);
 if(!rows.length){showToast("សូមបញ្ចូលបរិមាណក្នុងតារាងនេះជាមុន");return;}
 const button=$("printTakeoff"),label=button.textContent;
 button.disabled=true;button.textContent="កំពុងរៀបចំ PDF...";
 try{
  if(!window.MiiTakeoffPDF)throw new Error("មុខងារ PDF មិនទាន់បាន Load។ សូម Refresh ម្តងទៀត");
  const category=GROUPS.categories.find(x=>x.key===active);
  // File sharing is triggered directly from this button click and does not
  // require a print driver, browser PDF print menu or network upload.
  const result=await window.MiiTakeoffPDF.saveToDevice(
   rows,category?category.name+" / "+category.english:cfg[active].title,active);
  if(result.method==="manual"){
   closePdfSavePanel();
   manualPdfUrl=result.url;
   const link=$("pdfManualLink");
   link.href=result.url;link.download=result.filename;
   $("pdfSavePanel").hidden=false;
   $("pdfSavePanel").scrollIntoView({behavior:"smooth",block:"nearest"});
   showToast("បានរៀបចំ PDF រួច។ សូមចុច Save to Files");
  }else if(result.method==="share"){
   showToast("បានបើក Share — សូមជ្រើស Save to Files ដើម្បីរក្សាទុក PDF");
  }else if(result.method==="download"){
   showToast("បានទាញយក "+result.filename);
  }
 }catch(err){
  showToast("ទាញយក PDF មិនបាន៖ "+(err.message||"សូមសាកល្បងម្ដងទៀត"));
 }finally{button.disabled=false;button.textContent=label;}
});
switchTab(active);
})();