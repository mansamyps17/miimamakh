"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"app.js"),"utf8");
const patched=source.replace("renderTable();switchTab(active);","globalThis.__quantityTest={cfg,state,calculateValue,setTab:(v)=>{active=v}};");
assert.notEqual(patched,source,"Unable to expose calculator for smoke tests");
const fakeElement={addEventListener(){}};
const sandbox={
 document:{querySelectorAll(){return [];},getElementById(){return fakeElement;}},
 localStorage:{getItem(){return null;},setItem(){}},
 setTimeout(){return 0;},clearTimeout(){},
 window:{},navigator:{}
};
vm.createContext(sandbox);
vm.runInContext(patched,sandbox,{filename:"app.js",timeout:3000});
const {state,calculateValue,setTab}=sandbox.__quantityTest;
function calc(tab,overrides={}){setTab(tab);Object.assign(state[tab],overrides);const res=calculateValue();assert(Number.isFinite(res.amount),tab+" finite result");return res;}
function near(a,b,eps=.0001){assert(Math.abs(a-b)<=eps,"Expected "+a+" ~ "+b);}
near(calc("concrete").amount,6*4*.12*1.03);
near(calc("concrete",{type:"beam",L:5,W:.3,H:.5,qty:2,waste:0}).amount,1.5);
near(calc("rebar").amount,(12*12/162.2)*6*20*1.03);
assert.equal(calc("rebar",{mode:"spacing",span:4,spacing:150,cover:25,waste:0}).metrics[0][1],28);
near(calc("formwork").amount,(.25+2*(.5-.12))*6*1.05);
near(calc("formwork",{type:"column",L:3,W:.3,H:.4,qty:2,waste:0}).amount,8.4);
near(calc("formwork",{type:"slab",L:6,W:4,H:.12,edge:0,qty:1,waste:0}).amount,24);
const mix=calc("mix");
assert.equal(mix.amount,7,"Concrete nominal 1:2:4 cement bags");
near(mix.lines[1].qty,.44);near(mix.lines[2].qty,.88);
assert.equal(calc("mortar").amount,7);
const bricks=calc("brick",{L:10,H:3,open:2,waste:5});
assert.equal(bricks.amount,1470);
assert.equal(bricks.lines.length,2);
assert.throws(()=>calc("brick",{open:500}),/រន្ធ/);
assert.throws(()=>calc("formwork",{type:"beam",slab:.7,H:.5}),/ស្លាប/);
console.log("Quantity calculator: all 13 smoke checks passed.");
