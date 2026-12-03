"use strict";
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const path=require("node:path");
const base=__dirname;
const html=fs.readFileSync(path.join(base,"index.html"),"utf8");
const source=fs.readFileSync(path.join(base,"cloud-reports.js"),"utf8");
new vm.Script(source,{filename:"cloud-reports.js"});

const homeHtml=fs.readFileSync(path.join(base,"../index.html"),"utf8");
for(const [page,markup,canonical] of [
 ["Home",homeHtml,"https://miimamadailyreport.web.app/"],
 ["Daily Report",html,"https://miimamadailyreport.web.app/daily-report/"]
]){
 assert(markup.includes('property="og:title"')&&markup.includes('property="og:description"'),page+" supports link cards");
 assert(markup.includes('property="og:url" content="'+canonical+'"'),page+" social canonical correct");
 assert(markup.includes('property="og:image" content="https://miimamadailyreport.web.app/social-preview-v2.png"'),page+" Facebook Messenger Open Graph image correct");
 assert(markup.includes('property="og:image:width" content="1200"')&&markup.includes('property="og:image:height" content="630"'),page+" social preview uses Facebook recommended large card size");
 assert(markup.includes('property="og:image:type" content="image/png"'),page+" OG type is PNG");
 assert(markup.includes('name="twitter:image" content="https://miimamadailyreport.web.app/social-preview-v2.png"'),page+" social image stays consistent");
 assert(markup.includes('name="twitter:card" content="summary_large_image"'),page+" rich-preview format");
 assert.equal((markup.match(/property="og:image"/g)||[]).length,1,"Exactly one main preview image per page");
}
const ogImage=fs.readFileSync(path.join(base,"../social-preview-v2.png"));
assert.equal(ogImage.subarray(0,8).toString("hex"),"89504e470d0a1a0a","Social preview is a real PNG (not SVG)");
assert.equal(ogImage.readUInt32BE(16),1200,"Facebook large share image width");
assert.equal(ogImage.readUInt32BE(20),630,"Facebook large share image height");
assert(ogImage.length<8*1024*1024,"Facebook/Messenger social image remains below 8MB");
 const zlib=require("node:zlib");
 // Ensure a crawler can actually decode the raster, not merely read its PNG header.
 const idats=[];let offset=8;
 while(offset<ogImage.length){
  const size=ogImage.readUInt32BE(offset),type=ogImage.toString("ascii",offset+4,offset+8);
  if(type==="IDAT")idats.push(ogImage.subarray(offset+8,offset+8+size));
  offset+=12+size;
 }
 const raw=zlib.inflateSync(Buffer.concat(idats));
 const colorType=ogImage[25],channels=({2:3,3:1,6:4})[colorType];
 assert.equal(ogImage[24],8,"PNG should have 8-bit pixels");
 assert(channels,"PNG should be RGB, indexed, or RGBA");
 assert.equal(raw.length,630*(1200*channels+1),"Decoded social banner image has full 1200px raster rows");
 console.log("PASS: redesigned 1200x630 PNG and Open Graph metadata for Home, Daily Report and Messenger.");

for(const [label,relative,canonical,target] of [
 ["Mii mama share","../share/index.html","https://miimamadailyreport.web.app/share/","https://miimamadailyreport.web.app/"],
 ["Daily Report share","./share/index.html","https://miimamadailyreport.web.app/daily-report/share/","https://miimamadailyreport.web.app/daily-report/"],
 ["Mii mama redesigned share","../share/v2/index.html","https://miimamadailyreport.web.app/share/v2/","https://miimamadailyreport.web.app/"],
 ["Daily Report redesigned share","./share/v2/index.html","https://miimamadailyreport.web.app/daily-report/share/v2/","https://miimamadailyreport.web.app/daily-report/"]
]){
 const markup=fs.readFileSync(path.join(base,relative),"utf8");
 const head=markup.split("</head>")[0];
 assert(head.includes('property="og:url" content="'+canonical+'"'),label+" has unique canonical URL to bypass existing Meta preview cache");
 assert(head.includes('<link rel="canonical" href="'+canonical+'">'),label+" has matching canonical link");
 assert(head.includes('property="og:image" content="https://miimamadailyreport.web.app/social-preview-v2.png"'),label+" serves the real image directly in HTML");
 assert(head.includes('property="og:image:width" content="1200"')&&head.includes('property="og:image:height" content="630"'),label+" specifies high-resolution image geometry");
 assert(head.includes('property="og:title"')&&head.includes('property="og:description"'),label+" supplies title and description to Messenger");
 assert(!head.includes('http-equiv="refresh"'),label+" does not redirect non-JavaScript social crawlers");
 assert(markup.includes("window.location.replace("+JSON.stringify(target)+")"),label+" sends humans to the unchanged original website");
}
console.log("PASS: new canonical Messenger sharing URLs have static OG image markup and user-only JS redirect.");


assert(html.includes('id="googleLogin"')&&html.includes('id="driveSave"')&&html.includes('id="driveReports"'));
assert(html.includes('id="cloudReportsPanel"')&&html.includes('id="cloudAccount"'));
assert(html.includes('id="cloudReportsSearch"')&&html.includes('id="cloudReportsMeta"'),"Searchable year/month library UI");
assert(!html.includes('id="cloudNewReport"')&&!html.includes('id="loadDemo"'),"Remove demo and new report actions");
assert(source.includes('$("googleLogin").hidden=!!user'),"Keep account signed in after browser refresh");
assert(source.includes("setPersistence(firebase.auth.Auth.Persistence.LOCAL)"),"Persist Firebase sign-in");
assert(source.includes("await authorizeDrive()"),"Authorize Drive from explicit Save/My Reports click");
assert(source.includes("editingSameReport"),"Prevent accidental overwrites across changed report dates");
assert(source.includes("const existing=await listReports()")&&source.includes("findDuplicateFilename(existing,snapshot.name,ownFileId)"),"Refresh all Drive report names and block duplicates before writing");
assert(source.includes("alert(warning)")&&source.includes("if(conflict)"),"Show filename conflict warning instead of silently saving");
assert(source.includes('const q="trashed = false"'),"Find app-visible JSON files across folders");
assert(source.includes("listLegacyArchives"),"Include legacy browser archives without auto-upload");
assert(html.includes("async listLegacyArchives()")&&html.includes("async openLegacyArchive(id)"),"Preserve local archive access");
assert(source.includes('function renderReportFolders()')&&source.includes('function projectName(r)'),"Render reports grouped by project/year/month");
assert(html.includes('id="cloudPreview"')&&html.includes('id="cloudEditingBar"'),"View and edit controls exist");
assert(source.includes('async function previewReport(item)')&&source.includes('async function editPreview()'),"Read-only preview before edit");
assert(source.includes('async function deleteReport(item)')&&source.includes('body:JSON.stringify({trashed:true})'),"Confirmed recoverable Drive Trash");
assert(!source.includes('method:"DELETE"'),"Never permanently delete Drive files");
assert(html.includes('async trashLegacyArchive(id)')&&html.includes("id:'trash:'+id"),"Keep deleted Browser report recoverable");

assert(!source.includes('all.length<500'),"Read all pages instead of the old 500 report limit");
assert(html.includes("cloud-reports.js?v="));
assert(html.includes("firebase-auth-compat.js")&&html.includes("firebase-firestore-compat.js"));
assert(html.includes("const DB_NAME='ConstructionDailyReportOfflineV2'"),"Preserve older IndexedDB database");
assert(html.includes("window.MiiReportBridge"),"Bridge should retain current report editor");
assert(html.includes("safeArchiveData(data)"),"Restored Drive report images and rows should be validated");
const autosave=html.match(/function scheduleAutoSave\(immediate=false\)\{([\s\S]*?)\n\}/);
assert(autosave,"Offline draft auto-recovery scheduling exists");
assert(autosave[1].includes("writeTextFallback(nextDraftTimestamp())"),"Every edit synchronously backs up text");
assert(autosave[1].includes("persistDraft(false)"),"Background IndexedDB draft snapshots are debounced");
assert(html.includes('document.addEventListener(\'visibilitychange\''),"Phone sleep triggers local draft flush");
assert(html.includes("window.addEventListener('pagehide',flushDraftOnExit)")||html.includes('window.addEventListener("pagehide",flushDraftOnExit)'),"Pagehide attempts local draft flush");
assert(html.includes("syncDraftAfterExternalLoad()"),"Switching reports keeps offline recovery coherent");
assert(!autosave[1].includes("authorizeDrive(")&&!autosave[1].includes("request("),"Autosave never writes to Google Drive");
assert(!source.includes("setInterval(")&&!source.includes("onbeforeunload"),"No background sync");
assert(source.includes('p.addScope(DRIVE_SCOPE)'),"Use least privilege Drive file scope");
assert(source.includes('result?.credential?.accessToken'),"Firebase compat popup access token must come from result.credential");
const cloudSaveBody=source.slice(source.indexOf("async function save(){"),source.indexOf("function updateEditingBar()"));
assert(cloudSaveBody.includes("await updateDriveFile")&&cloudSaveBody.includes("await createDriveFile"),"Manual Save must write to Drive");
assert(!["createObjectURL","download=","window.open(","location.href","location.assign("].some(x=>cloudSaveBody.includes(x)),"Cloud Save must not trigger a browser file download");
assert(source.includes('config.db.collection("users").doc(config.user.uid)'),"Firestore metadata path must be per user UID");
assert(source.includes('config.docId=id'),"Subsequent Save must update same Drive report");
assert(source.includes('window.MiiReportBridge.loadState(data)'),"Only explicit Edit loads Drive report into editor");
assert(source.includes('createDriveFile')&&source.includes('updateDriveFile'),"Manual save should create and update Drive documents");
assert(source.includes('async function exportReportsPdf(entries,filename,button)'),"Unified single and grouped export");
assert(source.includes('addFolderPdf(projectSummary')&&source.includes('addFolderPdf(yearSummary')&&source.includes('addFolderPdf(monthSummary'),"Project/year/month combined PDF buttons");
assert(source.includes('actions.append(view,pdf,del)'),"Individual PDF download button");
assert(html.includes('window.miiMamaDownloadSavedReportsPdf=downloadSavedReportsPdf'),"Combined PDF generator registered");
assert(html.includes('async function renderA4PageToPdf'),"Single and bulk export share exact A4 capture");
assert(html.includes('function pdfCaptureScale(page,compact=false)'),"Print-focused density adjusts to text/photo and device");
assert(html.includes("const imageData=reportTextPage?canvas.toDataURL('image/png')"),"Khmer text remains lossless PNG");
assert(html.includes("const w=Math.min(2000,Math.round(box.width*photoSampling))"),"Photo preprocessing remains sharp for print");
assert(html.includes("img.src=fit.toDataURL('image/jpeg',.995)"),"Higher photo insert fidelity for print");
assert(html.includes('await renderA4PageToPdf(pdf,sourcePages[i],stage,i===0)'),"Existing editor PDF uses the same capture");
assert(html.includes('id="cloudEditBack"'),"Editor Back action exists");
assert(html.includes('renderReadOnlyA4(data)')&&html.includes("print.querySelectorAll('.paper')"),"Viewer reuses actual PDF A4 page renderer");
assert(source.includes('root.innerHTML=window.MiiReportBridge.renderReadOnlyA4(data)'),"Preview receives the original A4 layout");
assert(source.includes('function backFromEditing()')&&source.includes('function finishEditing()'),"Back restores original draft");
assert(source.includes('if(completedEdit)')&&source.includes('finishEditing()'),"Only successful edit Save returns to folders");
assert(source.includes("chronologicalPdfReports(entries)"),"Combined PDF dates sorted oldest to newest");
assert(source.includes('storageQuota(limit,usage,usageInDrive,usageInDriveTrash)'),"Google Drive storageQuota through existing drive.file OAuth");
assert(source.includes('async function refreshDriveQuota()')&&html.includes('id="cloudQuotaProgress"'),"Drive account usage and free space UI");
assert(html.includes('id="cloudA4Fit"')&&html.includes('id="cloudA4ZoomIn"')&&html.includes('id="cloudA4ZoomOut"'),"Phone A4 fit and zoom controls");
assert(source.includes('function updateA4Scale(fit=false)')&&source.includes('wrap.style.height='),"Phone preview scales original A4 page geometry");
assert(html.includes('transform:scale(var(--a4-preview-scale,1))'),"A4 scale preserves printable page proportions");

const all=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(x=>x[1]).filter(Boolean);
for(let i=0;i<all.length;i++)new vm.Script(all[i],{filename:"index-inline-"+i+".js"});
console.log("PASS: Google sign-in, manual Drive Save, automatic local draft recovery, legacy archives preserved, valid inline JS.");




async function testCloudLibrary(){
 const nodes=new Map(),calls=[],driveTrash=[],localTrash=[],newUploads=[],authCalls=[],pdfExports=[],alerts=[];
 let allowDelete=true,failNextSave=false,quotaMode="limited";
 function el(tag="div"){return {tag,children:[],listeners:{},hidden:false,disabled:false,open:false,value:"",textContent:"",title:"",dataset:{},
  append(...items){this.children.push(...items)},appendChild(item){this.children.push(item);return item},replaceChildren(...items){this.children=items},
  addEventListener(event,fn){this.listeners[event]=fn},setAttribute(){}};
 }
 const document={getElementById(id){if(!nodes.has(id))nodes.set(id,el(id));return nodes.get(id)},createElement:el};
 const user={uid:"uid1",email:"test@example.com",displayName:"Test User"};
 let ready;const readyPromise=new Promise(resolve=>ready=resolve);
 const signedIn={signInWithPopup:async()=>{authCalls.push("popup");return {user,credential:{accessToken:"drive-token"}};},
  setPersistence:async p=>assert.equal(p,"local"),onAuthStateChanged(fn){setImmediate(()=>{fn(user);ready()})},signOut:async()=>{}};
 function auth(){return signedIn;}
 auth.Auth={Persistence:{LOCAL:"local"}};
 auth.GoogleAuthProvider=class{addScope(s){assert.equal(s,"https://www.googleapis.com/auth/drive.file")}setCustomParameters(){}static credentialFromResult(){return null}};
 function firestore(){return {collection(){throw Error("Metadata optional in test")}};}
 firestore.FieldValue={serverTimestamp:()=>0};
 const firebase={apps:[],initializeApp(c){this.apps.push(c)},auth,firestore};
 const driveFiles=[
  {id:"dec",name:"2026-12-02 - Building Project A.json",modifiedTime:"2026-12-02T10:00:00Z"},
  {id:"nov",name:"2026-11-18 - Building Project A.json",modifiedTime:"2026-12-07T10:00:00Z"},
  {id:"bridge",name:"2025-07-01 - Bridge Project.json",modifiedTime:"2025-07-02T10:00:00Z"}
 ];
 const reports={
  dec:{project:"Building Project A",date:"2026-12-02",majorWork:"Wall plastering",manpower:[],equipment:[],materials:[],photos:[]},
  nov:{project:"Building Project A",date:"2026-11-18",majorWork:"Brickwork",manpower:[],equipment:[],materials:[],photos:[]},
  bridge:{project:"Bridge Project",date:"2025-07-01",majorWork:"Road work",manpower:[],equipment:[],materials:[],photos:[]}
 };
 const browserReports=[
  {id:"report:nov",project:"Building Project A",date:"2026-11-17",updatedAt:1732000000000},
  {id:"report:old",project:"Old Local",date:"2025-04-01",updatedAt:1731000000000}
 ];
 const state={project:"Untouched Draft",date:"2026-12-04",photos:[],manpower:[],equipment:[]};
 let dirty=true,loaded=0,restored=0,a4Calls=0;
 const window={firebase,miiMamaDownloadSavedReportsPdf:async({count,filename,readAt,onProgress})=>{
  const snapshots=[];for(let i=0;i<count;i++){onProgress?.(i+1,count,i);snapshots.push(await readAt(i));}
  pdfExports.push({filename,count,snapshots});return {reports:count,pages:count+1};
 },MiiReportBridge:{
  isDirty:()=>dirty,
  getState:()=>JSON.parse(JSON.stringify(state)),
  markSaved:()=>{dirty=false},
  loadState:data=>{Object.assign(state,data);loaded++;dirty=false},
  renderReadOnlyA4:data=>{a4Calls++;return '<section class="paper report-page">A4 '+data.project+'</section>';},
  restoreEditorSession:(data,wasDirty)=>{for(const key of Object.keys(state))delete state[key];Object.assign(state,JSON.parse(JSON.stringify(data)));dirty=wasDirty;restored++;},
  listLegacyArchives:async()=>browserReports,
  getLegacyArchiveData:async id=>{const r=browserReports.find(x=>x.id===id);if(!r)throw Error("Archive missing");return {...r,photos:[],manpower:[],equipment:[]}},
  openLegacyArchive:async id=>{const r=browserReports.find(x=>x.id===id);Object.assign(state,r)},
  trashLegacyArchive:async id=>{localTrash.push(id);browserReports.splice(browserReports.findIndex(x=>x.id===id),1)}
 }};
 const fetch=async (uri,options={})=>{
  const url=new URL(uri,"https://miimamadailyreport.web.app"),q=url.searchParams.get("q")||"";
  calls.push({uri,method:options.method||"GET"});
  let data;
  if(uri.includes("/__/firebase/init.json"))data={apiKey:"key",authDomain:"test",projectId:"test"};
  else if(uri.includes("/drive/v3/about")){
   assert.equal(url.searchParams.get("fields"),"storageQuota(limit,usage,usageInDrive,usageInDriveTrash)");
   if(quotaMode==="error")return {ok:false,status:503,json:async()=>({error:{message:"Temporary quota error"}})};
   data=quotaMode==="unlimited"?
    {storageQuota:{usage:String(9*1024**3),usageInDrive:String(4*1024**3)}}:
    {storageQuota:{limit:String(15*1024**3),usage:String(9*1024**3),usageInDrive:String(4*1024**3),usageInDriveTrash:String(1024**3)}};
  }
  else if(url.searchParams.get("pageSize")==="1")data={files:[]};
  else if(q==="trashed = false")data=url.searchParams.get("pageToken")==="next"?{files:driveFiles.slice(2)}:{files:driveFiles.slice(0,2),nextPageToken:"next"};
  else if(q.includes("mimeType = 'application/vnd.google-apps.folder'"))data={files:[{id:"folder"}]};
  else if(url.searchParams.get("alt")==="media"){
   const id=url.pathname.split("/").pop();data={format:"mii-mama-daily-report-v1",data:reports[id]};
  }
  else if(url.searchParams.get("fields")==="id,trashed"&&options.method==="PATCH"){
   const body=JSON.parse(options.body);assert.equal(body.trashed,true);driveTrash.push(url.pathname.split("/").pop());data={id:driveTrash.at(-1),trashed:true};
  }
  else if(uri.includes("/upload/drive/v3/files")&&options.method==="POST"){newUploads.push("create");data={id:"new-1"};}
  else if(uri.includes("/upload/drive/v3/files/")&&options.method==="PATCH"){
   if(failNextSave){failNextSave=false;throw Error("simulated save failure");}
   data={id:"dec"};
  }
  else if(options.method==="PATCH")data={id:"dec"};
  else throw Error("Unexpected URL "+uri);
  return {ok:true,status:200,json:async()=>data};
 };
 const confirm=()=>allowDelete;
 const alert=text=>alerts.push(text);
 vm.runInNewContext(source,{document,window,firebase,fetch,Date,URL,URLSearchParams,Blob,console,confirm,alert});
 await readyPromise;
 assert.equal(document.getElementById("googleLogin").hidden,true);
 await document.getElementById("driveReports").listeners.click();
 assert(document.getElementById("cloudQuotaText").textContent.includes("នៅសល់ 6.0 GB"),"Google Account 15GB - 9GB = 6GB left");
 assert(document.getElementById("cloudQuotaDriveUsage").textContent.includes("4.0 GB"),"Drive-only usage also shown");
 assert.equal(document.getElementById("cloudQuotaProgress").value,60,"Storage progress correct");
 assert.equal(document.getElementById("cloudQuotaProgress").hidden,false);
 await document.getElementById("cloudQuotaRefresh").listeners.click();
 assert(calls.filter(x=>x.uri.includes("/drive/v3/about")).length>=2,"Storage quota can be refreshed explicitly");
 quotaMode="unlimited";
 await document.getElementById("cloudQuotaRefresh").listeners.click();
 assert(document.getElementById("cloudQuotaText").textContent.includes("គ្មានកំណត់ទំហំ"),"Unlimited Google account never displays fabricated remaining space");
 assert.equal(document.getElementById("cloudQuotaProgress").hidden,true);
 quotaMode="error";
 await document.getElementById("cloudQuotaRefresh").listeners.click();
 assert(document.getElementById("cloudQuotaText").textContent.includes("មិនអាចទទួលព័ត៌មាន"),"Missing API quota gets explicit graceful fallback");
 quotaMode="limited";
 await document.getElementById("cloudQuotaRefresh").listeners.click();
 assert(document.getElementById("cloudQuotaText").textContent.includes("នៅសល់ 6.0 GB"),"Refreshed quota is restored after transient error");
 assert.equal(authCalls.length,1,"One OAuth consent triggered by user click");
 const root=document.getElementById("cloudReportsList"),meta=document.getElementById("cloudReportsMeta");
 assert.equal(root.children.length,3,"Project folders: Building A, Bridge and Old Local");
 assert.equal(root.children[0].children[0].children[0].textContent,"📁 Building Project A");
 assert.equal(root.children[1].children[0].children[0].textContent,"📁 Bridge Project");
 assert.equal(root.children[2].children[0].children[0].textContent,"📁 Old Local");
 assert.equal(root.children[0].children[1].children[0].children[0].children[0].textContent,"📁 ឆ្នាំ 2026");
 assert.equal(root.children[0].children[1].children[0].children[1].children[0].children[0].children[0].textContent,"📁 ខែធ្នូ (12/2026)");
 assert(meta.textContent.includes("5 / 5"),"Count all Drive and Browser files");
 assert.equal(calls.filter(x=>new URL(x.uri,"https://miimamadailyreport.web.app").searchParams.get("q")==="trashed = false").length,2,"All Drive pages");
 function findByClass(node,klass){
  if(node.className===klass)return node;
  for(const ch of node.children||[]){const match=findByClass(ch,klass);if(match)return match;}
  return null;
 }
 function collectRows(node,out=[]){
  if(node.className==="cloud-report-row")out.push(node);
  for(const ch of node.children||[])collectRows(ch,out);
  return out;
 }
 function rowByName(name){return collectRows(root).find(r=>r.children[0].children[0].textContent===name);}

 const stopEvent={preventDefault(){},stopPropagation(){}};
 const project=root.children[0],projectPdf=project.children[0].children[2];
 await projectPdf.listeners.click(stopEvent);
 assert.equal(pdfExports.at(-1).count,3,"Project A PDF combines all three saved reports");
 assert.deepEqual(pdfExports.at(-1).snapshots.map(x=>x.date),["2026-11-17","2026-11-18","2026-12-02"],"Combined PDF dates ascending oldest to newest");
 assert(pdfExports.at(-1).filename.includes("Building Project A_All-Reports.pdf"));
 const yearPdf=project.children[1].children[0].children[0].children[2];
 await yearPdf.listeners.click(stopEvent);
 assert.equal(pdfExports.at(-1).count,3,"Project year download includes three reports");
 assert(pdfExports.at(-1).filename.includes("2026.pdf"),"Year filename includes its year");
 const decPdf=project.children[1].children[0].children[1].children[0].children[0].children[2];
 await decPdf.listeners.click(stopEvent);
 assert.equal(pdfExports.at(-1).count,1,"Month December contains only the December report");
 assert(pdfExports.at(-1).filename.includes("2026-12.pdf"));
 const novPdf=project.children[1].children[0].children[1].children[1].children[0].children[2];
 await novPdf.listeners.click(stopEvent);
 assert.equal(pdfExports.at(-1).count,2,"Month November includes both Drive and Browser archives");
 assert.deepEqual(pdfExports.at(-1).snapshots.map(x=>x.date),["2026-11-17","2026-11-18"]);
 const row=rowByName("2026-12-02 - Building Project A");
 assert(row,"Target Report exists");
 await row.children[1].children[1].listeners.click();
 assert.equal(pdfExports.at(-1).count,1,"Report PDF contains only selected report");
 assert(pdfExports.at(-1).filename.includes("2026-12-02 - Building Project A.pdf"));
 assert.equal(state.project,"Untouched Draft","PDF download never alters the editor");
 // Existing Drive report with same project+date should never be silently duplicated.
 state.project="Building Project A";state.date="2026-12-02";dirty=true;
 const beforeDuplicateWrites=calls.filter(x=>x.method==="POST"||x.method==="PATCH").length;
 await document.getElementById("driveSave").listeners.click();
 assert.equal(alerts.length,1,"Duplicate filename causes visible popup");
 assert(alerts[0].includes("2026-12-02 - Building Project A.json"),"Popup names existing file");
 assert.equal(newUploads.length,0,"No duplicate Drive file created");
 assert.equal(calls.filter(x=>x.method==="POST"||x.method==="PATCH").length,beforeDuplicateWrites,"Duplicate blocks every write");
 assert.equal(dirty,true,"Blocked duplicate leaves unsaved editor intact");
 assert.equal(state.project,"Building Project A");
 state.project="Untouched Draft";state.date="2026-12-04";


 await row.children[1].children[0].listeners.click(); // View
 assert.equal(document.getElementById("cloudPreview").hidden,false,"Read-only A4 overlay shown");
 assert.equal(state.project,"Untouched Draft","View must not replace draft");
 assert.equal(loaded,0,"View must not open editor");
 assert.equal(a4Calls,1,"A4 printer renderer invoked");
 assert(document.getElementById("cloudPreviewBody").innerHTML.includes('class="paper report-page"'),"Uses PDF-like A4 page");
 assert.equal(document.getElementById("cloudPreviewTitle").textContent,"Building Project A • 2026-12-02");
 assert(document.getElementById("cloudA4ZoomLabel").textContent.includes("%"),"Preview auto-fit scale shown");
 const initialScale=document.getElementById("cloudA4ZoomLabel").textContent;
 await document.getElementById("cloudA4ZoomIn").listeners.click();
 assert.notEqual(document.getElementById("cloudA4ZoomLabel").textContent,initialScale,"Zoom in makes A4 larger");
 await document.getElementById("cloudA4Fit").listeners.click();
 assert.equal(document.getElementById("cloudA4ZoomLabel").textContent,initialScale,"Fit resets A4 to viewport width");
 await document.getElementById("cloudPreviewEdit").listeners.click();
 assert.equal(document.getElementById("cloudPreview").hidden,true);
 assert.equal(document.getElementById("cloudEditingBar").hidden,false);
 assert.equal(state.project,"Building Project A","Edit loads data only on click");
 assert.equal(loaded,1);
 state.majorWork="Unsaved edits";
 allowDelete=false;
 await document.getElementById("cloudEditBack").listeners.click();
 assert.equal(document.getElementById("cloudEditingBar").hidden,false,"Cancelled Back leaves editor active");
 assert.equal(state.majorWork,"Unsaved edits","Cancelled Back leaves edits intact");
 allowDelete=true;
 await document.getElementById("cloudEditBack").listeners.click();
 assert.equal(document.getElementById("cloudEditingBar").hidden,true,"Back closes edit mode");
 assert.equal(document.getElementById("cloudReportsPanel").hidden,false,"Back opens folder browser");
 assert.equal(state.project,"Untouched Draft","Back restores original draft");
 assert.equal(state.date,"2026-12-04","Back preserves original draft date");
 assert.equal(dirty,true,"Back preserves original unsaved indicator");
 assert.equal(restored,1,"Back restores editor exactly once");
 await rowByName("2026-12-02 - Building Project A").children[1].children[0].listeners.click();
 await document.getElementById("cloudPreviewEdit").listeners.click();
 state.majorWork="Edited and saved";
 failNextSave=true;
 await document.getElementById("cloudEditSave").listeners.click();
 assert.equal(document.getElementById("cloudEditingBar").hidden,false,"Failed Save keeps editor open");
 assert.equal(state.majorWork,"Edited and saved","Failed Save keeps unsaved edits");
 await document.getElementById("cloudEditSave").listeners.click();
 assert.equal(newUploads.length,0,"Same date/project updates existing Drive file");
 assert.equal(document.getElementById("cloudEditingBar").hidden,true,"Successful Save closes edit toolbar");
 assert.equal(document.getElementById("cloudReportsPanel").hidden,false,"Successful Save returns to folders");
 assert.equal(state.project,"Untouched Draft","Successful Save restores earlier draft");
 assert.equal(dirty,true,"Successful Save preserves earlier unsaved draft state");
 assert.equal(restored,2,"Successful Save restores editor once");
 assert(meta.textContent.includes("5 / 5"),"List still contains all reports");
 allowDelete=false;
 await rowByName("2026-12-02 - Building Project A").children[1].children[2].listeners.click();
 assert.equal(driveTrash.length,0,"Cancel means no Drive deletion");
 allowDelete=true;
 await rowByName("2026-12-02 - Building Project A").children[1].children[2].listeners.click();
 assert.deepEqual(driveTrash,["dec"],"Deletion only moves selected report to Drive Trash");
 assert(meta.textContent.includes("4 / 4"),"Deleted Drive item removed from display");
 const localRow=rowByName("2026-11-17 - Building Project A");
 assert(localRow,"Local Browser report remains available");
 await localRow.children[1].children[0].listeners.click();
 assert.equal(state.date,"2026-12-04","Viewing local archive must preserve the previously restored working draft");
 await document.getElementById("cloudPreviewDelete").listeners.click();
 assert.deepEqual(localTrash,["report:nov"],"Browser archive moved to Browser Trash after confirmation");
 assert(meta.textContent.includes("3 / 3"));
 const search=document.getElementById("cloudReportsSearch");search.value="Bridge";search.listeners.input();
 assert.equal(root.children.length,1,"Search by project name");
 console.log("PASS: chronological merged PDFs, Google Drive 15GB quota, responsive A4 fit/zoom, Back/Save and Trash");
}

async function testRealPdfMerger(){
 const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(x=>x[1]).filter(Boolean);
 const pdfScript=scripts.find(x=>x.includes("async function renderA4PageToPdf"));
 assert(pdfScript,"PDF script with shared renderer present");
 const downloads=[],pdfDocs=[],messages=[],captureScales=[];
 class MockPaper{
  constructor(type){this.kind=type;this.style={setProperty(){}};
   this.classList={contains:name=>name===type};
  }
  cloneNode(){return new MockPaper(this.kind);}
  querySelectorAll(){return [];}
 }
 const doc={
  fonts:{ready:Promise.resolve(),load:async()=>{}},
  body:{appendChild(){}},
  head:{appendChild(){}},
  createElement(tag){
   if(tag==="a")return {style:{},click(){downloads.push({filename:this.download,href:this.href})},remove(){}};
   return {style:{},setAttribute(){},replaceChildren(){},
    remove(){},querySelectorAll(selector){return selector===".paper"?(this.papers||[]):[]},
    set innerHTML(value){this.papers=[...value.matchAll(/class="paper (report-page|photo-page|continuation-page)"/g)].map(x=>new MockPaper(x[1]));},
    get innerHTML(){return ""}};
  },
  getElementById(){return {textContent:"",hidden:false}},
  addEventListener(){}
 };
 class MockPdf{
  constructor(){this.pages=1;this.images=[];pdfDocs.push(this);}
  addPage(){this.pages++;}
  addImage(image,type,x,y,w,h){assert.equal(x,0);assert.equal(y,0);assert.equal(w,210);assert.equal(h,297);this.images.push(type);}
  output(kind){assert.equal(kind,"blob");return {size:42};}
 }
 const window={
  jspdf:{jsPDF:MockPdf},
  html2canvas:async(paper,opts)=>{
   assert(opts.scale>=3.20&&opts.scale<=4.25,"Adaptive print-quality PDF density within memory bounds");
   captureScales.push(opts.scale);
   return {width:794,height:1123,toDataURL:type=>"data:"+type};
  },
  MiiReportBridge:{
   renderReadOnlyA4:data=>data.pages===2?
    '<section class="paper report-page"></section><section class="paper photo-page"></section>':
    '<section class="paper report-page"></section>'
  }
 };
 const sandbox={
  window,document:doc,console,navigator:{userAgent:"Windows",maxTouchPoints:0},
  File:class{constructor(parts,name){this.name=name;this.parts=parts}},
  URL:{createObjectURL:()=>"blob:test",revokeObjectURL(){}},
  requestAnimationFrame:cb=>Promise.resolve().then(cb),
  notify:message=>messages.push(message)
 };
 vm.runInNewContext(pdfScript,sandbox,{filename:"pdf-export-inline.js"});
 assert.equal(typeof window.miiMamaDownloadPdf,"function","Existing PDF export still exposed");
 assert.equal(typeof window.miiMamaDownloadSavedReportsPdf,"function","Merged PDF export exposed");
 await assert.rejects(()=>window.miiMamaDownloadSavedReportsPdf({
  count:2,filename:"broken.pdf",readAt:async i=>{if(i===1)throw Error("Missing report");return {pages:2};}
 }),/Missing report/,"All-or-nothing: fail without output when any report cannot load");
 assert.equal(downloads.length,0,"Never download incomplete merged PDF");
 const progress=[];
 const result=await window.miiMamaDownloadSavedReportsPdf({
  count:2,filename:"Gold Residence_2026-12.pdf",readAt:async i=>({pages:i===0?2:1}),
  onProgress:(i,total,pages)=>progress.push({i,total,pages})
 });
 assert.equal(result.reports,2);
 assert.equal(result.pages,3,"All report sheets and photo pages included");
 const finalPdf=pdfDocs.at(-1);
 assert.equal(finalPdf.pages,3,"Combined file has exactly 3 A4 pages");
 assert.deepEqual(finalPdf.images,["PNG","JPEG","PNG"],"Individual pages retain appropriate print/image encoding");
 assert.deepEqual(captureScales.slice(-3),[4.25,3.75,4.25],"Print A4 text pages are sharper and photos higher quality");
 assert.deepEqual(progress.map(x=>x.i),[1,2]);
 assert.equal(downloads.length,1,"A single downloaded PDF for two reports");
 assert.equal(downloads[0].filename,"Gold Residence_2026-12.pdf");
 assert(messages.at(-1).includes("3 ទំព័រ"));
 const large=await window.miiMamaDownloadSavedReportsPdf({
  count:9,filename:"LargeProject.pdf",readAt:async()=>({pages:1})
 });
 assert.equal(large.reports,9);
 assert.deepEqual(captureScales.slice(-9),Array(9).fill(3.7),"Long combined exports are still HD but more memory-safe");
 assert.equal(downloads.at(-1).filename,"LargeProject.pdf");
 sandbox.navigator.userAgent="iPhone";
 const mobile=await window.miiMamaDownloadSavedReportsPdf({
  count:1,filename:"Mobile.pdf",readAt:async()=>({pages:2})
 });
 assert.equal(mobile.pages,2);
 assert.deepEqual(captureScales.slice(-2),[3.7,3.45],"iOS retains high readability with reduced memory pressure");
 assert.equal(doc.getElementById('pdfDownloadHelp')?.hidden,false,"iPhone offers native save/share workflow");
 console.log("PASS: print-focused HD A4 text and photos, adaptive mobile and long project PDF exports");
}
testCloudLibrary().then(testRealPdfMerger).catch(err=>{console.error(err);process.exitCode=1});
