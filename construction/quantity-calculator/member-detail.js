"use strict";
/* Member-specific geometry: dimensions are isolated by member type and calculators.
 * This file must load before app.js. All displayed mm values are converted to metres
 * before geometric calculations. */
(function(global){
const typeList=[
 ["slab","ប្លង់សេ / Slab"],
 ["beam","ធ្នឹម / Beam"],
 ["column","សសរ / Column"],
 ["footing","ជើងតាង / Pad Footing"],
 ["wall","ជញ្ជាំងបេតុង / RC Wall"],
 ["pile","សសរគ្រឹះមូល / Circular Pile"],
 ["stair","ជណ្ដើរ / Stair Flight"]
];
const formTypes=typeList.filter(x=>!["pile","stair"].includes(x[0]));
const F=(id,label,def,unit="",help="",wide=false)=>({id,label,default:def,type:"number",unit,help,wide});
const S=(id,label,opts,wide=false)=>({id,label,type:"select",opts,wide});
const defaults={
 concrete:{
   slab:{length:6,width:4,thickness:120,openings:0,number:1,waste:3},
   beam:{length:6,width:250,depth:500,slabThickness:120,overlap:"exclude",number:1,waste:3},
   column:{shape:"rect",height:3,width:300,depth:300,diameter:400,topDeduct:0,number:1,waste:3},
   footing:{shape:"pad",length:2,width:2,thickness:500,diameter:1600,pedestalL:0.6,pedestalW:0.6,pedestalH:0,number:1,waste:3},
   wall:{length:10,height:3,thickness:200,openings:0,number:1,waste:3},
   pile:{diameter:400,depth:12,number:1,waste:5},
   stair:{treads:12,riser:170,tread:280,width:1.2,waist:150,landingLength:0,landingThick:150,number:1,waste:5}
 },
 formwork:{
   slab:{length:6,width:4,openings:0,edge:0,thickness:120,number:1,waste:5},
   beam:{length:6,width:250,depth:500,slabThickness:120,slabOverlap:"exclude",sides:"2",bottom:"yes",number:1,waste:5},
   column:{shape:"rect",height:3,width:300,depth:300,diameter:400,rectFaces:"all",number:1,waste:5},
   footing:{length:2,width:2,thickness:500,sides:"4",number:1,waste:5},
   wall:{length:10,height:3,thickness:200,faces:"2",ends:"0",number:1,waste:5}
 }
};
const glossary={
 concrete:{
   slab:{title:"ប្លង់សេ / Slab",intro:"វាស់ផ្ទៃប្លង់សេជាម៉ែត្រការ៉េ ដករន្ធបើមាន រួចគុណកម្រាស់ (mm → m)",note:"គណនាតែ Slab។ ប្រសិនបើ Beam ត្រូវគិតដាច់ដោយឡែក សូមដកចំណែកបេតុងដែលត្រួតគ្នានៅ Beam ដើម្បីជៀសវាងរាប់ពីរដង។"},
   beam:{title:"ធ្នឹម / Beam",intro:"ប្រវែង (m) × ទទឹង (mm) × ជម្រៅ (mm); ជ្រើសរើសបើត្រូវដកផ្នែកត្រួត Slab",note:"ជម្រៅសរុបនៃធ្នឹមគិតពីកំពូល Slab ទៅបាតធ្នឹម។ ជ្រើស «ដក Slab» តែពេលមាឌ Slab ត្រូវបានគណនាដាច់ដោយឡែក។"},
   column:{title:"សសរ / Column",intro:"សសររាងចតុកោណ ឬ សសរមូល; គិតផ្ទៃមុខកាត់ × កម្ពស់សុទ្ធ",note:"កម្ពស់សុទ្ធអាចដកផ្នែកដែលត្រួត Beam/Slab នៅខាងលើ។ កំណត់ព្រំវាស់តាម Drawing/BOQ។"},
   footing:{title:"ជើងតាង / Pad Footing",intro:"ជើងតាងចតុកោណ, មូល ឬ ជើងតាងមានក្បាលតាងបន្ថែម",note:"Pedestal height គិតតែផ្នែកខ្ពស់លើ Footing Base ប៉ុណ្ណោះ ដើម្បីកុំឱ្យរាប់បេតុងពីរដង។"},
   wall:{title:"ជញ្ជាំងបេតុង / RC Wall",intro:"(ប្រវែង × កម្ពស់ − រន្ធ) × កម្រាស់ ជាម៉ែត្រគូប",note:"ផ្ទៃរន្ធត្រូវបញ្ចូលជាម៉ែត្រការ៉េ ដូចជា បង្អួច/ទ្វារ។ គិតតាមជញ្ជាំងសុទ្ធដែលត្រូវចាក់បេតុង។"},
   pile:{title:"សសរគ្រឹះមូល / Circular Pile",intro:"ផ្ទៃមុខកាត់រង្វង់ × ប្រវែងសសរគ្រឹះ",note:"សម្រាប់សសរគ្រឹះមូលប៉ុណ្ណោះ។ ការចាក់បេតុងពិតត្រូវពិនិត្យ Bore Overbreak, Excavation, Tremie និង Method Statement។"},
   stair:{title:"ជណ្ដើរ / Stair Flight",intro:"Waist Slab តាមជម្រាល + ពីរ៉ាមីតកាំជណ្ដើរ + Landing",note:"នេះជាគំរូប៉ាន់ស្មានសម្រាប់ជណ្ដើរដែលមាន Tread/Riser ស្មើៗគ្នា។ ចំនួន Tread និង Riser ត្រូវផ្ទៀងផ្ទាត់តាម Stair Detail ពិត។"}
 },
 formwork:{
   slab:{title:"ពុម្ពប្លង់សេ / Slab Formwork",intro:"គិតផ្ទៃពុម្ពបាត Slab និងពុម្ពគែមដែលត្រូវការពិត",note:"គិតតែផ្ទៃបាតដែលត្រូវដាក់ពុម្ព និងគែមដែលបានបញ្ជាក់ មិនរាប់ Shoring, Props ឬ Timber Support។"},
   beam:{title:"ពុម្ពធ្នឹម / Beam Formwork",intro:"ផ្ទៃពុម្ពបាតធ្នឹម + ផ្ទៃពុម្ពចំហៀង ១ ឬ ២",note:"ធ្នឹមរួមជាមួយ Slab ត្រូវគិតចំហៀងត្រឹមបាត Slab; Beam Soffit បញ្ចូលតែបើពុម្ពបាតត្រូវប្រើពិត។"},
   column:{title:"ពុម្ពសសរ / Column Formwork",intro:"គិតផ្ទៃចំហៀងសសរតាមរាង និងផ្ទៃដែលត្រូវប្រើពុម្ព",note:"សសររាងចតុកោណ ៤ ផ្ទៃ ឬជ្រើសផ្ទៃតាមទិស; សសរមូលប្រើ π × Diameter × Height។"},
   footing:{title:"ពុម្ពជើងតាង / Footing Formwork",intro:"គិតផ្ទៃគែម Footing ៤ ឬ ២ ផ្ទៃ ដែលត្រូវដាក់ពុម្ព",note:"មិនរាប់ Footing Bottom នៅលើដី/Lean Concrete។ ការប្រើ Earth Form ជំនួសពុម្ពត្រូវពិនិត្យជាក់ស្តែង។"},
   wall:{title:"ពុម្ពជញ្ជាំង / Wall Formwork",intro:"គិតផ្ទៃជញ្ជាំង ១ ឬ ២ ខាង និងពុម្ពបិទចុង",note:"ផ្ទៃពុម្ពជញ្ជាំងបើមានរន្ធទ្វារ/បង្អួចគួរដកផ្ទៃរន្ធ និងបន្ថែម Reveal Formwork តាមលក្ខខណ្ឌពិត។"}
 }
};
function activeType(v,kind){
 const allowed=defaults[kind];
 if(!Object.prototype.hasOwnProperty.call(allowed,v.type))v.type=kind==="concrete"?"slab":"beam";
 return v.type;
}
function memberStore(v,kind){
 const t=activeType(v,kind);
 if(!v.members||typeof v.members!=="object"||Array.isArray(v.members))v.members={};
 if(!v.members[t]||typeof v.members[t]!=="object"||Array.isArray(v.members[t])){
  v.members[t]={...defaults[kind][t]};
 }else{
  // Keep the same object: input handlers capture its reference.
  // Replacing it on each field render discarded user edits (including circular columns).
  for(const [key,value] of Object.entries(defaults[kind][t])){
   if(v.members[t][key]===undefined||v.members[t][key]===null)v.members[t][key]=value;
  }
 }
 return v.members[t];
}
function unitFields(kind,v){
 const t=activeType(v,kind),d=defaults[kind][t],s=memberStore(v,kind);
 const type=()=>S("type","ប្រភេទធាតុសំណង់ / Member",kind==="concrete"?typeList:formTypes,true);
 const n=()=>F("number","ចំនួនធាតុ / Number",d.number,"No.","ឧ. សសរ 6 ដើម = 6");
 const waste=()=>F("waste","សំណល់ / Allowance",d.waste,"%","បន្ថែមបរិមាណសម្រាប់ការបញ្ជាទិញ (0–100%)");
 if(kind==="concrete"){
 if(t==="slab")return [type(),F("length","បណ្ដោយប្លង់សេ / Length",d.length,"m"),F("width","ទទឹងប្លង់សេ / Width",d.width,"m"),F("thickness","កម្រាស់ Slab / Thickness",d.thickness,"mm","100 mm = 0.100 m"),F("openings","ផ្ទៃរន្ធសរុប / Openings",d.openings,"m²","បើគ្មានរន្ធ ដាក់ 0"),n(),waste()];
 if(t==="beam")return [type(),F("length","ប្រវែងធ្នឹមសុទ្ធ / Clear Length",d.length,"m","កំណត់ព្រំវាស់ជាមួយសសរតាមប្លង់"),F("width","ទទឹងធ្នឹម / Beam Width",d.width,"mm","250 mm = 0.250 m"),F("depth","ជម្រៅធ្នឹមសរុប / Overall Depth",d.depth,"mm","ពីកំពូល Slab ដល់បាតធ្នឹម"),S("overlap","វិធីគិត Beam–Slab Overlap",[["exclude","ដកមាឌផ្នែក Slab ចេញ"],["full","មិនដក — គិត Beam ពេញ"]],true),...(s.overlap==="exclude"?[F("slabThickness","កម្រាស់ Slab ដែលត្រួត / Slab Thickness",d.slabThickness,"mm")]:[]),n(),waste()];
 if(t==="column")return [type(),S("shape","រាងសសរ / Column Shape",[["rect","ចតុកោណ / Rectangular"],["round","មូល / Circular"]],true),F("height","កម្ពស់សសរ / Total Height",d.height,"m"),...(s.shape==="round"?[F("diameter","អង្កត់ផ្ចិតសសរ / Diameter",d.diameter,"mm")]:[F("width","ទទឹងសសរ / Width",d.width,"mm"),F("depth","ជម្រៅសសរ / Depth",d.depth,"mm")]),F("topDeduct","កម្ពស់ត្រួតដែលដកចេញ / Overlap",d.topDeduct,"mm","បើមិនដក ដាក់ 0"),n(),waste()];
 if(t==="footing")return [type(),S("shape","រាងជើងតាង / Footing Shape",[["pad","ចតុកោណ / Rectangular Pad"],["round","មូល / Circular Pad"],["stepped","ជើងតាងមានក្បាល / Base + Pedestal"]],true),...(s.shape==="round"?[F("diameter","អង្កត់ផ្ចិត Footing / Diameter",d.diameter,"mm")]:[F("length","បណ្ដោយបាតតាង / Base Length",d.length,"m"),F("width","ទទឹងបាតតាង / Base Width",d.width,"m")]),F("thickness","កម្រាស់បាតតាង / Base Thickness",d.thickness,"mm"),...(s.shape==="stepped"?[F("pedestalL","បណ្ដោយក្បាលតាង / Pedestal Length",d.pedestalL,"m"),F("pedestalW","ទទឹងក្បាលតាង / Pedestal Width",d.pedestalW,"m"),F("pedestalH","កម្ពស់ក្បាលតាងលើបាត / Pedestal Height",d.pedestalH,"m")]:[]),n(),waste()];
 if(t==="wall")return [type(),F("length","បណ្ដោយជញ្ជាំង / Length",d.length,"m"),F("height","កម្ពស់ជញ្ជាំង / Height",d.height,"m"),F("thickness","កម្រាស់ជញ្ជាំង / Thickness",d.thickness,"mm"),F("openings","ផ្ទៃរន្ធទ្វារ និងបង្អួច / Openings",d.openings,"m²"),n(),waste()];
 if(t==="pile")return [type(),F("diameter","អង្កត់ផ្ចិតសសរគ្រឹះ / Diameter",d.diameter,"mm"),F("depth","ជម្រៅសសរគ្រឹះ / Pile Length",d.depth,"m"),n(),waste()];
 return [type(),F("treads","ចំនួនកាំ (Tread & Riser)",d.treads,"No.","សន្មត់ចំនួន Treads = Risers"),F("riser","កម្ពស់កាំ / Riser",d.riser,"mm"),F("tread","ប្រវែងកាំ / Tread",d.tread,"mm"),F("width","ទទឹងជណ្ដើរ / Flight Width",d.width,"m"),F("waist","កម្រាស់ Slab ជម្រាល / Waist Thickness",d.waist,"mm"),F("landingLength","ប្រវែងជាន់សម្រាក / Landing Length",d.landingLength,"m","0 = គ្មានជាន់សម្រាក"),F("landingThick","កម្រាស់ជាន់សម្រាក / Landing Thickness",d.landingThick,"mm"),n(),waste()];
 }
 if(t==="slab")return [type(),F("length","បណ្ដោយផ្ទៃបាត / Soffit Length",d.length,"m"),F("width","ទទឹងផ្ទៃបាត / Soffit Width",d.width,"m"),F("openings","ផ្ទៃរន្ធ / Openings",d.openings,"m²"),F("edge","ប្រវែងគែមដែលត្រូវដាក់ពុម្ព / Edges",d.edge,"m"),F("thickness","កម្រាស់គែម Slab / Edge Depth",d.thickness,"mm"),n(),waste()];
 if(t==="beam")return [type(),F("length","ប្រវែងធ្នឹមដែលត្រូវដាក់ពុម្ព / Clear Length",d.length,"m"),F("width","ទទឹងធ្នឹម / Width",d.width,"mm"),F("depth","ជម្រៅធ្នឹម / Overall Depth",d.depth,"mm"),S("slabOverlap","សម្រាប់ពុម្ពចំហៀង",[["exclude","កាត់ចេញកម្រាស់ Slab"],["full","គិតចំហៀងពេញជម្រៅ"]],true),...(s.slabOverlap==="exclude"?[F("slabThickness","កម្រាស់ Slab ដែលត្រួត",d.slabThickness,"mm")]:[]),S("sides","ពុម្ពចំហៀង / Sides",[["1","១ ចំហៀង"],["2","២ ចំហៀង"]]),S("bottom","ពុម្ពបាត / Soffit",[["yes","មានពុម្ពបាត"],["no","គ្មានពុម្ពបាត"]]),n(),waste()];
 if(t==="column")return [type(),S("shape","រាងសសរ / Shape",[["rect","ចតុកោណ / Rectangular"],["round","មូល / Circular"]],true),F("height","កម្ពស់ពុម្ព / Height",d.height,"m"),...(s.shape==="round"?[F("diameter","អង្កត់ផ្ចិត / Diameter",d.diameter,"mm")]:[F("width","ទទឹងមុខកាត់ / Width",d.width,"mm"),F("depth","ជម្រៅមុខកាត់ / Depth",d.depth,"mm"),S("rectFaces","ផ្ទៃត្រូវដាក់ពុម្ព / Formed Faces",[["all","៤ ផ្ទៃ"],["width2","២ ផ្ទៃទទឹង"],["depth2","២ ផ្ទៃជម្រៅ"],["width1","១ ផ្ទៃទទឹង"],["depth1","១ ផ្ទៃជម្រៅ"],["width2depth1","២ ផ្ទៃទទឹង + ១ ផ្ទៃជម្រៅ"],["depth2width1","២ ផ្ទៃជម្រៅ + ១ ផ្ទៃទទឹង"]],true)]),n(),waste()];
 if(t==="footing")return [type(),F("length","បណ្ដោយ Footing",d.length,"m"),F("width","ទទឹង Footing",d.width,"m"),F("thickness","កម្រាស់ Footing",d.thickness,"mm"),S("sides","ផ្ទៃបាតតាងដែលដាក់ពុម្ព / Sides",[["4","៤ ចំហៀង"],["2L","២ ចំហៀងបណ្ដោយ"],["2W","២ ចំហៀងទទឹង"],["none","មិនត្រូវការពុម្ព"]],true),n(),waste()];
 return [type(),F("length","បណ្ដោយជញ្ជាំង / Length",d.length,"m"),F("height","កម្ពស់ជញ្ជាំង / Height",d.height,"m"),F("thickness","កម្រាស់ជញ្ជាំង / Thickness",d.thickness,"mm"),S("faces","ចំនួនផ្ទៃធំដែលត្រូវដាក់ពុម្ព",[["1","១ ខាង"],["2","២ ខាង"]]),S("ends","ចំនួនចុងជញ្ជាំងត្រូវបិទពុម្ព",[["0","មិនមាន"],["1","១ ចុង"],["2","២ ចុង"]]),n(),waste()];
}
function requireN(m,k,gtZero=true,max=1e7){
 const v=Number(m[k]);if(m[k]===""||m[k]===undefined||!Number.isFinite(v)||v<0||(gtZero&&v===0)||v>max)throw Error("សូមបញ្ចូលតម្លៃត្រឹមត្រូវ / Invalid "+k);
 return v;
}
const m=(x)=>x/1000;
function calcMember(kind,v){
 const type=activeType(v,kind),p=memberStore(v,kind),allowance=requireN(p,"waste",false,100)/100,quantity=requireN(p,"number",true,1e6);
 if(!Number.isInteger(quantity))throw Error("ចំនួនធាតុ (Number) ត្រូវជាចំនួនគត់");
 let unit=kind==="concrete"?"m³":"m²",each=0,method="",detail="",metrics=[];
 const n=(k,required=true)=>requireN(p,k,required);
 let descriptor=glossary[kind][type].title;
 if(kind==="concrete"){
  if(type==="slab"){
   const L=n("length"),W=n("width"),t=n("thickness")/1000,op=n("openings",false),gross=L*W;
   if(op>=gross)throw Error("ផ្ទៃរន្ធ (m²) ត្រូវតូចជាងផ្ទៃប្លង់សេ");
   each=(gross-op)*t;
   method="("+f(L)+" m × "+f(W)+" m − "+f(op)+" m²) × "+f(t)+" m";
   metrics=[["ផ្ទៃ Slab សរុប",gross,"m²"],["ផ្ទៃរន្ធដែលដក",op,"m²"],["កម្រាស់ Slab",t,"m"]];
  }else if(type==="beam"){
   const L=n("length"),b=n("width")/1000,depth=n("depth")/1000,st=p.overlap==="exclude"?n("slabThickness",false)/1000:0;
   if(st>=depth)throw Error("ជម្រៅធ្នឹមត្រូវធំជាងកម្រាស់ Slab ដែលត្រូវដក");
   each=L*b*(depth-st);
   method=f(L)+" m × "+f(b)+" m × ("+f(depth)+" − "+f(st)+") m";
   metrics=[["ជម្រៅធ្នឹមសរុប",depth,"m"],["កម្រាស់ Slab ដែលបានដក",st,"m"],["ជម្រៅសុទ្ធគិតមាឌ",depth-st,"m"]];
  }else if(type==="column"){
   const H=n("height"),over=n("topDeduct",false)/1000;if(over>=H)throw Error("កម្ពស់ដែលដកត្រូវតូចជាងកម្ពស់សសរ");
   const net=H-over;
   if(p.shape==="round"){
    const diameter=n("diameter")/1000;
    each=Math.PI*diameter*diameter/4*net;
    method="π × ("+f(diameter)+" m)² ÷ 4 × ("+f(H)+" − "+f(over)+") m";
    metrics=[["អង្កត់ផ្ចិតសសរ",diameter,"m"],["កម្ពស់សសរសុទ្ធ",net,"m"]];
   }else{
    const b=n("width")/1000,d=n("depth")/1000;
    each=b*d*net;method=f(b)+" m × "+f(d)+" m × ("+f(H)+" − "+f(over)+") m";
    metrics=[["ផ្ទៃមុខកាត់",b*d,"m²"],["កម្ពស់សសរសុទ្ធ",net,"m"]];
   }
  }else if(type==="footing"){
   const thick=n("thickness")/1000;let base=0;
   if(p.shape==="round"){
    const dia=n("diameter")/1000;base=Math.PI*dia*dia/4*thick;
    method="π × ("+f(dia)+" m)² ÷ 4 × "+f(thick)+" m";
    metrics=[["អង្កត់ផ្ចិត Footing",dia,"m"],["កម្រាស់ Base",thick,"m"]];
   }else{
    const L=n("length"),W=n("width");base=L*W*thick;
    method=f(L)+" m × "+f(W)+" m × "+f(thick)+" m";
    metrics=[["មាឌ Footing Base",base,"m³"]];
    if(p.shape==="stepped"){
     const pl=n("pedestalL"),pw=n("pedestalW"),ph=n("pedestalH",false);
     if(pl>L||pw>W)throw Error("Pedestal ត្រូវមិនធំជាង Footing Base");
     const pv=pl*pw*ph;method+=" + "+f(pl)+" × "+f(pw)+" × "+f(ph)+" (Pedestal above base)";
     metrics.push(["មាឌ Pedestal ខាងលើ",pv,"m³"]);
     base+=pv;
    }
   }
   each=base;
  }else if(type==="wall"){
   const L=n("length"),H=n("height"),thick=n("thickness")/1000,op=n("openings",false),gross=L*H;
   if(op>=gross)throw Error("ផ្ទៃរន្ធត្រូវតូចជាងផ្ទៃជញ្ជាំង");
   each=(gross-op)*thick;method="("+f(L)+" × "+f(H)+" − "+f(op)+" m²) × "+f(thick)+" m";
   metrics=[["ផ្ទៃជញ្ជាំងសរុប",gross,"m²"],["ផ្ទៃរន្ធ",op,"m²"],["កម្រាស់",thick,"m"]];
  }else if(type==="pile"){
   const dia=n("diameter")/1000,H=n("depth");
   each=Math.PI*dia*dia/4*H;method="π × ("+f(dia)+" m)² ÷ 4 × "+f(H)+" m";
   metrics=[["អង្កត់ផ្ចិត",dia,"m"],["ប្រវែងសសរគ្រឹះ",H,"m"]];
  }else{
   const steps=n("treads"),rise=n("riser")/1000,tread=n("tread")/1000,width=n("width"),waist=n("waist")/1000,landing=n("landingLength",false),landThick=n("landingThick")/1000;
   if(!Number.isInteger(steps))throw Error("ចំនួនកាំជណ្ដើរត្រូវជាចំនួនគត់");
   const slope=Math.hypot(steps*tread,steps*rise),waistVol=slope*width*waist,stepVol=.5*steps*tread*rise*width,landingVol=landing*width*landThick;
   each=waistVol+stepVol+landingVol;
   method="√[(N×Tread)²+(N×Riser)²] × Width × Waist + ½ × N × Tread × Riser × Width + Landing × Width × Landing Thickness";
   metrics=[["ប្រវែងជម្រាល",slope,"m"],["មាឌ Waist Slab",waistVol,"m³"],["មាឌកាំជណ្ដើរ",stepVol,"m³"],["មាឌ Landing",landingVol,"m³"]];
  }
 }else{
  if(type==="slab"){
   const L=n("length"),W=n("width"),op=n("openings",false),edge=n("edge",false),t=n("thickness")/1000;
   if(op>=L*W)throw Error("ផ្ទៃរន្ធត្រូវតូចជាងផ្ទៃបាត Slab");
   const soffit=L*W-op,edgeArea=edge*t;each=soffit+edgeArea;
   method="("+f(L)+" × "+f(W)+" − "+f(op)+") m² + "+f(edge)+" m × "+f(t)+" m";
   metrics=[["ពុម្ពបាត Slab",soffit,"m²"],["ពុម្ពគែម Slab",edgeArea,"m²"]];
  }else if(type==="beam"){
   const L=n("length"),b=n("width")/1000,d=n("depth")/1000,thick=p.slabOverlap==="exclude"?n("slabThickness",false)/1000:0;
   if(thick>=d)throw Error("កម្រាស់ Slab មិនអាចធំជាងជម្រៅធ្នឹម");
   const sides=Number(p.sides);if(![1,2].includes(sides))throw Error("ចំនួនផ្ទៃពុម្ពធ្នឹមមិនត្រឹមត្រូវ");
   const side=L*(d-thick)*sides,soffit=p.bottom==="yes"?L*b:0;
   each=side+soffit;method=f(L)+" × [("+f(d)+" − "+f(thick)+") × "+sides+" sides + "+(p.bottom==="yes"?f(b):"0")+" (soffit)]";
   metrics=[["ពុម្ពចំហៀង Beam",side,"m²"],["ពុម្ពបាត Beam",soffit,"m²"]];
  }else if(type==="column"){
   const H=n("height");let g=0;
   if(p.shape==="round"){
    const dia=n("diameter")/1000;g=Math.PI*dia;method="π × "+f(dia)+" m × "+f(H)+" m";
   }else{
    const b=n("width")/1000,d=n("depth")/1000;
    const opts={all:2*(b+d),width2:2*b,depth2:2*d,width1:b,depth1:d,width2depth1:2*b+d,depth2width1:2*d+b};
    if(!Object.prototype.hasOwnProperty.call(opts,p.rectFaces))throw Error("ជ្រើសផ្ទៃសសរដែលត្រូវដាក់ពុម្ព");
    g=opts[p.rectFaces];method="("+f(g)+" m ព័ទ្ធជុំវិញ/ផ្ទៃជ្រើស) × "+f(H)+" m";
   }
   each=g*H;metrics=[["ប្រវែងពុម្ពតាមមុខកាត់",g,"m"],["កម្ពស់ពុម្ព",H,"m"]];
  }else if(type==="footing"){
   const L=n("length"),W=n("width"),d=n("thickness")/1000,option=p.sides;
   const girth=option==="4"?2*(L+W):option==="2L"?2*L:option==="2W"?2*W:option==="none"?0:NaN;
   if(!Number.isFinite(girth))throw Error("ជ្រើសចំនួនពុម្ពគែម Footing");
   each=girth*d;method=f(girth)+" m (formed edges) × "+f(d)+" m";
   metrics=[["ប្រវែងគែមដែលមានពុម្ព",girth,"m"],["កម្រាស់ Footing",d,"m"]];
  }else{
   const L=n("length"),H=n("height"),t=n("thickness")/1000,faces=Number(p.faces),ends=Number(p.ends);
   if(![1,2].includes(faces)||![0,1,2].includes(ends))throw Error("ជ្រើសចំនួនផ្ទៃពុម្ពជញ្ជាំង");
   const major=L*H*faces,side=t*H*ends;each=major+side;
   method=f(L)+" × "+f(H)+" × "+faces+" faces + "+f(t)+" × "+f(H)+" × "+ends+" ends";
   metrics=[["ពុម្ពមុខធំជញ្ជាំង",major,"m²"],["ពុម្ពបិទចុង",side,"m²"]];
  }
 }
 const net=each*quantity,gross=net*(1+allowance);
 if(!Number.isFinite(gross)||gross<0||gross>1e12)throw Error("ទិន្នន័យលើសកម្រិតគណនា");
 metrics.push(["បរិមាណសុទ្ធ (មុន Allowance)",net,unit],["Allowance "+f(allowance*100)+"%",gross-net,unit],["ចំនួនធាតុ",quantity,"No."]);
 const title=(kind==="concrete"?"បេតុង / Concrete — ":"ពុម្ព / Formwork — ")+descriptor;
 const fullFormula=method+" = "+f(each)+" "+unit+" / ធាតុ\n× "+f(quantity)+" = "+f(net)+" "+unit+" សុទ្ធ\n× (1 + "+f(allowance*100)+"%) = "+f(gross)+" "+unit+" សម្រាប់បញ្ជាទិញ";
 return {title:"បរិមាណ"+(kind==="concrete"?"បេតុង":"ពុម្ព")+"សរុប",amount:gross,unit,detail:descriptor,metrics,formula:fullFormula,lines:[{title,qty:Number(gross.toFixed(5)),unit,detail:descriptor+" · "+f(quantity)+" No."}],mixVolume:kind==="concrete"?gross:undefined};
}
function f(v){return Number(v).toLocaleString("en-US",{maximumFractionDigits:5});}
global.MiiMemberDetail={types:typeList,defaults,activeType,memberStore,fields:unitFields,calculate:calcMember,info:(kind,v)=>glossary[kind][activeType(v,kind)]};
})(typeof window!=="undefined"?window:globalThis);