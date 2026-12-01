"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
class El{
 constructor(tag="div"){this.tagName=tag;this.children=[];this.dataset={};this.listeners={};this.value="";this.textContent="";this.className="";this.attributes={};this.hidden=false;this.disabled=false;this.open=false;this.classList={toggle(){},add(){},remove(){}};}
 appendChild(node){this.children.push(node);return node;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=[...nodes];}
 addEventListener(event,fn){(this.listeners[event]||(this.listeners[event]=[])).push(fn);}
 setAttribute(name,value){this.attributes[name]=String(value);}
 querySelectorAll(selector){if(selector==="details")return this.children.filter(c=>c.tagName==="details");return [];}
 scrollIntoView(){}
 click(){this.fire("click");}
 remove(){} // DOM anchor cleanup after CSV export
 fire(event){for(const fn of this.listeners[event]||[])fn();}
}
const ids={};
const get=id=>{if(!ids[id])ids[id]=new El();return ids[id];};
const tabs=["concrete","rebar","formwork","brick","mortar","mix"].map(name=>{const el=new El("button");el.dataset.tab=name;return el;});
const storage=new Map();
storage.set("miimama_construction_takeoff_v1",JSON.stringify([
 {title:"បេតុង / Concrete — Slab",qty:1.2,unit:"m³"},
 {title:"ពុម្ព / Formwork — Beam",qty:3,unit:"m²"}
]));
const createdBlobs=[];
const sandbox={
 window:{addEventListener(){},print(){},prompt(){return ""}},
 document:{
  body:new El("body"),
  createElement(tag){return new El(tag);},
  createTextNode(t){const x=new El("#text");x.textContent=t;return x;},
  getElementById(id){
   if(id.startsWith("fld_")){
    const stack=[...get("fields").children];
    while(stack.length){const item=stack.pop();if(item.id===id)return item;stack.push(...(item.children||[]));}
   }
   return get(id);
  },
  querySelectorAll(selector){
   if(selector==="#tabs [data-tab]")return tabs;
   if(selector==="#takeoffGroups details")return get("takeoffGroups").children.filter(x=>x.tagName==="details");
   return [];
  },
  querySelector(){return null;}
 },
 localStorage:{getItem(key){return storage.get(key)??null;},setItem(key,val){storage.set(key,String(val));}},
 setTimeout(){return 1;},clearTimeout(){},
 navigator:{clipboard:{writeText:async()=>{}}},
 URL:{createObjectURL(blob){createdBlobs.push(blob);return "blob:test";},revokeObjectURL(){}},
 Blob:class Blob{constructor(parts,opt){this.parts=parts;this.type=opt.type;}},
 confirm(){return true;},
 requestAnimationFrame(fn){fn();}
};
vm.createContext(sandbox);
for(const file of ["member-detail.js","takeoff-groups.js","rebar-detail.js","wall-materials.js","concrete-mix-design.js","visual-3d.js","app.js"]){
 vm.runInContext(fs.readFileSync(path.join(__dirname,file),"utf8"),sandbox,{filename:file,timeout:3000});
}
const selected=()=>get("takeoffGroups").children.map(x=>x.dataset.category);
assert.deepEqual(selected(),["concrete"],"Only active concrete table visible at start");
assert.equal(get("entryCount").textContent,"1","Old concrete row loaded without losing old formwork");
get("entryNote").value="Grid A1 — Footing/column note";
get("entryNote").fire("input");
get("addItem").fire("click");
let all=JSON.parse(storage.get("miimama_construction_takeoff_v1"));
assert.equal(all.length,3);
assert.equal(all[2].category,"concrete");
assert.equal(all[2].note,"Grid A1 — Footing/column note");
assert(all[0].title.includes("Concrete"),"Legacy entries retained");
let forms=JSON.parse(storage.get("miimama_construction_qty_forms_v1"));
assert.equal(forms.concrete.members.slab.note,"Grid A1 — Footing/column note");
// Change to round column using the exact dropdown and number input event handlers.
const setSelect=(id,value)=>{const el=sandbox.document.getElementById("fld_"+id);assert(el,"field "+id+" exists");el.value=value;el.fire("change");};
const setNumber=(id,value)=>{const el=sandbox.document.getElementById("fld_"+id);assert(el,"field "+id+" exists");el.value=String(value);el.fire("input");};
setSelect("type","column");
setSelect("shape","round");
assert(sandbox.document.getElementById("fld_diameter"),"Round column exposes diameter field");
setNumber("diameter",500);
forms=JSON.parse(storage.get("miimama_construction_qty_forms_v1"));
assert.equal(forms.concrete.members.column.shape,"round");
assert.equal(forms.concrete.members.column.diameter,"500","Input edits survive object rerenders");
tabs.find(t=>t.dataset.tab==="rebar").fire("click");
assert.deepEqual(selected(),["rebar"],"Only steel table visible after switching");
assert.equal(get("entryCount").textContent,"0");
get("addItem").fire("click");
all=JSON.parse(storage.get("miimama_construction_takeoff_v1"));
assert(all.some(x=>x.category==="rebar"));
assert(all.some(x=>x.title.includes("Concrete")),"Switching tabs preserves concrete history");
tabs.find(t=>t.dataset.tab==="brick").fire("click");
assert.deepEqual(selected(),["brick"]);
setNumber("length",16);
assert(get("entryCount").textContent==="0");
tabs.find(t=>t.dataset.tab==="mortar").fire("click");
assert.deepEqual(selected(),["mortar"]);
assert.equal(Number(sandbox.document.getElementById("fld_length").value),16,"Wall length is shared with plastering");
tabs.find(t=>t.dataset.tab==="concrete").fire("click");
assert.equal(get("entryNote").value,"","A different member must not inherit unrelated note");
tabs.find(t=>t.dataset.tab==="rebar").fire("click");
get("exportCsv").fire("click");
assert(createdBlobs.length>0,"CSV export generated");
const csv=createdBlobs.at(-1).parts.join("");
assert(csv.startsWith("\uFEFF"),"Excel-readable CSV BOM");
assert(csv.includes("Note / សម្គាល់"));
assert(csv.includes("ដែក"));
assert(!csv.includes("Concrete — Slab"),"Export only selected steel category");
get("clearItems").fire("click");
all=JSON.parse(storage.get("miimama_construction_takeoff_v1"));
assert(!all.some(x=>x.category==="rebar"),"Clear button deletes only active category");
assert(all.some(x=>x.title.includes("Concrete")),"Clearing steel preserves concrete");
assert(all.some(x=>x.title.includes("Formwork")),"Clearing steel preserves formwork");
tabs.find(t=>t.dataset.tab==="mix").fire("click");
assert.deepEqual(selected(),["mix"],"Mix shows only its separate takeoff list");
setSelect("grade","C30");
let mixForms=JSON.parse(storage.get("miimama_construction_qty_forms_v1"));
assert.equal(mixForms.mix.wc,.48,"Grade C30 applies sample water-cement ratio");
setSelect("grade","C35");
mixForms=JSON.parse(storage.get("miimama_construction_qty_forms_v1"));
assert.equal(mixForms.mix.wc,.44,"Grade change adjusts preliminary ratio");
assert(get("fields").children.some(x=>x.className==="advanced-parameters"),"Moisture and SG input fields collapsed into advanced options");
setNumber("volume",1);
get("entryNote").value="C35 target, trial mix required";
get("entryNote").fire("input");
get("addItem").fire("click");
all=JSON.parse(storage.get("miimama_construction_takeoff_v1"));
const mix=all.filter(x=>x.category==="mix");
assert.equal(mix.length,4,"Cement, sand, stone and water must each create a takeoff row");
assert(mix.every(x=>x.note==="C35 target, trial mix required"));
assert(mix.some(x=>x.unit==="L"&&x.title.includes("Water")),"Explicit water quantity required");
assert.equal(get("entryCount").textContent,"4","Only selected mix rows counted");
tabs.find(t=>t.dataset.tab==="concrete").fire("click");
assert.deepEqual(selected(),["concrete"],"Concrete tab must never show mix table");
assert(sandbox.window.Mii3DPreview&&typeof sandbox.window.Mii3DPreview.scene==="function","3D renderer should load before calculator");
const previewIds=["visualCanvas","visualName","visualDetail","visualLegend","visualLeft","visualRight","visualMinus","visualPlus","visualReset","visualContent","toggleVisual3D"];
assert.equal(get("visualContent").hidden,false,"DOM mock starts unhidden before JS sets default");
assert.equal((get("toggleVisual3D").listeners.click||[]).length,1,"3D preview should be opt-in only");
get("toggleVisual3D").fire("click");
assert.equal(get("visualContent").hidden,false,"First user click expands 3D preview");
assert.equal(get("toggleVisual3D").attributes["aria-expanded"],"true");
get("toggleVisual3D").fire("click");
assert.equal(get("visualContent").hidden,true,"Second click hides 3D and frees calculator workspace");
assert(previewIds.every(id=>get(id)),"All 3D viewer elements mounted");
for(const id of ["visualLeft","visualRight","visualMinus","visualPlus","visualReset"]){
 assert((get(id).listeners.click||[]).length===1,id+" viewer button must be functional");
 get(id).fire("click");
}
console.log("PASS: interactive tab-only takeoff, notes, circular inputs, mix and live 3D viewer controls.");
