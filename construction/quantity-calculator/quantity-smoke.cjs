"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const extSource=fs.readFileSync(path.join(__dirname,"member-detail.js"),"utf8");
const source=fs.readFileSync(path.join(__dirname,"app.js"),"utf8");
const patched=source.replace("\nswitchTab(active);\n})();","\nglobalThis.__quantityTest={cfg,state,calculateValue,setTab:(v)=>{active=v}};\n})();");
assert.notEqual(patched,source,"Calculator test hook not available");
const stub={addEventListener(){}};
const sandbox={
 document:{querySelectorAll(){return [];},getElementById(){return stub;},querySelector(){return null}},
 localStorage:{getItem(){return null;},setItem(){}},
 setTimeout(){return 0;},clearTimeout(){},window:{},navigator:{}
};
vm.createContext(sandbox);
vm.runInContext(extSource,sandbox,{filename:"member-detail.js",timeout:3000});
vm.runInContext(fs.readFileSync(path.join(__dirname,"concrete-mix-design.js"),"utf8"),sandbox,{filename:"concrete-mix-design.js",timeout:3000});
vm.runInContext(patched,sandbox,{filename:"app.js",timeout:3000});
const {state,calculateValue,setTab}=sandbox.__quantityTest;
const D=sandbox.window.MiiMemberDetail;
const near=(a,b,eps=1e-5)=>assert(Math.abs(a-b)<eps,"Expected "+a+" ≈ "+b);
const calc=(tab,opts={})=>{setTab(tab);Object.assign(state[tab],opts);const r=calculateValue();assert(Number.isFinite(r.amount));return r;};
const member=(tab,type,updates={})=>{state[tab].type=type;const v=D.memberStore(state[tab],tab);Object.assign(v,updates);return calc(tab);};
const reset=(tab,type)=>{state[tab].type=type;state[tab].members[type]={...D.defaults[tab][type]};};

near(member("concrete","slab").amount,2.9664);
near(member("concrete","column").amount,0.2781);
near(member("concrete","beam").amount,6*0.25*(0.5-0.12)*1.03);
near(member("concrete","footing").amount,2*2*.5*1.03);
near(member("concrete","wall").amount,(10*3-0)*0.2*1.03);
near(member("concrete","pile").amount,Math.PI*(.4*.4)/4*12*1.05);
const stair=member("concrete","stair");
assert(stair.amount>0,"Stair should have a positive, distinct estimate");
near(member("concrete","slab",{openings:2,waste:0}).amount,(24-2)*.12);
near(member("concrete","column",{shape:"round",diameter:400,height:3,topDeduct:0,waste:0}).amount,Math.PI*.4*.4/4*3);
near(member("concrete","footing",{shape:"stepped",pedestalL:.6,pedestalW:.6,pedestalH:.5,waste:0}).amount,2+.6*.6*.5);
// Switching members must not overwrite their independent dimensions.
member("concrete","slab",{length:15});
const col=D.memberStore(state.concrete,"concrete"); // currently slab
state.concrete.type="column";
assert.equal(D.memberStore(state.concrete,"concrete").height,3);
state.concrete.type="slab";
assert.equal(D.memberStore(state.concrete,"concrete").length,15);
assert(D.fields("concrete",state.concrete).some(f=>f.id==="thickness"&&f.unit==="mm"),"Slab thickness must have unit mm");
state.concrete.type="beam";
assert(D.fields("concrete",state.concrete).some(f=>f.id==="slabThickness"&&f.unit==="mm"),"Beam slab overlap input");
near(member("formwork","beam").amount,(0.25+2*(.5-.12))*6*1.05);
near(member("formwork","slab").amount,6*4*1.05);
near(member("formwork","column").amount,2*(.3+.3)*3*1.05);
near(member("formwork","footing").amount,2*(2+2)*.5*1.05);
near(member("formwork","wall").amount,10*3*2*1.05);
near(member("formwork","beam",{sides:"1",bottom:"no",slabOverlap:"full",waste:0}).amount,6*.5);
// If the slab occupies all beam depth, reject rather than producing negative quantities
assert.throws(()=>member("concrete","beam",{overlap:"exclude",depth:120,slabThickness:120}),/ជម្រៅ/);
reset("concrete","beam");
assert.throws(()=>member("concrete","slab",{openings:100}),/រន្ធ/);
reset("concrete","slab");
assert.throws(()=>member("formwork","slab",{openings:100}),/រន្ធ/);
reset("formwork","slab");
assert.throws(()=>member("concrete","column",{number:1.5}),/គត់/);
reset("concrete","column");
// Existing estimators remain available.
near(calc("rebar").amount,(12*12/162.2)*6*20*1.03);
assert.equal(calc("mix").amount,8);
assert.equal(calc("mix").lines.length,4);
assert(calc("mix").metrics.some(x=>x[0].includes("Water to Add")&&x[1]===180));
assert.equal(calc("mortar").amount,7);
assert.equal(calc("brick").amount,1470);
console.log("PASS: 25+ member-specific quantity checks (units, isolation, formulas, invalid inputs, legacy tools).");
