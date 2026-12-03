/* Mii mama Daily Report | explicit Google Drive save.
 * No background upload, no auto-save and no stored Google tokens.
 * Google OAuth is requested solely on user click. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const API="https://www.googleapis.com/drive/v3/files";
const ABOUT_API="https://www.googleapis.com/drive/v3/about";
const UPLOAD="https://www.googleapis.com/upload/drive/v3/files";
const MIME="application/json";
const FORMAT="mii-mama-daily-report-v1";
const FOLDER="Mii mama Daily Reports";
const DRIVE_SCOPE="https://www.googleapis.com/auth/drive.file";
const config={auth:null,db:null,token:null,tokenUntil:0,user:null,docId:null,docKey:null,folderId:null,busy:false,reports:[],localReports:[],previewItem:null,previewData:null,activeEdit:null,editingSession:null,editBaseline:null,previewScale:null,previewAutoFit:true,previewFitScale:1};
const notices={};
function status(text,kind="info"){
 const el=$("cloudStatus");
 if(el){el.textContent=text;el.dataset.state=kind;}
}
function message(text){if(typeof window.notify==="function")window.notify(text);else status(text,"error");}
function authReady(){return config.auth&&config.user;}
function driveReady(){return !!(authReady()&&config.token&&Date.now()<config.tokenUntil);}
function updateUI(){
 const user=config.user;
 // Firebase keeps the account signed in across reloads. Drive permission is
 // requested as needed when the user clicks Save or My Reports.
 $("googleLogin").hidden=!!user;
 $("googleLogin").textContent="ចូលប្រើជាមួយ Google";
 $("googleLogout").hidden=!user;
 $("driveSave").disabled=!user||config.busy;
 $("driveReports").disabled=!user||config.busy;
 $("cloudAccount").textContent=user?"✓ "+(user.displayName||user.email||"Google Account"):"មិនទាន់ភ្ជាប់ Google Account";
 $("cloudAccount").title=user?.email||"";
}
async function firebaseConfig(){
 const response=await fetch("/__/firebase/init.json",{cache:"no-store"});
 if(!response.ok)throw new Error("មិនអាចអាន Firebase Config បាន។ ត្រូវបើក Website លើ Firebase Hosting។");
 const o=await response.json();
 if(!o.apiKey||!o.authDomain||!o.projectId)throw Error("Firebase Config មិនគ្រប់គ្រាន់");
 return o;
}
function provider(){
 const p=new firebase.auth.GoogleAuthProvider();
 p.addScope(DRIVE_SCOPE);
 // Avoid showing a forced consent screen again for an already signed-in user.
 p.setCustomParameters(config.user?.email?{login_hint:config.user.email}:{prompt:"select_account"});
 return p;
}
function setCredential(result){
 // This page loads Firebase compat. Its popup result exposes the Google token
 // on result.credential; credentialFromResult is for the modular SDK result.
 const compatToken=result?.credential?.accessToken;
 const modularToken=compatToken?null:firebase.auth.GoogleAuthProvider.credentialFromResult(result)?.accessToken;
 const accessToken=compatToken||modularToken;
 if(!accessToken){
  config.token=null;config.tokenUntil=0;
  throw Error("Google Login បានជោគជ័យ ប៉ុន្តែមិនទទួលបាន Google Drive Access Token។ សូមពិនិត្យ OAuth permissions។");
 }
 config.token=accessToken;
 config.tokenUntil=Date.now()+50*60*1000;
}
async function authorizeDrive(){
 if(!config.auth)throw Error("Firebase Google Login មិនទាន់រួចរាល់");
 if(driveReady())return;
 const priorUid=config.user?.uid;
 // Called directly inside a user click to avoid popup blocking. Never store
 // OAuth access tokens in localStorage, sessionStorage or Firestore.
 const result=await config.auth.signInWithPopup(provider());
 if(priorUid&&result.user.uid!==priorUid){
  config.user=result.user;config.token=null;config.tokenUntil=0;
  config.docId=null;config.docKey=null;config.folderId=null;config.reports=[];config.localReports=[];
  updateUI();
  throw Error("គណនី Google បានផ្លាស់ប្តូរ។ សូមពិនិត្យគណនី ហើយចុចម្ដងទៀត ដើម្បីការពារទិន្នន័យ។");
 }
 config.user=result.user;
 setCredential(result);
 updateUI();
 await request(API+"?"+new URLSearchParams({pageSize:"1",fields:"files(id)"}));
}
async function googleLogin(){
 if(config.busy)return;
 config.busy=true;updateUI();status("កំពុងចូល Google...");
 try{
  await authorizeDrive();
  status("✓ Google Account និង Drive បានភ្ជាប់ — រក្សាទុកតែពេលចុច Save","success");
 }catch(e){status("មិនអាចភ្ជាប់ Google Drive៖ "+(e.message||e),"error");}
 finally{config.busy=false;updateUI();}
}
async function getToken(){
 if(!authReady())throw Error("សូម Login Google ជាមុន");
 if(!config.token)throw Error("Google Drive ត្រូវការសិទ្ធិ។ សូមចុច Save ឬ My Reports ដើម្បីបន្ត។");
 if(Date.now()<config.tokenUntil)return config.token;
 // Refresh Drive scope deliberately via a user-visible Login action.
 throw Error("សិទ្ធិ Drive ផុតកំណត់។ សូមចុច Save ឬ My Reports ម្ដងទៀត ដើម្បីបន្ត។");
}
async function request(url,options={}){
 const token=await getToken();
 const response=await fetch(url,{...options,headers:{Authorization:"Bearer "+token,...(options.headers||{})}});
 if(!response.ok){
  let reason="Google Drive API "+response.status;
  try{const err=await response.json();reason=err.error?.message||reason;}catch(e){}
  if(response.status===401||response.status===403){config.tokenUntil=0;updateUI();}
  throw Error(reason);
 }
 if(response.status===204)return null;
 return response.json();
}
function folderQuery(q){
 return API+"?"+new URLSearchParams({q,fields:"nextPageToken,files(id,name,mimeType,modifiedTime,size)",pageSize:"100",spaces:"drive"});
}
async function findFolder(){
 if(config.folderId)return config.folderId;
 const q="name = '"+FOLDER.replace(/'/g,"\\'")+"' and mimeType = 'application/vnd.google-apps.folder' and trashed = false";
 const folders=(await request(folderQuery(q))).files||[];
 if(folders.length){config.folderId=folders[0].id;return config.folderId;}
 const folder=await request(API+"?fields=id,name",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:FOLDER,mimeType:"application/vnd.google-apps.folder"})});
 config.folderId=folder.id;return config.folderId;
}
async function listReports(){
 // List all app-visible files, not only the one current folder. This includes
 // earlier app-created reports that the user moved into another Drive folder.
 // drive.file scope itself limits access to files granted to this app.
 const q="trashed = false";
 const all=[],seen=new Set();let next="";
 do{
  const params=new URLSearchParams({q,fields:"nextPageToken,files(id,name,mimeType,modifiedTime,size,parents)",pageSize:"1000",orderBy:"modifiedTime desc"});
  if(next)params.set("pageToken",next);
  const result=await request(API+"?"+params.toString());
  all.push(...(result.files||[]));
  next=result.nextPageToken||"";
  if(next){if(seen.has(next))throw Error("Google Drive បានបញ្ជូនទំព័រដដែល។ សូមសាកម្ដងទៀត។");seen.add(next);}
 }while(next);
 const ids=new Set();
 return all.filter(x=>{
  if(!x.id||ids.has(x.id)||!String(x.name||"").toLowerCase().endsWith(".json"))return false;
  ids.add(x.id);return true;
 });
}
function formatStorage(bytes){
 const n=Number(bytes);
 if(!Number.isFinite(n)||n<0)return "—";
 if(n===0)return "0 GB";
 const gib=n/(1024**3);
 if(gib>=1)return gib.toLocaleString("en-US",{minimumFractionDigits:1,maximumFractionDigits:2})+" GB";
 const mib=n/(1024**2);
 return mib.toLocaleString("en-US",{maximumFractionDigits:mib<10?1:0})+" MB";
}
function showQuota(quota){
 const text=$("cloudQuotaText"),detail=$("cloudQuotaDriveUsage"),meter=$("cloudQuotaProgress");
 if(!quota){
  text.textContent="មិនអាចទទួលព័ត៌មានទំហំ Drive បាននៅពេលនេះ";
  detail.textContent="សូមចុច ធ្វើបច្ចុប្បន្នភាព ឬពិនិត្យគណនី Google";
  meter.hidden=true;
  return;
 }
 const usage=Number(quota.usage),limit=quota.limit===undefined?NaN:Number(quota.limit),drive=Number(quota.usageInDrive);
 if(Number.isFinite(usage)&&Number.isFinite(limit)&&limit>0){
  const free=Math.max(0,limit-usage);
  text.textContent="ប្រើអស់ "+formatStorage(usage)+" / "+formatStorage(limit)+" • នៅសល់ "+formatStorage(free);
  meter.hidden=false;meter.value=Math.min(100,Math.max(0,usage/limit*100));
 }else if(Number.isFinite(usage)){
  text.textContent="ប្រើអស់ "+formatStorage(usage)+" • គ្មានកំណត់ទំហំដែលអាចបង្ហាញបាន";
  meter.hidden=true;
 }else{
  text.textContent="Google មិនបានផ្ដល់ទំហំប្រើប្រាស់";
  meter.hidden=true;
 }
 detail.textContent=Number.isFinite(drive)?"ក្នុង Google Drive "+formatStorage(drive)+" • ទំហំរួមគិតទាំង Gmail និង Google Photos":"ទំហំរួមគិតទាំង Drive, Gmail និង Google Photos";
}
async function refreshDriveQuota(){
 const text=$("cloudQuotaText");
 text.textContent="កំពុងទាញយកព័ត៌មានទំហំ Google Account...";
 try{
  const fields="storageQuota(limit,usage,usageInDrive,usageInDriveTrash)";
  const data=await request(ABOUT_API+"?"+new URLSearchParams({fields}).toString());
  showQuota(data?.storageQuota||null);
 }catch(e){
  showQuota(null);
  console.warn("Drive account quota unavailable",e);
 }
}
function reportName(data){
 const date=/^\d{4}-\d{2}-\d{2}$/.test(data.date||"")?data.date:new Date().toISOString().slice(0,10);
 const project=String(data.project||"Daily Report").replace(/[\\/:*?"<>|]/g,"-").slice(0,65);
 return date+" - "+project+".json";
}
function takeSnapshot(){
 if(!window.MiiReportBridge?.getState)throw Error("Report Editor មិនទាន់រួចរាល់");
 const state=window.MiiReportBridge.getState();
 const payload={format:FORMAT,version:1,updatedAt:new Date().toISOString(),data:state};
 const text=JSON.stringify(payload);
 if(text.length>22*1024*1024)throw Error("Report មានទំហំធំជាង 22 MB។ សូមបង្រួមរូបភាពមុនរក្សាទុក");
 return {payload,text,name:reportName(state)};
}
async function createDriveFile(folder,filename,contents){
 const boundary="miimama"+Math.random().toString(36).slice(2);
 const body=new Blob([
  "--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n",
  JSON.stringify({name:filename,mimeType:MIME,parents:[folder]}),
  "\r\n--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n",
  contents,"\r\n--"+boundary+"--"
 ],{type:"multipart/related; boundary="+boundary});
 return request(UPLOAD+"?uploadType=multipart&fields=id,name,webViewLink",{method:"POST",headers:{"Content-Type":"multipart/related; boundary="+boundary},body});
}
async function updateDriveFile(id,filename,contents){
 // Existing app-created file update, without creating duplicates.
 const blob=new Blob([contents],{type:MIME});
 await request(UPLOAD+"/"+encodeURIComponent(id)+"?uploadType=media&fields=id,name",{method:"PATCH",headers:{"Content-Type":MIME},body:blob});
 await request(API+"/"+encodeURIComponent(id)+"?fields=id",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:filename})});
 return id;
}
function findDuplicateFilename(files,filename,ownFileId){
 // Only compare app-visible, non-trashed JSON files in the signed-in Drive.
 // Exclude the exact same Drive file when updating an already opened report.
 const target=String(filename||"").normalize("NFC").toLocaleLowerCase();
 return (files||[]).find(file=>
  file.id!==ownFileId&&String(file.name||"").normalize("NFC").toLocaleLowerCase()===target
 )||null;
}
async function save(){
 if(config.busy)return;
 if(!authReady()){message("សូម Login Google ជាមុន");return;}
 config.busy=true;updateUI();
 let completedEdit=null;
 try{
  // On refresh the Firebase account persists; the Drive permission is
  // re-requested here, on the first explicit Save click if needed.
  await authorizeDrive();
  status("កំពុងរក្សាទុកទៅ Google Drive...","info");
  const snapshot=takeSnapshot();
  // Always query Drive live (including every paginated result) before writing.
  // Prevent duplicate date/project filenames even when another device saved
  // a report since the My Reports panel was last refreshed.
  const editingSameReport=!!(config.docId&&config.docKey===snapshot.name);
  const ownFileId=editingSameReport?config.docId:null;
  const existing=await listReports();
  const conflict=findDuplicateFilename(existing,snapshot.name,ownFileId);
  if(conflict){
   const warning="មានឯកសារឈ្មោះ «"+snapshot.name+"» នៅក្នុង Google Drive រួចហើយ។ សូមបើក Report ចាស់ដើម្បីកែ ឬប្ដូរថ្ងៃ/ឈ្មោះ Project មុនរក្សាទុក។";
   status("⚠ "+warning,"error");
   message(warning);
   alert(warning);
   return;
  }
  let id=ownFileId;
  if(editingSameReport)await updateDriveFile(id,snapshot.name,snapshot.text);
  else{const folder=await findFolder(),created=await createDriveFile(folder,snapshot.name,snapshot.text);id=created.id;}
  if(!id)throw Error("Google Drive មិនបានផ្ដល់ File ID");
  config.docId=id;config.docKey=snapshot.name;
  if(config.activeEdit){config.activeEdit={source:'drive',id,name:snapshot.name};updateEditingBar();}
  // Firestore stores SMALL searchable metadata only; photo payload stays in the user's Drive.
  if(config.db&&config.user){
   try{
    await config.db.collection("users").doc(config.user.uid).collection("dailyReports").doc(id).set({
     driveFileId:id,project:snapshot.payload.data.project||"",date:snapshot.payload.data.date||"",
     filename:snapshot.name,updatedAt:firebase.firestore.FieldValue.serverTimestamp(),
     ownerUid:config.user.uid
    },{merge:true});
   }catch(e){console.warn("Firestore index not saved; Drive copy is intact",e);}
  }
  window.MiiReportBridge?.markSaved?.();
  if(config.activeEdit&&config.editingSession){
   // Update only the confirmed saved item, leaving every other Drive record intact.
   const file={id,name:snapshot.name,source:"drive",modifiedTime:new Date().toISOString()};
   config.reports=[file,...config.reports.filter(x=>x.id!==id)];
   completedEdit=file;
  }
  status("✓ បានរក្សាទុកទៅ Google Drive — "+snapshot.name,"success");
  message("បានរក្សាទុក Report រួចទៅ Google Drive");
 }catch(e){status("រក្សាទុកមិនបាន៖ "+(e.message||e),"error");}
 finally{
  config.busy=false;updateUI();
  if(completedEdit){
   finishEditing();
   status("✓ រក្សាទុកបានជោគជ័យ — ត្រឡប់មក Folder រួចហើយ","success");
  }
 }
}

function updateEditingBar(){
 const item=config.activeEdit;
 $("cloudEditingBar").hidden=!item;
 if(item)$("cloudEditingName").textContent="កំពុងកែ៖ "+String(item.name||"Daily Report").replace(/\.json$/i,"");
}
function closePreview(){
 $("cloudPreview").hidden=true;config.previewItem=null;config.previewData=null;
 config.previewScale=null;config.previewAutoFit=true;
 $("cloudPreviewBody").replaceChildren();
}
const A4_PX_WIDTH=794,A4_PX_HEIGHT=1123;
function updateA4Scale(fit=false){
 const root=$("cloudPreviewBody");
 const available=Math.max(190,(Number(root.clientWidth)||Number(window.innerWidth)||420)-24);
 const fitScale=Math.min(1,available/A4_PX_WIDTH);
 config.previewFitScale=fitScale;
 if(fit||config.previewAutoFit||config.previewScale===null){
  config.previewScale=fitScale;
  config.previewAutoFit=true;
 }
 const scale=config.previewScale;
 const wrappers=typeof root.querySelectorAll==="function"?root.querySelectorAll(".cloud-a4-page-wrap"):[];
 for(const wrap of wrappers){
  wrap.style.width=Math.round(A4_PX_WIDTH*scale)+"px";
  wrap.style.height=Math.round(A4_PX_HEIGHT*scale)+"px";
  wrap.style.setProperty("--a4-preview-scale",String(scale));
 }
 $("cloudA4ZoomLabel").textContent=Math.round(scale*100)+"%";
}
function zoomA4(direction){
 if(!config.previewItem)return;
 config.previewAutoFit=false;
 const factor=direction>0?1.25:0.8;
 config.previewScale=Math.max(.2,Math.min(1.6,(config.previewScale||config.previewFitScale)*factor));
 updateA4Scale();
}
function showReadOnlyReport(data,item){
 const root=$("cloudPreviewBody");root.replaceChildren();
 $("cloudPreviewTitle").textContent=(data.project||item.project||"Daily Report")+" • "+(data.date||reportDate(item)||"");
 $("cloudPreviewOrigin").textContent=item.source==="browser"?"Browser ចាស់ • មើលទម្រង់ PDF A4":"Google Drive • មើលទម្រង់ PDF A4";
 if(!window.MiiReportBridge?.renderReadOnlyA4)throw Error("មិនអាចបង្ហាញទំព័រ A4 បាន");
 // Render the same PDF pages in a fixed 794x1123 layout, then scale whole
 // pages (not font metrics) to fit phones exactly as on desktop.
 root.innerHTML=window.MiiReportBridge.renderReadOnlyA4(data);
 if(typeof root.querySelectorAll==="function"){
  for(const page of [...root.querySelectorAll(".paper")]){
   const wrap=document.createElement("div");wrap.className="cloud-a4-page-wrap";
   page.parentNode?.insertBefore(wrap,page);
   wrap.appendChild(page);
  }
 }
 config.previewAutoFit=true;config.previewScale=null;
}
function finishEditing(){
 const session=config.editingSession;
 if(session&&window.MiiReportBridge?.restoreEditorSession){
  window.MiiReportBridge.restoreEditorSession(session.data,session.dirty);
 }
 config.docId=session?.docId||null;
 config.docKey=session?.docKey||null;
 config.activeEdit=null;config.editingSession=null;config.editBaseline=null;
 updateEditingBar();
 $("cloudReportsPanel").hidden=false;
 renderReportFolders();
 $("cloudReportsPanel").scrollIntoView?.({behavior:"smooth",block:"start"});
}
function backFromEditing(){
 if(!config.activeEdit||!config.editingSession)return;
 const current=window.MiiReportBridge?.getState?.();
 const changed=!!current&&JSON.stringify(current)!==config.editBaseline;
 if(changed&&!confirm("ការកែប្រែមិនទាន់ Save នឹងមិនត្រូវបានរក្សាទុក។ តើចង់ថយទៅ Folder វិញមែនទេ?"))return;
 finishEditing();
 status("✓ បានត្រឡប់ទៅ Folder ដោយមិន Save ការកែថ្មី","success");
}
async function readReport(item){
 if(item.source==="browser"){
  if(!window.MiiReportBridge?.getLegacyArchiveData)throw Error("មិនអាចអាន Browser Archive");
  return window.MiiReportBridge.getLegacyArchiveData(item.archiveId);
 }
 if(!config.reports.some(x=>x.id===item.id))throw Error("Report នេះមិនមានក្នុងបញ្ជី Drive");
 const obj=await request(API+"/"+encodeURIComponent(item.id)+"?alt=media");
 if(obj.format!==FORMAT||!obj.data||typeof obj.data!=="object"||!Array.isArray(obj.data.photos))
  throw Error("ឯកសារមិនមែនជា Mii Mama Daily Report");
 if(JSON.stringify(obj.data).length>22*1024*1024)throw Error("Report មានទំហំធំពេក");
 return obj.data;
}
async function previewReport(item){
 if(config.busy)return;
 try{
  if(item.source==="drive")await authorizeDrive();
  config.busy=true;updateUI();status("កំពុងបើករបាយការណ៍...");
  const data=await readReport(item);
  config.previewItem=item;config.previewData=data;
  showReadOnlyReport(data,item);$("cloudPreview").hidden=false;
  updateA4Scale(true);
  status("✓ កំពុងមើល Report • ចុច «កែ» ប្រសិនបើចង់កែប្រែ","success");
 }catch(e){status("មើល Report មិនបាន៖ "+(e.message||e),"error");}
 finally{config.busy=false;updateUI();}
}
async function editPreview(){
 const item=config.previewItem,data=config.previewData;
 if(!item||!data||config.busy)return;
 if(window.MiiReportBridge?.isDirty?.()&&!confirm("Report បច្ចុប្បន្នមិនទាន់ Save។ ចង់បើក Report នេះដើម្បីកែឬទេ?"))return;
 config.busy=true;updateUI();
 try{
  // Preserve the working editor, including unsaved values and original Drive association.
  if(!config.editingSession){
   config.editingSession={
    data:window.MiiReportBridge.getState(),
    dirty:!!window.MiiReportBridge.isDirty?.(),
    docId:config.docId,docKey:config.docKey
   };
  }
  if(item.source==="browser"){
   await window.MiiReportBridge.openLegacyArchive(item.archiveId);
   config.docId=null;config.docKey=null;
  }else{
   window.MiiReportBridge.loadState(data);
   config.docId=item.id;config.docKey=reportName(data);
  }
  config.editBaseline=JSON.stringify(window.MiiReportBridge.getState());
  config.activeEdit=item;updateEditingBar();closePreview();
  $("cloudReportsPanel").hidden=true;
  status("✓ អាចកែក្នុង Form ខាងក្រោម រួចចុច Save ទៅ Google Drive","success");
 }catch(e){status("បើកកែ Report មិនបាន៖ "+(e.message||e),"error");}
 finally{config.busy=false;updateUI();}
}
async function deleteReport(item){
 if(!item||config.busy)return;
 const browser=item.source==="browser",label=String(item.name||"Report").replace(/\.json$/i,"");
 const warning=browser?
  "លុប «"+label+"» ចេញពី Browser Archive មែនទេ?\nរក្សាច្បាប់ចម្លងនៅក្នុង Browser Trash សម្រាប់ស្ដារវិញបាន។":
  "លុប «"+label+"» មែនទេ?\nឯកសារនឹងផ្លាស់ទៅ Google Drive Trash (អាចស្ដារវិញបាន)។";
 if(!confirm(warning))return;
 try{
  if(!browser)await authorizeDrive();
  config.busy=true;updateUI();status("កំពុងលុប Report...");
  if(browser){
   if(!config.localReports.some(x=>x.archiveId===item.archiveId))throw Error("រកមិនឃើញ Browser Report");
   await window.MiiReportBridge.trashLegacyArchive(item.archiveId);
   config.localReports=config.localReports.filter(x=>x.archiveId!==item.archiveId);
  }else{
   if(!config.reports.some(x=>x.id===item.id))throw Error("រកមិនឃើញ Google Drive Report");
   await request(API+"/"+encodeURIComponent(item.id)+"?fields=id,trashed",
    {method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({trashed:true})});
   config.reports=config.reports.filter(x=>x.id!==item.id);
  }
  if(config.activeEdit?.source===item.source&&(browser?config.activeEdit.archiveId===item.archiveId:config.activeEdit.id===item.id)){
   if(config.editingSession)finishEditing();
   else{config.activeEdit=null;config.docId=null;config.docKey=null;updateEditingBar();}
  }
  if(config.previewItem?.id===item.id)closePreview();
  renderReportFolders();
  status("✓ Report ត្រូវបានផ្លាស់ទៅ Trash — Report ផ្សេងទៀតនៅដដែល","success");
 }catch(e){status("លុប Report មិនបាន៖ "+(e.message||e),"error");}
 finally{config.busy=false;updateUI();}
}
// Virtual year/month folders keep every existing Drive file in its original place.
const MONTHS_KM=["មករា","កុម្ភៈ","មីនា","មេសា","ឧសភា","មិថុនា","កក្កដា","សីហា","កញ្ញា","តុលា","វិច្ឆិកា","ធ្នូ"];
function reportDate(r){
 const m=/^(\d{4})-(\d{2})-(\d{2})(?=\D|$)/.exec(r.name||"");
 if(m){
  const y=+m[1],mo=+m[2],d=+m[3],dt=new Date(Date.UTC(y,mo-1,d));
  if(dt.getUTCFullYear()===y&&dt.getUTCMonth()+1===mo&&dt.getUTCDate()===d)return m[1]+"-"+m[2]+"-"+m[3];
 }
 const fallback=new Date(r.modifiedTime||"");
 return Number.isNaN(fallback.getTime())?"":fallback.toISOString().slice(0,10);
}
function folderSummary(label,count){
 const s=document.createElement("summary");
 const name=document.createElement("span");name.textContent="📁 "+label;
 const number=document.createElement("small");number.textContent=count+" Reports";
 s.append(name,number);return s;
}

function projectName(r){
 const explicit=String(r.project||"").trim();
 if(explicit)return explicit;
 const name=String(r.name||"").replace(/\.json$/i,"").replace(/^\d{4}-\d{2}-\d{2}\s*-\s*/,"").trim();
 return name||"គម្រោងមិនមានឈ្មោះ";
}
function sortedExports(items){
 // Keep the folder browser newest first, independently from merged PDF ordering.
 return [...items].sort((a,b)=>reportDate(b).localeCompare(reportDate(a))||
  String(a.name||"").localeCompare(String(b.name||""),undefined,{numeric:true,sensitivity:"base"})||
  String(a.id||"").localeCompare(String(b.id||"")));
}
function chronologicalPdfReports(items){
 // A combined report is a chronological bound volume, oldest to newest.
 return [...items].sort((a,b)=>reportDate(a).localeCompare(reportDate(b))||
  String(a.name||"").localeCompare(String(b.name||""),undefined,{numeric:true,sensitivity:"base"})||
  String(a.id||"").localeCompare(String(b.id||"")));
}
function safePdfFilename(name){
 const clean=String(name||"Daily-Reports").replace(/[\/\\:*?"<>|\x00-\x1f]/g,"-").replace(/\s+/g," ").trim().slice(0,110);
 return (clean||"Daily-Reports")+".pdf";
}
function filenameForReports(project,year,month){
 return safePdfFilename(project+(year?"_"+year:"_All-Reports")+(month?"-"+month:""));
}
async function exportReportsPdf(entries,filename,button){
 if(config.busy||!entries.length)return;
 const items=chronologicalPdfReports(entries),oldLabel=button?.textContent||"PDF";
 try{
  // Popup for a renewed Drive token must be initiated by this user click.
  if(items.some(x=>x.source==="drive"))await authorizeDrive();
  if(typeof window.miiMamaDownloadSavedReportsPdf!=="function")throw Error("PDF Export មិនទាន់ដំណើរការ");
  config.busy=true;updateUI();if(button){button.disabled=true;button.textContent="កំពុងបង្កើត PDF...";}
  status("កំពុងបង្កើត PDF រួមចំនួន "+items.length+" Reports...");
  const outcome=await window.miiMamaDownloadSavedReportsPdf({
   count:items.length,filename,
   readAt:index=>readReport(items[index]),
   onProgress:(i,total,pages)=>{
    status("កំពុងបង្កើត PDF: Report "+i+"/"+total+" • ទំព័រ "+pages);
    if(button)button.textContent=i+"/"+total+" Reports...";
   }
  });
  status("✓ PDF "+filename+" ត្រៀមរួច • "+outcome.reports+" Reports / "+outcome.pages+" ទំព័រ","success");
 }catch(e){
  status("មិនអាចទាញយក PDF៖ "+(e?.message||e),"error");
  message("PDF Error: "+(e?.message||e));
 }finally{
  config.busy=false;updateUI();
  if(button){button.disabled=false;button.textContent=oldLabel;}
 }
}
function addFolderPdf(summary,entries,filename,label){
 const button=document.createElement("button");
 button.type="button";button.className="cloud-folder-pdf";
 button.textContent="⬇ PDF រួម";button.title="ទាញយក PDF មួយដែលរួមបញ្ចូល Report ទាំងអស់ក្នុង "+label;
 button.setAttribute("aria-label","ទាញយក PDF រួម "+label);
 button.addEventListener("click",event=>{
  event.preventDefault();event.stopPropagation();
  return exportReportsPdf(entries,filename,button);
 });
 summary.appendChild(button);
}
function renderReportFolders(){
 const list=$("cloudReportsList"),query=$("cloudReportsSearch").value.trim().toLowerCase();
 const allRows=[...config.reports,...config.localReports].map(r=>({...r,reportDate:reportDate(r),projectName:projectName(r)}));
 const rows=sortedExports(allRows.filter(r=>!query||(r.name+" "+r.reportDate+" "+r.projectName).toLowerCase().includes(query)));
 list.replaceChildren();
 const total=config.reports.length+config.localReports.length;
 $("cloudReportsMeta").textContent="បង្ហាញ "+rows.length+" / "+total+" Reports • Drive "+config.reports.length+" • Browser ចាស់ "+config.localReports.length;
 if(!rows.length){
  const empty=document.createElement("p");empty.className="cloud-report-empty";
  empty.textContent=total?"មិនមាន Report ត្រូវនឹងការស្វែងរកទេ":"មិនទាន់មាន Report ក្នុង Drive ឬ Browser Archive";
  list.appendChild(empty);return;
 }
 // Virtual folders only: Project -> Year -> Month. The underlying Drive files
 // remain in their current locations and retain their original file IDs.
 const projects=new Map();
 for(const r of rows){
  const project=r.projectName,y=r.reportDate?r.reportDate.slice(0,4):"ផ្សេងទៀត",m=r.reportDate?r.reportDate.slice(5,7):"00";
  if(!projects.has(project))projects.set(project,new Map());
  const years=projects.get(project);
  if(!years.has(y))years.set(y,new Map());
  const months=years.get(y);
  if(!months.has(m))months.set(m,[]);
  months.get(m).push(r);
 }
 let pi=0;
 for(const [project,years] of projects){
  const group=document.createElement("details");group.className="cloud-project-folder";
  group.open=!!query||pi===0;
  const count=[...years.values()].reduce((a,months)=>a+[...months.values()].reduce((n,items)=>n+items.length,0),0);
  const projectSummary=folderSummary(project,count);
  addFolderPdf(projectSummary,allRows.filter(r=>r.projectName===project),filenameForReports(project),"Project "+project);
  group.appendChild(projectSummary);
  const projectBody=document.createElement("div");projectBody.className="cloud-project-years";
  let yi=0;
  for(const [year,months] of years){
   const yearDetails=document.createElement("details");yearDetails.className="cloud-year-folder";
   yearDetails.open=!!query||(pi===0&&yi===0);
   const yc=[...months.values()].reduce((a,items)=>a+items.length,0);
   const yearSummary=folderSummary(year==="ផ្សេងទៀត"?"មិនមានឆ្នាំ":"ឆ្នាំ "+year,yc);
   addFolderPdf(yearSummary,allRows.filter(r=>r.projectName===project&&(r.reportDate?r.reportDate.slice(0,4):"ផ្សេងទៀត")===year),filenameForReports(project,year==="ផ្សេងទៀត"?"Undated":year),"ឆ្នាំ "+year+" / "+project);
   yearDetails.appendChild(yearSummary);
   const monthWrap=document.createElement("div");monthWrap.className="cloud-months";
   let mi=0;
   for(const [month,items] of months){
    const monthDetails=document.createElement("details");monthDetails.className="cloud-month-folder";
    monthDetails.open=!!query||(pi===0&&yi===0&&mi===0);
    const title=month==="00"?"មិនមានខែ":"ខែ"+MONTHS_KM[Number(month)-1]+" ("+month+"/"+year+")";
    const monthSummary=folderSummary(title,items.length);
    addFolderPdf(monthSummary,allRows.filter(r=>r.projectName===project&&(r.reportDate?r.reportDate.slice(0,4):"ផ្សេងទៀត")===year&&(r.reportDate?r.reportDate.slice(5,7):"00")===month),
      filenameForReports(project,year==="ផ្សេងទៀត"?"Undated":year,month==="00"?"Unknown":month),title+" / "+project);
    monthDetails.appendChild(monthSummary);
    const reportWrap=document.createElement("div");reportWrap.className="cloud-month-reports";
    for(const r of items){
     const line=document.createElement("div");line.className="cloud-report-row";
     const info=document.createElement("div");info.className="cloud-report-info";
     const name=document.createElement("strong");name.textContent=r.name.replace(/\.json$/i,"");
     const sub=document.createElement("small");
     sub.textContent=(r.source==="browser"?"Browser ចាស់":"Google Drive")+
      (r.reportDate?" • "+r.reportDate:"")+
      (r.modifiedTime?" • កែចុងក្រោយ៖ "+new Date(r.modifiedTime).toLocaleString("en-GB"):"");
     const actions=document.createElement("div");actions.className="cloud-report-actions";
     const view=document.createElement("button");view.type="button";view.textContent="មើល";
     view.addEventListener("click",()=>previewReport(r));
     const pdf=document.createElement("button");pdf.type="button";pdf.className="cloud-report-pdf";pdf.textContent="⬇ PDF";
     pdf.title="ទាញយក Report នេះជា PDF";
     pdf.addEventListener("click",()=>exportReportsPdf([r],safePdfFilename(r.name.replace(/.json$/i,"")),pdf));
     const del=document.createElement("button");del.type="button";del.className="cloud-danger-btn";del.textContent="លុប";
     del.addEventListener("click",()=>deleteReport(r));
     actions.append(view,pdf,del);info.append(name,sub);line.append(info,actions);reportWrap.appendChild(line);
    }
    monthDetails.appendChild(reportWrap);monthWrap.appendChild(monthDetails);mi++;
   }
   yearDetails.appendChild(monthWrap);projectBody.appendChild(yearDetails);yi++;
  }
  group.appendChild(projectBody);list.appendChild(group);pi++;
 }
}
async function openBrowserReport(id){
 if(config.busy)return;
 if(window.MiiReportBridge?.isDirty?.()&&!confirm("Report បច្ចុប្បន្នមិនទាន់ Save។ ចង់បើក Report ចាស់មែនទេ?"))return;
 config.busy=true;updateUI();
 try{
  if(!window.MiiReportBridge?.openLegacyArchive)throw Error("មិនមានបណ្ណសារ Browser ក្នុងឧបករណ៍នេះ");
  await window.MiiReportBridge.openLegacyArchive(id);
  config.docId=null;config.docKey=null;
  $("cloudReportsPanel").hidden=true;
  status("✓ បានបើក Report ក្នុង Browser ចាស់។ ចុច Save ទៅ Drive ដើម្បីរក្សាទុកដោយដៃ។","success");
 }catch(e){status("មិនអាចបើក Report ក្នុង Browser៖ "+e.message,"error");}
 finally{config.busy=false;updateUI();}
}
async function showReports(){
 if(config.busy)return;
 config.busy=true;updateUI();
 try{
  // This is a user click: if the Drive token was lost on refresh, request it
  // now without a separate 'reconnect' button.
  await authorizeDrive();
  status("កំពុងទាញយកបញ្ជី Reports...");
  const local=window.MiiReportBridge?.listLegacyArchives?await window.MiiReportBridge.listLegacyArchives():[];
  config.localReports=local.map(x=>({id:"browser:"+x.id,archiveId:x.id,source:"browser",project:x.project,name:reportName(x),modifiedTime:new Date(x.updatedAt||Date.now()).toISOString()}));
  const [reports]=await Promise.all([listReports(),refreshDriveQuota()]);
  config.reports=reports.map(r=>({...r,source:"drive"}));
  $("cloudReportsSearch").value="";
  renderReportFolders();
  $("cloudReportsPanel").hidden=false;
  status("✓ Drive: "+config.reports.length+" Reports • Browser ចាស់: "+config.localReports.length+" Reports","success");
 }catch(e){status("មិនអាចបង្ហាញ Report៖ "+e.message,"error");}
 finally{config.busy=false;updateUI();}
}
async function logout(){
 if(config.auth)await config.auth.signOut();
 config.user=null;config.token=null;config.tokenUntil=0;config.folderId=null;config.docId=null;config.docKey=null;config.reports=[];config.localReports=[];config.activeEdit=null;config.editingSession=null;config.editBaseline=null;closePreview();updateEditingBar();
 $("cloudReportsPanel").hidden=true;
 updateUI();status("បានចេញពី Google Account — Report មិនទាន់រក្សាទុកនឹងនៅតែក្នុង Editor");
}
async function init(){
 updateUI();status("កំពុងភ្ជាប់ Google Login...");
 try{
  if(!window.firebase?.initializeApp||!window.firebase?.auth||!window.firebase?.firestore)throw Error("Google/Firebase SDK មិនទាន់ផ្ទុកបាន");
  const options=await firebaseConfig();
  if(!firebase.apps.length)firebase.initializeApp(options);
  config.auth=firebase.auth();config.db=firebase.firestore();
  await config.auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
  config.auth.onAuthStateChanged(user=>{
   if(config.user?.uid!==user?.uid){config.docId=null;config.docKey=null;config.folderId=null;config.reports=[];config.localReports=[];config.token=null;config.tokenUntil=0;config.activeEdit=null;config.editingSession=null;config.editBaseline=null;closePreview();updateEditingBar();}
   config.user=user;updateUI();
   status(user?"✓ បានចូល Google — ចុច Save ឬ My Reports បាន (Drive សុំសិទ្ធិតែពេលចាំបាច់)":"សូម Login ដើម្បីរក្សាទុក Report ទៅ Google Drive");
  });
 }catch(e){status("Google Login មិនទាន់ដំណើរការ៖ "+e.message,"error");}
}
$("googleLogin").addEventListener("click",googleLogin);
$("googleLogout").addEventListener("click",logout);
$("driveSave").addEventListener("click",save);
$("driveReports").addEventListener("click",showReports);
$("cloudReportsClose").addEventListener("click",()=>$("cloudReportsPanel").hidden=true);
$("cloudReportsSearch").addEventListener("input",renderReportFolders);
$("cloudA4Fit").addEventListener("click",()=>updateA4Scale(true));
$("cloudA4ZoomIn").addEventListener("click",()=>zoomA4(1));
$("cloudA4ZoomOut").addEventListener("click",()=>zoomA4(-1));
window.addEventListener?.("resize",()=>{if(config.previewItem&&!$("cloudPreview").hidden)updateA4Scale()});
$("cloudQuotaRefresh").addEventListener("click",async()=>{
 if(config.busy||!config.user)return;
 try{await authorizeDrive();await refreshDriveQuota();}
 catch(e){showQuota(null);status("មិនអាចធ្វើបច្ចុប្បន្នភាពទំហំ Drive៖ "+(e?.message||e),"error");}
});
$("cloudPreviewClose").addEventListener("click",closePreview);
$("cloudPreviewEdit").addEventListener("click",editPreview);
$("cloudPreviewDelete").addEventListener("click",()=>deleteReport(config.previewItem));
$("cloudPreview").addEventListener("click",e=>{if(e.target===$("cloudPreview"))closePreview();});
$("cloudEditSave").addEventListener("click",save);
$("cloudEditBack").addEventListener("click",backFromEditing);
$("cloudEditDelete").addEventListener("click",()=>deleteReport(config.activeEdit));
window.MiiCloudReports={newReport(){config.docId=null;config.docKey=null;config.activeEdit=null;config.editingSession=null;config.editBaseline=null;updateEditingBar();}};
init();
})();