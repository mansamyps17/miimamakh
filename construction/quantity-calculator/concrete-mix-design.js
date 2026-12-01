"use strict";
/* Preliminary concrete material estimate, absolute-volume mass balance.
 * Strength grade selects ONLY illustrative starting w/c assumptions, NOT achieved strength.
 * Batch design, durability, aggregate grading, moisture and trial tests are essential. */
(function(root){
const grades={C15:{mpa:15,wc:.65},C20:{mpa:20,wc:.58},C25:{mpa:25,wc:.53},C30:{mpa:30,wc:.48},C35:{mpa:35,wc:.44},C40:{mpa:40,wc:.40},custom:{mpa:30,wc:.48}};
const defaults={volume:1,grade:"C30",strength:30,wc:.48,waterPerM3:180,airPercent:2,sandShare:42,cementSg:3.15,sandSg:2.65,stoneSg:2.70,sandMoisture:0,stoneMoisture:0,sandBulk:1600,stoneBulk:1500,bag:50,waste:0};
const F=(id,label,value,unit="",help="",wide=false)=>({id,label,default:value,type:"number",unit,help,wide});
const S=(id,label,opts,wide=false)=>({id,label,type:"select",opts,wide});
const fmt=(v,n=3)=>Number(v).toLocaleString("en-US",{maximumFractionDigits:n});
const line=(title,qty,unit,detail)=>({title,qty:Number(qty.toFixed(5)),unit,detail});
function ensure(v){
 if(!v||typeof v!=="object")throw Error("Missing Concrete Mix data");
 for(const [k,x] of Object.entries(defaults))if(v[k]===undefined||v[k]===null)v[k]=x;
 if(!Object.prototype.hasOwnProperty.call(grades,v.grade))v.grade="C30";
 return v;
}
function setGrade(v,newGrade){
 ensure(v);
 if(!Object.prototype.hasOwnProperty.call(grades,newGrade))return;
 v.grade=newGrade;
 if(newGrade!=="custom"){v.wc=grades[newGrade].wc;v.strength=grades[newGrade].mpa;}
}
function fields(data){
 const v=ensure(data),types=Object.keys(grades).map(k=>[k,k==="custom"?"Custom / កំណត់កម្លាំងផ្ទាល់":k+" — "+grades[k].mpa+" MPa"]);
 const result=[
  F("volume","បរិមាណបេតុង / Concrete Volume",v.volume,"m³","ឧ. 1 m³ ជាបរិមាណបេតុងស្រស់ដែលត្រូវការពិត"),
  S("grade","កម្លាំងបេតុងគោលដៅ (28 days)",types),
  ...(v.grade==="custom"?[F("strength","កម្លាំងគោលដៅ / Specified Strength",v.strength,"MPa")]:[]),
  F("wc","អនុបាតទឹក/ស៊ីម៉ង់ / Water-Cement Ratio",v.wc,"w/c","អនុបាតមាឌទឹកមិនមែនទេ — គិតជា mass; ត្រូវកំណត់ដោយ Mix Design ពិត"),
  F("waterPerM3","ទឹកសម្រាប់ 1 m³ / Effective Mixing Water",v.waterPerM3,"L/m³","គំរូប៉ាន់ស្មាន 180 L/m³; ត្រូវពិនិត្យ Slump, Aggregate, Admixture"),
  F("bag","ទម្ងន់ស៊ីម៉ង់មួយបាវ / Bag Weight",v.bag,"kg/bag"),
  F("waste","Allowance / Extra Volume",v.waste,"%","បន្ថែមបរិមាណលើសសម្រាប់ចាក់បេតុង"),
  F("sandShare","ចំណែកខ្សាច់ក្នុងមាឌ Aggregate",v.sandShare,"%","សន្មត់ 42% នៃមាឌ aggregate សរុប"),
  F("airPercent","មាឌខ្យល់ / Assumed Air",v.airPercent,"%","សន្មត់ non-air-entrained concrete 2%"),
  F("sandMoisture","ទឹកសេរីក្នុងខ្សាច់ / Sand Free Moisture",v.sandMoisture,"%","ទឹកលើស SSD (% នៃម៉ាសខ្សាច់ SSD); 0 បើមិនដឹង"),
  F("stoneMoisture","ទឹកសេរីក្នុងថ្ម / Stone Free Moisture",v.stoneMoisture,"%","ទឹកលើស SSD (% នៃម៉ាសថ្ម SSD); 0 បើមិនដឹង"),
  F("cementSg","Specific Gravity ស៊ីម៉ង់",v.cementSg,"SG","គំរូ 3.15"),
  F("sandSg","Specific Gravity ខ្សាច់ (SSD)",v.sandSg,"SG","គំរូ 2.65"),
  F("stoneSg","Specific Gravity ថ្ម (SSD)",v.stoneSg,"SG","គំរូ 2.70"),
  F("sandBulk","Bulk Density ខ្សាច់ (សម្រាប់ប៉ាន់ស្មានមាឌ)",v.sandBulk,"kg/m³","ប្រើប៉ាន់ស្មាន Loose m³ តែប៉ុណ្ណោះ — មិនមែនទំហំផ្ទុកពិត"),
  F("stoneBulk","Bulk Density ថ្ម (សម្រាប់ប៉ាន់ស្មានមាឌ)",v.stoneBulk,"kg/m³","ប្រើប៉ាន់ស្មាន Loose m³ តែប៉ុណ្ណោះ")
 ];
 const advanced=new Set(["wc","waterPerM3","bag","waste","sandShare","airPercent","sandMoisture","stoneMoisture","cementSg","sandSg","stoneSg","sandBulk","stoneBulk"]);
 result.forEach(f=>{if(advanced.has(f.id))f.advanced=true;});
 return result;
}
function n(v,key,min,max){
 const raw=v[key],x=Number(raw);
 if(raw===""||raw===null||raw===undefined||!Number.isFinite(x)||x<min||x>max)throw Error("សូមពិនិត្យ "+key+" — Invalid input");
 return x;
}
function calculate(input){
 const v=ensure(input);
 const volume=n(v,"volume",.00001,1e5),waste=n(v,"waste",0,30),batch=volume*(1+waste/100);
 const strength=v.grade==="custom"?n(v,"strength",5,80):grades[v.grade].mpa;
 const wc=n(v,"wc",.25,.85),waterRate=n(v,"waterPerM3",110,250);
 const air=n(v,"airPercent",0,12)/100,sandShare=n(v,"sandShare",15,70)/100;
 const cementSG=n(v,"cementSg",2.5,3.5),sandSG=n(v,"sandSg",2,3.3),stoneSG=n(v,"stoneSg",2,3.3);
 const moistureSand=n(v,"sandMoisture",0,20)/100,moistureStone=n(v,"stoneMoisture",0,20)/100;
 const sandBulk=n(v,"sandBulk",800,2500),stoneBulk=n(v,"stoneBulk",800,2500),bag=n(v,"bag",10,100);
 const waterRateKg=waterRate;
 const cementRate=waterRateKg/wc;
 const waterVol=waterRateKg/1000,cementVol=cementRate/(cementSG*1000),aggregateVol=1-waterVol-cementVol-air;
 if(aggregateVol<=0.05)throw Error("មាឌស៊ីម៉ង់ ទឹក និងខ្យល់លើស 1 m³; សូមពិនិត្យ Parameter");
 const sandRate=aggregateVol*sandShare*sandSG*1000;
 const stoneRate=aggregateVol*(1-sandShare)*stoneSG*1000;
 const cement=cementRate*batch,sandSSD=sandRate*batch,stoneSSD=stoneRate*batch,waterEffective=waterRateKg*batch;
 const sandFreeWater=sandSSD*moistureSand,stoneFreeWater=stoneSSD*moistureStone;
 const waterAdd=waterEffective-sandFreeWater-stoneFreeWater;
 if(waterAdd<0)throw Error("ទឹកពីខ្សាច់/ថ្មលើសទឹកគោលដៅ។ សូមកែ Free Moisture ឬទឹកបន្ថែម មុនលាយ");
 const bagsExact=cement/bag,bagsBuy=Math.ceil(bagsExact-1e-10);
 const sandWet=sandSSD*(1+moistureSand),stoneWet=stoneSSD*(1+moistureStone);
 const looseSand=sandSSD/sandBulk,looseStone=stoneSSD/stoneBulk;
 const type=(v.grade==="custom"?"Custom":v.grade)+" · "+fmt(strength)+" MPa target · "+fmt(batch)+" m³";
 const metrics=[
  ["ស៊ីម៉ង់ / Cement",cement,"kg"],
  ["ខ្សាច់មានសំណើម / Sand to Batch",sandWet,"kg"],
  ["ថ្មមានសំណើម / Aggregate to Batch",stoneWet,"kg"],
  ["ទឹកត្រូវចាក់បន្ថែម / Water to Add",waterAdd,"L"],
  ["បេតុងត្រូវចាក់ / Order Volume",batch,"m³"],
  ["កម្លាំងគោលដៅ (មិនធានា)",strength,"MPa"],
  ["ស៊ីម៉ង់គិតជាបាវ (មិនបង្គត់)",bagsExact,"bags"],
  ["ស៊ីម៉ង់ត្រូវទិញ (បាវពេញ)",bagsBuy,"bags"],
  ["ខ្សាច់មូលដ្ឋាន SSD / Sand",sandSSD,"kg"],
  ["ខ្សាច់ប៉ាន់ស្មានមាឌ Loose",looseSand,"m³"],
  ["ថ្មមូលដ្ឋាន SSD / Coarse Aggregate",stoneSSD,"kg"],
  ["ថ្មប៉ាន់ស្មានមាឌ Loose",looseStone,"m³"],
  ["ទឹកមានប្រសិទ្ធភាពត្រូវការ / Effective Water",waterEffective,"L"],
  ["ទឹកសេរីពីខ្សាច់/ថ្ម",sandFreeWater+stoneFreeWater,"L"],
  ["អនុបាតទឹក/ស៊ីម៉ង់ / w/c",wc,"ratio"],
  ["Aggregate absolute volume ក្នុង 1 m³",aggregateVol,"m³"]
 ];
 const formula="PRELIMINARY ESTIMATE ONLY — NOT AN APPROVED C"+fmt(strength)+" MIX DESIGN\n"+
 "Concrete to batch = "+fmt(volume)+" × (1+"+fmt(waste)+"%) = "+fmt(batch)+" m³\n"+
 "Assumed w/c (by mass) = "+fmt(wc)+"; Effective water = "+fmt(waterRateKg)+" L/m³\n"+
 "Cement/m³ = "+fmt(waterRateKg)+" ÷ "+fmt(wc)+" = "+fmt(cementRate)+" kg/m³\n"+
 "Aggregate absolute volume/m³ = 1 − "+fmt(waterVol)+" water − "+fmt(cementVol)+" cement − "+fmt(air)+" air = "+fmt(aggregateVol)+" m³\n"+
 "Sand SSD/m³ = "+fmt(aggregateVol)+" × "+fmt(sandShare*100)+"% × "+fmt(sandSG)+" × 1000 = "+fmt(sandRate)+" kg\n"+
 "Stone SSD/m³ = "+fmt(aggregateVol)+" × "+fmt((1-sandShare)*100)+"% × "+fmt(stoneSG)+" × 1000 = "+fmt(stoneRate)+" kg\n"+
 "Total external water = "+fmt(waterEffective)+" − "+fmt(sandFreeWater)+" (sand free water) − "+fmt(stoneFreeWater)+" (stone free water) = "+fmt(waterAdd)+" L\n"+
 "Actual trial batches, slump, gradation, absorption, durability and 28-day strength tests are required; selected grade does NOT predict the achieved strength.";
 const lines=[
  line("ស៊ីម៉ង់ / Cement · "+v.grade,bagsBuy,"bags",fmt(cement)+" kg exact; "+fmt(bag)+" kg/bag; target "+fmt(strength)+" MPa (NOT verified)"),
  line("ខ្សាច់ / Sand · "+v.grade,sandWet,"kg",fmt(sandSSD)+" kg SSD · "+fmt(looseSand)+" m³ loose approx; "+fmt(moistureSand*100)+"% free moisture"),
  line("ថ្ម / Coarse Aggregate · "+v.grade,stoneWet,"kg",fmt(stoneSSD)+" kg SSD · "+fmt(looseStone)+" m³ loose approx; "+fmt(moistureStone*100)+"% free moisture"),
  line("ទឹកចាក់បន្ថែម / Water to Add · "+v.grade,waterAdd,"L",fmt(waterEffective)+" L effective total incl. moisture; w/c "+fmt(wc))
 ];
 return {title:"ស៊ីម៉ង់ត្រូវទិញ (គំរូប៉ាន់ស្មាន)",amount:bagsBuy,unit:"បាវ / bags",detail:type,metrics,formula,lines};
}
const info={
 title:"លាយបេតុងតាមកម្លាំងគោលដៅ / Preliminary Mix",
 intro:"បញ្ចូលបរិមាណ (m³) និងជ្រើស C30 (30 MPa) ឬកម្លាំងផ្សេង។ លទ្ធផលប៉ាន់ស្មានស៊ីម៉ង់ ខ្សាច់ ថ្ម និងទឹក តាមវិធីមាឌពិត (Absolute Volume) និង w/c ដែលអ្នកអាចកែបាន។",
 note:"⚠ ការជ្រើស C30 មិនមានន័យថាបេតុងដែលលាយទទួលបានកម្លាំង 30 MPa ទេ។ សន្មត់ w/c តាម Grade គឺសម្រាប់ផ្ដើមប៉ាន់ស្មាន ប៉ុណ្ណោះ។ ត្រូវប្រើ Mix Design ដែលអនុម័ត និង Trial Mix/Compressive Tests; ពិនិត្យ Slump, Aggregate Grading, Durability, Admixtures, និង Moisture មុនចាក់បេតុង។"
};
root.MiiConcreteMix={grades,defaults,ensure,setGrade,fields,calculate,info};
})(typeof window!=="undefined"?window:globalThis);
