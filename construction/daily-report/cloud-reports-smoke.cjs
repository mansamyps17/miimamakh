"use strict";
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const path=require("node:path");
const base=__dirname;
const html=fs.readFileSync(path.join(base,"index.html"),"utf8");
const source=fs.readFileSync(path.join(base,"cloud-reports.js"),"utf8");
new vm.Script(source,{filename:"cloud-reports.js"});
assert(html.includes('id="googleLogin"')&&html.includes('id="driveSave"')&&html.includes('id="driveReports"'));
assert(html.includes('id="cloudReportsPanel"')&&html.includes('id="cloudAccount"'));
assert(html.includes('id="cloudReportsSearch"')&&html.includes('id="cloudReportsMeta"'),"Searchable year/month library UI");
assert(!html.includes('id="cloudNewReport"')&&!html.includes('id="loadDemo"'),"Remove demo and new report actions");
assert(source.includes('$("googleLogin").hidden=connected'),"Hide reconnect while Drive is authorized");
assert(source.includes('function renderReportFolders()'),"Render reports grouped by year/month");
assert(!source.includes('all.length<500'),"Read all pages instead of the old 500 report limit");
assert(html.includes("cloud-reports.js?v="));
assert(html.includes("firebase-auth-compat.js")&&html.includes("firebase-firestore-compat.js"));
assert(html.includes("const DB_NAME='ConstructionDailyReportOfflineV2'"),"Preserve older IndexedDB database");
assert(html.includes("window.MiiReportBridge"),"Bridge should retain current report editor");
assert(html.includes("safeArchiveData(data)"),"Restored Drive report images and rows should be validated");
const autosave=html.match(/function scheduleAutoSave\(immediate=false\)\{([\s\S]*?)\n\}/);
assert(autosave,"Manual save scheduling shim must exist");
assert(!autosave[1].includes("persistDraft("),"No auto persistence allowed");
assert(!autosave[1].includes("dbWrite("),"No IndexedDB auto persistence allowed");
assert(!autosave[1].includes("writeTextFallback("),"No localStorage auto persistence allowed");
assert(!/pagehide.*persistDraft\(false\)/.test(html),"No background writes on closing window");
assert(!/visibilitychange.*persistDraft\(false\)/.test(html),"No background writes when phone sleeps");
assert(!source.includes("setInterval(")&&!source.includes("onbeforeunload"),"No background sync");
assert(source.includes('p.addScope(DRIVE_SCOPE)'),"Use least privilege Drive file scope");
assert(source.includes('result?.credential?.accessToken'),"Firebase compat popup access token must come from result.credential");
assert(source.includes('nav')===false,"Cloud save is not a browser-triggered local download");
assert(source.includes('config.db.collection("users").doc(config.user.uid)'),"Firestore metadata path must be per user UID");
assert(source.includes('config.docId=id'),"Subsequent Save must update same Drive report");
assert(source.includes('window.MiiReportBridge.loadState(obj.data)'),"Drive reports must reopen in editor");
assert(source.includes('createDriveFile')&&source.includes('updateDriveFile'),"Manual save should create and update Drive documents");
const all=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(x=>x[1]).filter(Boolean);
for(let i=0;i<all.length;i++)new vm.Script(all[i],{filename:"index-inline-"+i+".js"});
console.log("PASS: Google sign-in, per-user Drive save/reopen, no automatic persistence, legacy draft preserved, valid inline JS.");


// Exercise actual cloud JS with mock Google Drive pagination, DOM grouping and auth.
async function testCloudLibrary(){
 const nodes=new Map(),calls=[];
 function el(tag="div"){
  return {tag,children:[],listeners:{},hidden:false,disabled:false,open:false,value:"",textContent:"",title:"",dataset:{},
   append(...items){this.children.push(...items);},
   appendChild(item){this.children.push(item);return item;},
   replaceChildren(...items){this.children=items;},
   addEventListener(event,fn){this.listeners[event]=fn;},
   setAttribute(){}
  };
 }
 const document={getElementById(id){if(!nodes.has(id))nodes.set(id,el(id));return nodes.get(id);},createElement:el};
 const firebaseAuth={
  signInWithPopup:async()=>({user:{uid:"uid1",displayName:"Tester",email:"test@example.com"},credential:{accessToken:"token-ok"}}),
  onAuthStateChanged(fn){fn(null);},
  signOut:async()=>{}
 };
 function auth(){return firebaseAuth;}
 auth.GoogleAuthProvider=class {
  addScope(scope){assert.equal(scope,"https://www.googleapis.com/auth/drive.file");}
  setCustomParameters(){}
  static credentialFromResult(){return null;}
 };
 const firebase={apps:[],initializeApp(cfg){this.apps.push(cfg)},auth,firestore:()=>({})};
 const reports=[
  {id:"dec",name:"2026-12-02 - Building Project A.json",modifiedTime:"2026-12-02T10:00:00Z"},
  {id:"oct",name:"2026-10-05 - Bridge.json",modifiedTime:"2026-12-07T10:00:00Z"},
  {id:"jan7",name:"2025-01-07 - Old Project.json",modifiedTime:"2026-12-08T10:00:00Z"},
  {id:"jan3",name:"2025-01-03 - Older Project.json",modifiedTime:"2025-01-04T10:00:00Z"}
 ];
 const fetch=async (uri,options={})=>{
  calls.push(uri);
  let data;
  if(uri.includes("/__/firebase/init.json"))data={apiKey:"key",authDomain:"test",projectId:"test"};
  else if(new URL(uri).searchParams.get("pageSize")==="1"){assert.equal(options.headers.Authorization,"Bearer token-ok");data={files:[]};}
  else if(new URL(uri).searchParams.get("q")?.includes("mimeType = 'application/vnd.google-apps.folder'"))data={files:[{id:"folder"}]};
  else if(new URL(uri).searchParams.get("q")?.includes("'folder' in parents")){
   assert(uri.includes("pageSize=1000"),"Use Drive pagination with 1000 page size");
   data=uri.includes("pageToken=next")?{files:reports.slice(2)}:{files:reports.slice(0,2),nextPageToken:"next"};
  }else throw Error("Unexpected fetch "+uri);
  return {ok:true,status:200,json:async()=>data};
 };
 const window={firebase};
 vm.runInNewContext(source,{document,window,firebase,fetch,Date,URLSearchParams,console,confirm:()=>true});
 await new Promise(resolve=>setImmediate(resolve));
 await document.getElementById("googleLogin").listeners.click();
 assert.equal(document.getElementById("googleLogin").hidden,true,"Hide reconnect button after authorization");
 assert.equal(document.getElementById("driveReports").disabled,false);
 await document.getElementById("driveReports").listeners.click();
 const root=document.getElementById("cloudReportsList"),meta=document.getElementById("cloudReportsMeta");
 assert.equal(root.children.length,2,"All years displayed");
 assert.equal(root.children[0].children[0].children[0].textContent,"📁 ឆ្នាំ 2026");
 assert.equal(root.children[1].children[0].children[0].textContent,"📁 ឆ្នាំ 2025");
 assert.equal(root.children[0].open,true,"Newest year expanded");
 assert.equal(root.children[1].open,false,"Older year collapsible");
 const months=root.children[0].children[1].children;
 assert.equal(months.length,2,"Distinct months displayed");
 assert.equal(months[0].children[0].children[0].textContent,"📁 ខែធ្នូ (12/2026)");
 assert.equal(months[1].children[0].children[0].textContent,"📁 ខែតុលា (10/2026)","Sort by report date in filename, not Drive modification time");
 assert.equal(months[0].children[1].children[0].children[0].children[0].textContent,"2026-12-02 - Building Project A");
 assert(meta.textContent.includes("4 / 4"),"Pagination preserves all 4 reports");
 const search=document.getElementById("cloudReportsSearch");
 search.value="2025";search.listeners.input();
 assert.equal(root.children.length,1,"Search narrows year folders");
 assert(meta.textContent.includes("2 / 4"),"Search counts match");
 assert(calls.filter(u=>new URL(u,"https://miimamadailyreport.web.app").searchParams.get("q")?.includes("'folder' in parents")).length===2,"Fetches all Drive pages");
}
testCloudLibrary().then(()=>console.log("PASS: all-pages Drive list, year/month groups, chronological sort, search, connected UI")).catch(err=>{console.error(err);process.exitCode=1});
