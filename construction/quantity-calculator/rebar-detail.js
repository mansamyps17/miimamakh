"use strict";
/* Reinforcement quantity takeoff by member; indicative quantities, not a BBS.
 * Explicit hook/lap allowances; ribbed reinforcement mass d²/162.2 kg/m. */
(function(root){
const F=(id,label,value,unit="",help="",wide=false)=>({id,label,default:value,type:"number",unit,help,wide});
const S=(id,label,opts,wide=false)=>({id,label,type:"select",opts,wide});
const types=[["column","សសរ / Column"],["beam","ធ្នឹម / Beam"],["slab","ប្លង់សេ / Slab"],["footing","ជើងតាង / Footing"],["wall","ជញ្ជាំង / RC Wall"],["pile","សសរគ្រឹះ / Pile"],["stair","ជណ្ដើរ / Stair"],["manual","តាម BBS / Manual Bars"]];
const defs={
 column:{height:3,width:300,depth:300,cover:40,mainDia:16,mainBars:8,mainExtra:.45,tieDia:8,tieSpacing:150,tieHook:160,number:1,waste:3},
 beam:{length:6,width:250,depth:500,cover:40,mainDia:16,topBars:2,bottomBars:2,mainExtra:.6,tieDia:8,tieSpacing:150,tieHook:160,number:1,waste:3},
 slab:{length:6,width:4,cover:20,mainDia:10,mainSpacing:200,distDia:10,distSpacing:200,layers:1,extraMain:0,extraDist:0,number:1,waste:3},
 footing:{length:2,width:2,cover:75,mainDia:12,mainSpacing:150,distDia:12,distSpacing:150,layers:1,extraMain:0,extraDist:0,number:1,waste:3},
 wall:{length:6,height:3,cover:25,vertDia:12,vertSpacing:200,horizDia:10,horizSpacing:200,faces:2,vertExtra:.3,horizExtra:.3,number:1,waste:3},
 pile:{diameter:400,height:12,cover:50,mainDia:20,mainBars:8,mainExtra:.8,helixDia:10,helixSpacing:150,helixExtra:.5,number:1,waste:3},
 stair:{mainDia:12,mainLen:4,mainBars:12,distDia:10,distLen:1.2,distBars:25,number:1,waste:3},
 manual:{dia:12,len:6,extra:0,count:20,mode:"count",span:4,spacing:150,cover:25,number:1,waste:3}
};
const info={
 column:{title:"ដែកសសរ / Column Rebar",intro:"ដែកមេបញ្ឈរ + ដែកកង (Ties) តាមកម្ពស់ និងគម្លាត",note:"កងសសរជាម៉ូដែលចតុកោណ។ Hooks/Bends/Laps ត្រូវផ្ទៀងផ្ទាត់ Bar Bending Schedule (BBS), Concrete Cover និង Structural Details។"},
 beam:{title:"ដែកធ្នឹម / Beam Rebar",intro:"ដែកមេខាងលើ/ក្រោម + កងធ្នឹម (Stirrups) តាមប្រវែងធ្នឹម",note:"នេះគឺជា estimate សម្រាប់ការកាត់ដែក មិនរាប់ដែកបន្ថែម Supports, Distribution, Negative Bars ឬតំបន់កងជិតជើងសសរខុសគម្លាតទេ។"},
 slab:{title:"ដែកប្លង់សេ / Slab Rebar",intro:"ដែកទិសបណ្ដោយ និងទទឹង ជាមួយ Layers ១ ឬ ២",note:"គណនាតាមបណ្ដាញស្មើគម្លាត។ ត្រូវបន្ថែម Negative Reinforcement, Extra Bars, Laps និង Openings តាម BBS ពិត។"},
 footing:{title:"ដែកជើងតាង / Footing Rebar",intro:"ដែកបាតជើងតាង ២ ទិស និងជ្រើស ១ ឬ ២ Layers",note:"មិនរាប់ Starter Bars សសរ, Chair Bars និង Hooks ស្មុគស្មាញ លុះត្រាអ្នកបញ្ចូលក្នុង Extra Length។"},
 wall:{title:"ដែកជញ្ជាំង / Wall Rebar",intro:"ដែកបញ្ឈរ និងដេក ជ្រើស ១ ឬ ២ ផ្ទៃ",note:"មិនរាប់ Boundary Elements, Couplers, Additional Bars Around Openings និង Starter Bars។"},
 pile:{title:"ដែកសសរគ្រឹះ / Pile Rebar",intro:"ដែកមេបញ្ឈរ និង Spiral/Helix តាម Pitch",note:"សន្មត់ Spiral មាន Pitch ថេរ ពេញកម្ពស់។ Hook/End Zones, Cage Spacers, Welds និង Laps ត្រូវកែតាម BBS។"},
 stair:{title:"ដែកជណ្ដើរ / Stair Rebar",intro:"បញ្ចូលបណ្ដោយកាត់ដែក និងចំនួនពី BBS សម្រាប់ដែក ២ ក្រុម",note:"គណនាទម្ងន់ពី Bar Lengths ដែលអ្នកផ្តល់។ មិនប៉ាន់ស្មានរូបរាងជណ្ដើរ និងការកោងដែកដោយស្វ័យប្រវត្តិទេ។"},
 manual:{title:"ដែកតាម BBS / Manual Rebar",intro:"ប្រើចំនួនដែក ឬគម្លាត សម្រាប់គណនាប្រវែង និងទម្ងន់",note:"ប្រវែងបញ្ចូលត្រូវរាប់បញ្ចូលកោង/Hook/Development Length ពី BBS ឬបញ្ចូលក្នុង Extra Length។"}
};
const typesField=()=>S("type","ប្រភេទធាតុសំណង់ / Member",types,true);
const Fnum=()=>F("number","ចំនួនធាតុ / Members",1,"No.");
const Fwaste=()=>F("waste","សំណល់ / Waste",3,"%");
function current(v){
 if(!Object.prototype.hasOwnProperty.call(defs,v.type))v.type="column";
 if(!v.members||typeof v.members!=="object"||Array.isArray(v.members))v.members={};
 const key=v.type;
 if(!v.members[key]||typeof v.members[key]!=="object"||Array.isArray(v.members[key])){
  v.members[key]={...defs[key]};
  if(key==="manual"&&v.dia!==undefined)for(const field of ["dia","len","extra","count","mode","span","spacing","cover","waste"])if(v[field]!==undefined)v.members[key][field]=v[field];
 }else for(const [k,value] of Object.entries(defs[key]))if(v.members[key][k]===undefined||v.members[key][k]===null)v.members[key][k]=value;
 return v.members[key];
}
function fields(v){
 const d=current(v),t=v.type;
 const cover=()=>F("cover","Concrete Cover",d.cover,"mm");
 const base=[typesField()];
 let x=[];
 if(t==="column"){
  x=[F("height","កម្ពស់សសរ / Height",d.height,"m"),F("width","ទទឹងសសរ / Width",d.width,"mm"),F("depth","ជម្រៅសសរ / Depth",d.depth,"mm"),cover(),F("mainDia","អង្កត់ផ្ចិតដែកមេ / Main Bar Ø",d.mainDia,"mm"),F("mainBars","ដែកមេចំនួន / Main Bars",d.mainBars,"No."),F("mainExtra","ដែកមេបន្ថែម Lap/Anchorage",d.mainExtra,"m"),F("tieDia","អង្កត់ផ្ចិតដែកកង / Tie Ø",d.tieDia,"mm"),F("tieSpacing","គម្លាតដែកកង / Tie Spacing",d.tieSpacing,"mm"),F("tieHook","Hook + Bend បន្ថែម/កង",d.tieHook,"mm")];
 }else if(t==="beam"){
  x=[F("length","ប្រវែងធ្នឹម / Beam Length",d.length,"m"),F("width","ទទឹងធ្នឹម / Width",d.width,"mm"),F("depth","ជម្រៅធ្នឹម / Depth",d.depth,"mm"),cover(),F("mainDia","ដែកមេ / Main Ø",d.mainDia,"mm"),F("topBars","ដែកមេខាងលើ / Top Bars",d.topBars,"No."),F("bottomBars","ដែកមេខាងក្រោម / Bottom Bars",d.bottomBars,"No."),F("mainExtra","Lap/Anchorage បន្ថែម/សរសៃ",d.mainExtra,"m"),F("tieDia","ដែកកង / Stirrup Ø",d.tieDia,"mm"),F("tieSpacing","គម្លាតកង / Spacing",d.tieSpacing,"mm"),F("tieHook","Hook/Bend បន្ថែម/កង",d.tieHook,"mm")];
 }else if(t==="slab"||t==="footing"){
  x=[F("length","ប្រវែងផ្ទៃ / Length",d.length,"m"),F("width","ទទឹងផ្ទៃ / Width",d.width,"m"),cover(),F("mainDia","ដែកទិសបណ្ដោយ / Main Ø",d.mainDia,"mm"),F("mainSpacing","គម្លាតដែកទិសបណ្ដោយ",d.mainSpacing,"mm"),F("distDia","ដែកទិសទទឹង / Distribution Ø",d.distDia,"mm"),F("distSpacing","គម្លាតដែកទិសទទឹង",d.distSpacing,"mm"),S("layers","ចំនួនស្រទាប់ / Layers",[["1","១ ស្រទាប់"],["2","២ ស្រទាប់"]]),F("extraMain","Lap/Hook ដែកទិសបណ្ដោយ/សរសៃ",d.extraMain,"m"),F("extraDist","Lap/Hook ដែកទិសទទឹង/សរសៃ",d.extraDist,"m")];
 }else if(t==="wall"){
  x=[F("length","បណ្ដោយជញ្ជាំង / Length",d.length,"m"),F("height","កម្ពស់ជញ្ជាំង / Height",d.height,"m"),cover(),S("faces","ចំនួនផ្ទៃដែក / Faces",[["1","១ ខាង"],["2","២ ខាង"]]),F("vertDia","ដែកបញ្ឈរ / Vertical Ø",d.vertDia,"mm"),F("vertSpacing","គម្លាតដែកបញ្ឈរ",d.vertSpacing,"mm"),F("horizDia","ដែកដេក / Horizontal Ø",d.horizDia,"mm"),F("horizSpacing","គម្លាតដែកដេក",d.horizSpacing,"mm"),F("vertExtra","Lap/Anchorage ដែកបញ្ឈរ",d.vertExtra,"m"),F("horizExtra","Lap/Anchorage ដែកដេក",d.horizExtra,"m")];
 }else if(t==="pile"){
  x=[F("diameter","អង្កត់ផ្ចិត Cage / Diameter",d.diameter,"mm"),F("height","ប្រវែងដែក Cage / Cage Length",d.height,"m"),cover(),F("mainDia","ដែកមេ / Main Ø",d.mainDia,"mm"),F("mainBars","ចំនួនដែកមេ / Main Bars",d.mainBars,"No."),F("mainExtra","Lap/Anchorage ដែកមេ",d.mainExtra,"m"),F("helixDia","ដែកកង Spiral Ø",d.helixDia,"mm"),F("helixSpacing","Pitch Spiral",d.helixSpacing,"mm"),F("helixExtra","End Hook/Lap Spiral",d.helixExtra,"m")];
 }else if(t==="stair"){
  x=[F("mainDia","ដែកមេ / Main Ø",d.mainDia,"mm"),F("mainLen","ប្រវែងដែកមេ/សរសៃ",d.mainLen,"m"),F("mainBars","ចំនួនដែកមេ",d.mainBars,"No."),F("distDia","ដែកចែក / Distribution Ø",d.distDia,"mm"),F("distLen","ប្រវែងដែកចែក/សរសៃ",d.distLen,"m"),F("distBars","ចំនួនដែកចែក",d.distBars,"No.")];
 }else{
  x=[S("mode","របៀបគណនា / By count or spacing",[["count","ដាក់ចំនួន / Count"],["spacing","ដាក់គម្លាត / Spacing"]],true),F("dia","អង្កត់ផ្ចិត / Bar Ø",d.dia,"mm"),F("len","ប្រវែង / Length each",d.len,"m"),...(d.mode==="spacing"?[F("span","ទទឹងត្រូវបែងចែក / Span",d.span,"m"),F("spacing","គម្លាតអតិបរមា / Spacing",d.spacing,"mm"),cover()]:[F("count","ចំនួនដែក / Count",d.count,"No.")]),F("extra","Lap/Hook បន្ថែម/សរសៃ",d.extra,"m")];
 }
 return base.concat(x,[Fnum(),Fwaste()]);
}
function n(p,k,positive=true,max=1e8){
 const raw=p[k],v=Number(raw);
 if(raw===""||raw===null||raw===undefined||!Number.isFinite(v)||v<0||(positive&&v<=0)||v>max)throw Error("សូមបញ្ចូលលេខត្រឹមត្រូវ / Invalid "+k);
 return v;
}
function integer(p,k){const val=n(p,k);if(!Number.isInteger(val))throw Error("ចំនួនសរសៃ ឬធាតុ ត្រូវជាចំនួនគត់ / "+k);return val;}
function mm(v){return v/1000;}
function fmt(x){return Number(x).toLocaleString("en-US",{maximumFractionDigits:5});}
function steelWeight(d){return d*d/162.2;}
function barGroup(name,dia,eachLength,barCount,members,waste,detail){
 if(barCount<0||!Number.isFinite(barCount)||barCount>1e8||eachLength<0||!Number.isFinite(eachLength))throw Error("បរិមាណដែកមិនត្រឹមត្រូវ");
 const length=eachLength*barCount*members,net=length*steelWeight(dia),order=net*(1+waste);
 return {name,dia,eachLength,barCount,members,length,net,order,detail};
}
function compute(v){
 const p=current(v),type=v.type,quantity=integer(p,"number"),waste=n(p,"waste",false,100)/100;
 const groups=[];
 const add=(name,dia,length,count,detail="")=>groups.push(barGroup(name,n({d:dia},"d"),length,count,quantity,waste,detail));
 let method="",meta=[];
 const maxbars=(x,label)=>{if(!Number.isInteger(x)||x<1||x>1e7)throw Error("ចំនួនដែក "+label+" ត្រូវជាចំនួនគត់");return x;};
 const barCount=(dist,spacing)=>Math.ceil(dist/spacing)+1;
 if(type==="column"||type==="beam"){
  const height=n(p,type==="column"?"height":"length");
  const sectionW=mm(n(p,"width")),sectionD=mm(n(p,"depth")),cover=mm(n(p,"cover",false));
  const tieDia=n(p,"tieDia"),tieSpacing=mm(n(p,"tieSpacing")),hook=mm(n(p,"tieHook",false));
  const tieW=sectionW-2*cover-mm(tieDia),tieD=sectionD-2*cover-mm(tieDia);
  if(tieW<=0||tieD<=0)throw Error("ទទឹង/ជម្រៅតូចពេកធៀបនឹង Concrete Cover និងដែកកង");
  const inside=height-2*cover;
  if(inside<=0)throw Error("Concrete Cover ធំពេក");
  const ties=barCount(inside,tieSpacing);
  const tieLength=2*(tieW+tieD)+hook;
  const mainDia=n(p,"mainDia"),mainLen=height+n(p,"mainExtra",false);
  if(type==="column"){
   const count=maxbars(n(p,"mainBars"),"Main");
   add("ដែកមេសសរ / Column Main",mainDia,mainLen,count,"Ø"+fmt(mainDia)+"; "+fmt(count)+" bars × "+fmt(mainLen)+" m");
  }else{
   const top=maxbars(n(p,"topBars"),"Top"),bottom=maxbars(n(p,"bottomBars"),"Bottom");
   add("ដែកមេខាងលើ / Beam Top",mainDia,mainLen,top,fmt(top)+" bars × "+fmt(mainLen)+" m");
   add("ដែកមេខាងក្រោម / Beam Bottom",mainDia,mainLen,bottom,fmt(bottom)+" bars × "+fmt(mainLen)+" m");
  }
  add(type==="column"?"ដែកកងសសរ / Column Ties":"ដែកកងធ្នឹម / Beam Stirrups",tieDia,tieLength,ties,fmt(ties)+" ties × "+fmt(tieLength)+" m");
  meta=[["ចំនួនកងក្នុង ១ ធាតុ",ties,"No."],["ប្រវែងកងនីមួយៗ",tieLength,"m"]];
  method="Tie count = ceil(("+fmt(height)+" − 2×"+fmt(cover)+") / "+fmt(tieSpacing)+") + 1 = "+fmt(ties)+"\nTie length = 2×("+fmt(tieW)+" + "+fmt(tieD)+") + "+fmt(hook)+" = "+fmt(tieLength)+" m (simplified centerline)";
 }else if(type==="slab"||type==="footing"){
  const L=n(p,"length"),W=n(p,"width"),cover=mm(n(p,"cover",false)),layers=Number(p.layers);
  if(![1,2].includes(layers))throw Error("សូមជ្រើសស្រទាប់ដែក ១ ឬ ២");
  const effL=L-2*cover,effW=W-2*cover;
  if(effL<=0||effW<=0)throw Error("Concrete Cover ធំជាងផ្ទៃសំណង់");
  const ms=mm(n(p,"mainSpacing")),ds=mm(n(p,"distSpacing"));
  const mainCount=barCount(effW,ms)*layers,distCount=barCount(effL,ds)*layers;
  const mainLen=effL+n(p,"extraMain",false),distLen=effW+n(p,"extraDist",false);
  const prefix=type==="slab"?"Slab":"Footing";
  add("ដែកទិសបណ្ដោយ / "+prefix+" Main",n(p,"mainDia"),mainLen,mainCount,fmt(mainCount)+" bars × "+fmt(mainLen)+" m");
  add("ដែកទិសទទឹង / "+prefix+" Cross",n(p,"distDia"),distLen,distCount,fmt(distCount)+" bars × "+fmt(distLen)+" m");
  meta=[["ដែកទិសបណ្ដោយក្នុង ១ ធាតុ",mainCount,"No."],["ដែកទិសទទឹងក្នុង ១ ធាតុ",distCount,"No."],["ចំនួនស្រទាប់",layers,"No."]];
  method="Main count = (ceil(("+fmt(W)+" − 2×"+fmt(cover)+") / "+fmt(ms)+") + 1) × "+layers+"\nCross count = (ceil(("+fmt(L)+" − 2×"+fmt(cover)+") / "+fmt(ds)+") + 1) × "+layers;
 }else if(type==="wall"){
  const L=n(p,"length"),H=n(p,"height"),cover=mm(n(p,"cover",false)),faces=Number(p.faces);
  if(![1,2].includes(faces))throw Error("សូមជ្រើស ១ ឬ ២ ផ្ទៃ");
  const effL=L-2*cover,effH=H-2*cover;
  if(effL<=0||effH<=0)throw Error("Concrete Cover ធំពេក");
  const vs=mm(n(p,"vertSpacing")),hs=mm(n(p,"horizSpacing"));
  const vCount=barCount(effL,vs)*faces,hCount=barCount(effH,hs)*faces;
  const vl=effH+n(p,"vertExtra",false),hl=effL+n(p,"horizExtra",false);
  add("ដែកបញ្ឈរ / Wall Vertical",n(p,"vertDia"),vl,vCount,fmt(vCount)+" bars × "+fmt(vl)+" m");
  add("ដែកដេក / Wall Horizontal",n(p,"horizDia"),hl,hCount,fmt(hCount)+" bars × "+fmt(hl)+" m");
  meta=[["ចំនួនដែកបញ្ឈរ",vCount,"No."],["ចំនួនដែកដេក",hCount,"No."]];
  method="Vertical bars = (ceil(Effective Length / Vertical Spacing) + 1) × "+faces+" faces\nHorizontal bars = (ceil(Effective Height / Horizontal Spacing) + 1) × "+faces+" faces";
 }else if(type==="pile"){
  const height=n(p,"height"),diam=mm(n(p,"diameter")),cover=mm(n(p,"cover",false)),helixDia=mm(n(p,"helixDia")),pitch=mm(n(p,"helixSpacing"));
  const centerDiam=diam-2*cover-helixDia;
  if(centerDiam<=0)throw Error("Diameter Cage តូចពេកធៀបនឹង Cover");
  const mainLen=height+n(p,"mainExtra",false);
  const turns=height/pitch,helicalLen=turns*Math.hypot(Math.PI*centerDiam,pitch)+n(p,"helixExtra",false);
  const mainCount=maxbars(n(p,"mainBars"),"Main");
  add("ដែកមេសសរគ្រឹះ / Pile Main",n(p,"mainDia"),mainLen,mainCount,fmt(mainCount)+" bars × "+fmt(mainLen)+" m");
  add("ដែក Spiral / Pile Helix",n(p,"helixDia"),helicalLen,1,fmt(turns)+" turns × "+fmt(Math.hypot(Math.PI*centerDiam,pitch))+" m/turn");
  meta=[["ចំនួនជុំ Spiral",turns,"turns"],["ប្រវែង Spiral ក្នុង ១ Cage",helicalLen,"m"]];
  method="Spiral length ≈ (Cage Height / Pitch) × √[(π × Helix center diameter)² + Pitch²] + End allowance";
 }else if(type==="stair"){
  add("ដែកមេជណ្ដើរ / Stair Main",n(p,"mainDia"),n(p,"mainLen"),maxbars(n(p,"mainBars"),"Main"),"From BBS");
  add("ដែកចែកជណ្ដើរ / Stair Distribution",n(p,"distDia"),n(p,"distLen"),maxbars(n(p,"distBars"),"Distribution"),"From BBS");
  method="Total Weight = Σ[Diameter²/162.2 × Bar Length × Number × Members × (1+Waste)]";
 }else{
  let count;
  if(p.mode==="spacing"){
   const available=n(p,"span")-2*mm(n(p,"cover",false));
   if(available<=0)throw Error("Concrete cover ធំពេក");
   count=barCount(available,mm(n(p,"spacing")));
  }else count=maxbars(n(p,"count"),"Count");
  add("ដែកតាម BBS / Manual Rebar",n(p,"dia"),n(p,"len")+n(p,"extra",false),count,fmt(count)+" bars");
  meta=[["ចំនួនដែកក្នុង ១ ធាតុ",count,"No."]];
  method="Unit Weight = Diameter²/162.2 kg/m; Total = Unit Weight × Bar Length × Count × Members × (1+Waste)";
 }
 const total=groups.reduce((acc,g)=>acc+g.order,0);
 if(!Number.isFinite(total)||total>1e12)throw Error("បរិមាណលើសកម្រិត");
 const sumLength=groups.reduce((acc,g)=>acc+g.length,0);
 const metric=[["ទម្ងន់សរុប",total,"kg"],["ទម្ងន់ជាតោន",total/1000,"t"],["ប្រវែងដែកសរុប",sumLength,"m"],["ចំនួនធាតុសំណង់",quantity,"No."]].concat(meta);
 const detail=types.find(x=>x[0]===type)?.[1]||type;
 const lines=groups.map(g=>({title:g.name+" Ø"+fmt(g.dia)+" mm",qty:Number(g.order.toFixed(5)),unit:"kg",detail:g.detail+" · "+quantity+" members"}));
 const formula="Unit weight Ød = d² ÷ 162.2 (kg/m)\n"+method+"\n"+groups.map(g=>g.name+": Ø"+fmt(g.dia)+" × "+fmt(g.barCount)+" bars × "+fmt(g.eachLength)+" m × "+quantity+" members = "+fmt(g.order)+" kg (incl. "+fmt(waste*100)+"%)").join("\n");
 return {title:"ទម្ងន់ដែកសរុប / Total Steel",amount:total,unit:"kg",detail,metrics:metric,formula,lines};
}
root.MiiRebarDetail={types,defaults:defs,current,fields,calculate:compute,info:v=>info[(v.type&&defs[v.type])?v.type:"column"]};
})(typeof window!=="undefined"?window:globalThis);