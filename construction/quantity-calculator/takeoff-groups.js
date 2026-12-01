"use strict";
/* Quantity takeoff category assignment and unit-safe subtotals.
 * Works with both new category-tagged entries and legacy entries saved
 * before grouped takeoff tables existed. This module never discards entries.
 */
(function(root){
const categories=[
 {key:"concrete",name:"បេតុង",english:"Concrete",defaultUnit:"m³"},
 {key:"rebar",name:"ដែក",english:"Rebar",defaultUnit:"kg"},
 {key:"formwork",name:"ពុម្ព",english:"Formwork",defaultUnit:"m²"},
 {key:"mix",name:"សម្ភារៈលាយបេតុង",english:"Concrete mix materials",defaultUnit:""},
 {key:"mortar",name:"ការងារបូកជញ្ជាំង",english:"Wall plastering",defaultUnit:""},
 {key:"brick",name:"ការងាររៀបឥដ្ឋ",english:"Bricklaying",defaultUnit:""},
 {key:"other",name:"ទិន្នន័យចាស់ផ្សេងៗ",english:"Other saved entries",defaultUnit:""}
];
const keys=new Set(categories.map(c=>c.key));
function infer(title){
 const t=String(title||"").toLowerCase();
 if(/formwork|ពុម្ព/.test(t))return "formwork";
 if(/rebar|ដែក/.test(t))return "rebar";
 if(/concrete|បេតុង/.test(t))return "concrete";
 if(/bricks?|ឥដ្ឋ/.test(t))return "brick";
 if(/បាយអ.*ជញ្ជាំង/.test(t))return "brick";
 if(/mortar|បាយអ/.test(t))return "mortar";
 if(/cement|sand|aggregate|ស៊ីម៉ង់|ខ្សាច់|ថ្ម/.test(t))return "mix";
 return "other";
}
function category(item){
 if(item&&keys.has(item.category))return item.category;
 return infer(item&&item.title);
}
function partition(entries){
 const lists=Object.fromEntries(categories.map(c=>[c.key,[]]));
 for(const item of entries||[]){lists[category(item)].push(item);}
 return lists;
}
function totals(entries){
 const byUnit=new Map();
 for(const item of entries||[]){
  const unit=String(item.unit||"").trim()||"—";
  const value=Number(item.qty);
  if(Number.isFinite(value))byUnit.set(unit,(byUnit.get(unit)||0)+value);
 }
 return [...byUnit].map(([unit,quantity])=>({unit,quantity}));
}
root.MiiTakeoffGroups={categories,category,infer,partition,totals};
})(typeof window!=="undefined"?window:globalThis);
