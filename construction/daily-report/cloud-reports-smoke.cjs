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
assert(source.includes('$("googleLogin").hidden=!!user'),"Keep account signed in after browser refresh");
assert(source.includes("setPersistence(firebase.auth.Auth.Persistence.LOCAL)"),"Persist Firebase sign-in");
assert(source.includes("await authorizeDrive()"),"Authorize Drive from explicit Save/My Reports click");
assert(source.includes("editingSameReport"),"Prevent accidental overwrites across changed report dates");
assert(source.includes('const q="trashed = false"'),"Find app-visible JSON files across folders");
assert(source.includes("listLegacyArchives"),"Include legacy browser archives without auto-upload");
assert(html.includes("async listLegacyArchives()")&&html.includes("async openLegacyArchive(id)"),"Preserve local archive access");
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



async function testCloudLibrary(){
 const nodes=new Map(),calls=[],uploads=[],authCalls=[];
 function el(tag="div"){return {tag,children:[],listeners:{},hidden:false,disabled:false,open:false,value:"",textContent:"",title:"",dataset:{},
  append(...items){this.children.push(...items)},appendChild(item){this.children.push(item);return item},replaceChildren(...items){this.children=items},
  addEventListener(event,fn){this.listeners[event]=fn},setAttribute(){}};
 }
 const document={getElementById(id){if(!nodes.has(id))nodes.set(id,el(id));return nodes.get(id)},createElement:el};
 const user={uid:"uid1",email:"test@example.com",displayName:"Test User"};
 let authStateReady;const authStateRestored=new Promise(resolve=>authStateReady=resolve);
 const signedIn={signInWithPopup:async provider=>{authCalls.push("popup");return {user,credential:{accessToken:"drive-token"}};},
  setPersistence:async p=>{assert.equal(p,"local")},onAuthStateChanged(fn){setImmediate(()=>{fn(user);authStateReady()})},signOut:async()=>{}};
 function auth(){return signedIn;}
 auth.Auth={Persistence:{LOCAL:"local"}};
 auth.GoogleAuthProvider=class{addScope(s){assert.equal(s,"https://www.googleapis.com/auth/drive.file")}setCustomParameters(){}
  static credentialFromResult(){return null}};
 function firestore(){return {collection(){throw Error("Firestore metadata optional in smoke test")}};}
 firestore.FieldValue={serverTimestamp:()=>0};
 const firebase={apps:[],initializeApp(c){this.apps.push(c)},auth,firestore};
 const driveFiles=[
  {id:"dec",name:"2026-12-02 - Building Project A.json",modifiedTime:"2026-12-02T10:00:00Z"},
  {id:"oct",name:"2026-10-05 - Bridge.json",modifiedTime:"2026-12-07T10:00:00Z"},
  {id:"jan",name:"2025-01-07 - Old Project.json",modifiedTime:"2026-12-08T10:00:00Z"}
 ];
 const state={project:"Building Project A",date:"2026-12-02",photos:[],manpower:[],equipment:[]};
 let localOpened=false;
 const window={firebase,MiiReportBridge:{
  isDirty:()=>false,
  getState:()=>JSON.parse(JSON.stringify(state)),
  markSaved:()=>{},
  loadState:()=>{},
  listLegacyArchives:async()=>[{id:"report:old",date:"2024-06-03",project:"Local Archive",updatedAt:1730000000000}],
  openLegacyArchive:async id=>{assert.equal(id,"report:old");localOpened=true;state.project="Local Archive";state.date="2024-06-03";}
 }};
 const fetch=async (uri,options={})=>{
  calls.push({uri,method:options.method||"GET"});
  let data;
  const url=new URL(uri,"https://miimamadailyreport.web.app");
  const q=url.searchParams.get("q")||"";
  if(uri.includes("/__/firebase/init.json"))data={apiKey:"key",authDomain:"test",projectId:"test"};
  else if(url.searchParams.get("pageSize")==="1"){assert.equal(options.headers.Authorization,"Bearer drive-token");data={files:[]};}
  else if(q==="trashed = false"){data=url.searchParams.get("pageToken")==="next"?{files:driveFiles.slice(2)}:{files:driveFiles.slice(0,2),nextPageToken:"next"};}
  else if(q.includes("mimeType = 'application/vnd.google-apps.folder'"))data={files:[{id:"folder"}]};
  else if(uri.includes("/upload/drive/v3/files")&&options.method==="POST"){uploads.push({filename:state.date,project:state.project});data={id:"upload"+uploads.length};}
  else if(uri.includes("/upload/drive/v3/files/")&&options.method==="PATCH")data={id:"upload"+uploads.length};
  else if(options.method==="PATCH")data={id:"upload"+uploads.length};
  else throw Error("Unexpected URL "+uri);
  return {ok:true,status:200,json:async()=>data};
 };
 vm.runInNewContext(source,{document,window,firebase,fetch,Date,URL,URLSearchParams,Blob,console,confirm:()=>true});
 await authStateRestored;
 assert.equal(document.getElementById("googleLogin").hidden,true,"Firebase account remains signed in after refresh");
 assert.equal(document.getElementById("driveSave").disabled,false,"Save usable after refresh");
 assert.equal(authCalls.length,0,"No popup on refresh");
 await document.getElementById("driveReports").listeners.click();
 assert.equal(authCalls.length,1,"Drive consent only requested on first user action");
 const root=document.getElementById("cloudReportsList"),meta=document.getElementById("cloudReportsMeta");
 assert.equal(root.children.length,3,"All Drive years + old Browser archive year");
 assert.equal(root.children[0].children[0].children[0].textContent,"📁 ឆ្នាំ 2026");
 assert.equal(root.children[1].children[0].children[0].textContent,"📁 ឆ្នាំ 2025");
 assert.equal(root.children[2].children[0].children[0].textContent,"📁 ឆ្នាំ 2024");
 const months=root.children[0].children[1].children;
 assert.equal(months.length,2);
 assert.equal(months[0].children[0].children[0].textContent,"📁 ខែធ្នូ (12/2026)");
 assert.equal(months[1].children[0].children[0].textContent,"📁 ខែតុលា (10/2026)");
 assert(meta.textContent.includes("4 / 4"),"All three Drive and one Browser reports visible");
 assert(calls.filter(x=>new URL(x.uri,"https://miimamadailyreport.web.app").searchParams.get("q")==="trashed = false").length===2,"Fetch all Drive pages without a folder restriction");
 const search=document.getElementById("cloudReportsSearch");
 search.value="2024";search.listeners.input();
 assert.equal(root.children.length,1,"Search includes legacy Browser reports");
 const openLocal=root.children[0].children[1].children[0].children[1].children[0].children[1];
 await openLocal.listeners.click();
 assert.equal(localOpened,true,"Old local report can open");
 assert.equal(authCalls.length,1,"No repeated OAuth popup");
 await document.getElementById("driveSave").listeners.click();
 assert.equal(uploads.length,1,"Legacy browser report saved as new Drive file on explicit click");
 state.project="Building Project A";state.date="2026-12-02";
 await document.getElementById("driveSave").listeners.click();
 assert.equal(uploads.length,2,"Changing report identity CREATES a separate file");
 state.date="2026-12-03";
 await document.getElementById("driveSave").listeners.click();
 assert.equal(uploads.length,3,"Changing report date never overwrites an earlier date");
 await document.getElementById("driveSave").listeners.click();
 assert.equal(uploads.length,3,"Saving same report again updates that file instead of duplicating");
 assert(calls.some(x=>x.uri.includes("/upload/drive/v3/files/")&&x.method==="PATCH"),"Same report update uses PATCH");
 console.log("PASS: persisted Firebase login, click-only Drive consent, all-folder files, Browser archive, non-overwrite saves");
}
testCloudLibrary().catch(err=>{console.error(err);process.exitCode=1});
