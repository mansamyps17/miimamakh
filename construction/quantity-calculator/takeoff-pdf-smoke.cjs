"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const draw=[];
let downloads=0,objectURLs=0;
const ctx={
 font:"",fillStyle:"",strokeStyle:"",lineWidth:1,textBaseline:"top",
 fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},
 fillText(text){draw.push(String(text));},
 measureText(s){return {width:Array.from(String(s)).length*9};}
};
const fakeJPEG=Buffer.from([0xff,0xd8,0xff,0xe0,0x00,0x10,0x4a,0x46,0x49,0x46,0x00,0x01,0xff,0xd9]).toString("base64");
const canvas={width:0,height:0,getContext(){return ctx;},toDataURL(){return "data:image/jpeg;base64,"+fakeJPEG;}};
const button={href:"",download:"",style:{},click(){downloads++;},remove(){}};
const root={document:{createElement(tag){return tag==="canvas"?canvas:button;},body:{appendChild(){} }}};
const context={window:root,TextEncoder,Uint8Array,Intl,Date,Blob,URL:{createObjectURL(){objectURLs++;return "blob:fixture";},revokeObjectURL(){}},atob(b){return Buffer.from(b,"base64").toString("binary")},setTimeout(){}};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname,"takeoff-pdf.js"),"utf8"),context,{timeout:3000,filename:"takeoff-pdf.js"});
const exporter=root.MiiTakeoffPDF;
assert(exporter,"PDF module loads");
const rows=[
 {title:"ដែកសសរ / Column Main",detail:"Cage Ø16 mm",qty:53.471,unit:"kg",note:"Grid A1 - ជាន់ទី 2"},
 {title:"ពុម្ពធ្នឹម / Beam Formwork",detail:"Length 5.5m",qty:22.39,unit:"m²",note:""},
 {title:"ការងាររៀបឥដ្ឋ 10",detail:"Qty 10 m²",qty:1500,unit:"pcs",note:"ការងារលម្អិត ".repeat(90)}
];
const bytes=exporter.generate(rows,"ដែក / Rebar",{canvas});
assert(bytes instanceof Uint8Array);
const pdf=Buffer.from(bytes);
assert(pdf.subarray(0,8).toString("latin1")==="%PDF-1.4");
assert(pdf.subarray(-6).toString("latin1").includes("%%EOF"));
assert(pdf.includes(Buffer.from("/Type /Catalog")));
assert(pdf.includes(Buffer.from("/Subtype /Image")));
assert(pdf.includes(Buffer.from("/Type /Pages")));
assert(pdf.includes(Buffer.from("xref\n0 ")));
assert(pdf.includes(Buffer.from("startxref\n")));
assert(draw.some(x=>x.includes("Grid A1")));
assert(draw.some(x=>x.includes("ការងារលម្អិត")),"All long Khmer notes should render in PDF");
const lots=Array.from({length:120},(_,i)=>({title:"ប្រភេទដែក / Rebar "+i,detail:"Number "+i,qty:i+1,unit:"kg",note:"Zone "+i}));
draw.length=0;
const multiple=Buffer.from(exporter.generate(lots,"Rebar",{canvas}));
const pageCount=(multiple.toString("latin1").match(/\/Type \/Page \/Parent/g)||[]).length;
assert(pageCount>=4,"Rows should be split into multiple A4 pages");
assert(draw.some(x=>x==="Zone 0")&&draw.some(x=>x==="Zone 119"),"All notes on both ends retained");
assert.equal(exporter.name("rebar").slice(-4),".pdf");
const d=exporter.download(rows,"Rebar","rebar");
assert(d.filename.includes("rebar")&&d.filename.endsWith(".pdf"));
assert.equal(downloads,1,"Browser download triggered without print driver");
assert.equal(objectURLs,1,"Blob URL created, no server upload");
assert.throws(()=>exporter.generate([],"Empty",{canvas}),/សូម/);
console.log("PASS: Khmer A4 PDF offline file, multipart notes, multi-page export, real download, no print dialog.");
