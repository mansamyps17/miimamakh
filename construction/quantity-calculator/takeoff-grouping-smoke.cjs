"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const directory=__dirname;
const src=fs.readFileSync(path.join(directory,"takeoff-groups.js"),"utf8");
const app=fs.readFileSync(path.join(directory,"app.js"),"utf8");
const html=fs.readFileSync(path.join(directory,"index.html"),"utf8");
const context={};
vm.createContext(context);
vm.runInContext(src,context,{timeout:3000,filename:"takeoff-groups.js"});
const G=context.MiiTakeoffGroups;
assert(G,"grouping module loaded");
assert.equal(G.categories.length,7);
const entries=[
 {title:"បេតុង / Concrete — ប្លង់សេ",qty:2.4,unit:"m³"},
 {title:"ដែក / Rebar Ø12 mm",qty:250,unit:"kg"},
 {title:"ពុម្ព / Formwork — ធ្នឹម",qty:12.25,unit:"m²"},
 {title:"ស៊ីម៉ង់ / Cement",qty:13,unit:"bags",detail:"50 kg/bag"},
 {title:"ខ្សាច់ / Sand",qty:.88,unit:"m³"},
 {title:"ថ្ម / Aggregate",qty:1.76,unit:"m³"},
 {title:"ស៊ីម៉ង់សម្រាប់បាយអ",qty:3,unit:"bags"},
 {title:"ឥដ្ឋ / Bricks",qty:1470,unit:"pcs"},
 {title:"បាយអសើមសម្រាប់ជញ្ជាំង",qty:.42,unit:"m³"},
 {title:"ដំណើរការចាស់មិនស្គាល់",qty:7,unit:"pcs"}
];
const grouped=G.partition(entries);
assert.equal(grouped.concrete.length,1);
assert.equal(grouped.rebar.length,1);
assert.equal(grouped.formwork.length,1);
assert.equal(grouped.mix.length,3);
assert.equal(grouped.mortar.length,1);
assert.equal(grouped.brick.length,2);
assert.equal(grouped.other.length,1);
assert.equal(Object.values(grouped).reduce((s,rows)=>s+rows.length,0),entries.length,"never discard saved rows");
assert.equal(G.category({title:"ដែក / Rebar",category:"concrete"}),"concrete","explicit current category takes priority");
assert.equal(G.category({title:"Unlabeled legacy row",category:"not-a-category"}),"other","unknown rows are preserved");
assert.equal(G.totals(grouped.mix).length,2,"totals are unit-specific, no kg + m³ mixing");
assert(Math.abs(G.totals([{qty:1.2,unit:"m³"},{qty:3.4,unit:"m³"}])[0].quantity-4.6)<1e-9);
assert(app.includes("category:active"),"new entries are tagged by calculator tab");
assert(app.includes('GROUPS.partition(items)'),"takeoff tables use grouped entries");
assert(app.includes('GROUPS.categories'),"render all category tables");
assert(app.includes('renderTable(c.key)'),"deleting an entry refreshes only its category display");
assert(app.includes('items.indexOf(item)'),"delete by original item reference not grouped index");
assert(app.includes('onlyCategory?'),"category download filename is unique");
assert(html.includes('id="takeoffGroups"'),"group container exists");
assert(html.indexOf('takeoff-groups.js')<html.indexOf('./app.js'),"group helpers load first");
assert(!html.includes('id="items"'),"combined table was removed");
console.log("PASS: grouped takeoff tables, legacy preservation, independent category totals and exports.");
