/* Mii mama Daily Report | explicit Google Drive save.
 * No background upload, no auto-save and no stored Google tokens.
 * Google OAuth is requested solely on user click. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const API="https://www.googleapis.com/drive/v3/files";
const UPLOAD="https://www.googleapis.com/upload/drive/v3/files";
const MIME="application/json";
const FORMAT="mii-mama-daily-report-v1";
const FOLDER="Mii mama Daily Reports";
const DRIVE_SCOPE="https://www.googleapis.com/auth/drive.file";
const config={auth:null,db:null,token:null,tokenUntil:0,user:null,docId:null,folderId:null,busy:false,reports:[]};
const notices={};
function status(text,kind="info"){
 const el=$("cloudStatus");
 if(el){el.textContent=text;el.dataset.state=kind;}
}
function message(text){if(typeof window.notify==="function")window.notify(text);else status(text,"error");}
function authReady(){return config.auth&&config.user;}
function driveReady(){return !!(authReady()&&config.token&&Date.now()<config.tokenUntil);}
function updateUI(){
 const user=config.user,connected=driveReady();
 // Once Drive is authorized, the reconnect button disappears completely.
 $("googleLogin").hidden=connected;
 $("googleLogin").textContent=user?"បន្តភ្ជាប់ Google":"ចូលប្រើជាមួយ Google";
 $("googleLogout").hidden=!user;
 $("driveSave").disabled=!connected||config.busy;
 $("driveReports").disabled=!connected||config.busy;
 $("cloudAccount").textContent=user?(connected?"✓ ":"")+(user.displayName||user.email||"Google Account"):"មិនទាន់ភ្ជាប់ Google Account";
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
 p.setCustomParameters({prompt:"consent select_account"});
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
async function googleLogin(){
 if(!config.auth){message("Firebase Login មិនទាន់បានរៀបចំរួច");return;}
 try{
  config.busy=true;updateUI();status("កំពុងភ្ជាប់ Google...");
  const result=await config.auth.signInWithPopup(provider());
  // Bind the account first; an auth-state notification must not clear the new Drive token.
  config.user=result.user;
  setCredential(result);
  updateUI();
  // Google login and Google Drive authorization are separate. Verify both.
  await request(API+"?"+new URLSearchParams({pageSize:"1",fields:"files(id)"}));
  status("✓ Google Drive បានភ្ជាប់ — អាចចុចរក្សាទុកបាន","success");
 }catch(e){
  status("Google Drive មិនទាន់ភ្ជាប់បាន៖ "+(e.message||"សូមពិនិត្យ Google permissions"),"error");
 }finally{config.busy=false;updateUI();}
}
async function getToken(){
 if(!authReady())throw Error("សូម Login Google ជាមុន");
 if(!config.token)throw Error("Google Login បានរួច ប៉ុន្តែ Drive មិនទាន់ភ្ជាប់។ សូមចុច «បន្តភ្ជាប់ Google»។");
 if(Date.now()<config.tokenUntil)return config.token;
 // Refresh Drive scope deliberately via a user-visible Login action.
 throw Error("សិទ្ធិ Drive ផុតកំណត់។ សូមចុច «បន្តភ្ជាប់ Google» រួចរក្សាទុក។");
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
 const folder=await findFolder();
 const q="'"+folder+"' in parents and trashed = false and mimeType = 'application/json'";
 const all=[],seen=new Set();let next="";
 do{
  const params=new URLSearchParams({q,fields:"nextPageToken,files(id,name,mimeType,modifiedTime,size)",pageSize:"1000",orderBy:"modifiedTime desc"});
  if(next)params.set("pageToken",next);
  const result=await request(API+"?"+params.toString());
  all.push(...(result.files||[]));
  next=result.nextPageToken||"";
  if(next){if(seen.has(next))throw Error("Google Drive បានបញ្ជូនទំព័រដដែល។ សូមសាកម្ដងទៀត។");seen.add(next);}
 }while(next);
 return all.filter(x=>x.name.toLowerCase().endsWith(".json"));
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
async function save(){
 if(config.busy)return;
 if(!authReady()){message("សូម Login Google ជាមុន");return;}
 config.busy=true;updateUI();
 try{
  status("កំពុងរក្សាទុកទៅ Google Drive...","info");
  const snapshot=takeSnapshot(),folder=await findFolder();
  let id=config.docId;
  if(id)await updateDriveFile(id,snapshot.name,snapshot.text);
  else{const created=await createDriveFile(folder,snapshot.name,snapshot.text);id=created.id;}
  if(!id)throw Error("Google Drive មិនបានផ្ដល់ File ID");
  config.docId=id;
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
  status("✓ បានរក្សាទុកទៅ Google Drive — "+snapshot.name,"success");
  message("បានរក្សាទុក Report រួចទៅ Google Drive");
 }catch(e){status("រក្សាទុកមិនបាន៖ "+(e.message||e),"error");}
 finally{config.busy=false;updateUI();}
}
async function openReport(id){
 if(config.busy)return;
 if(window.MiiReportBridge?.isDirty?.()&&!confirm("Report បច្ចុប្បន្នមិនទាន់រក្សាទុក។ ចង់បើក Report ផ្សេងដោយមិន Save មែនទេ?"))return;
 config.busy=true;updateUI();
 try{
  status("កំពុងទាញយក Report ពី Drive...");
  const obj=await request(API+"/"+encodeURIComponent(id)+"?alt=media");
  if(obj.format!==FORMAT||!obj.data||typeof obj.data!=="object"||!Array.isArray(obj.data.photos))throw Error("ឯកសារមិនមែនជា Mii mama Daily Report");
  const size=JSON.stringify(obj.data).length;if(size>22*1024*1024)throw Error("ឯកសារធំពេក");
  window.MiiReportBridge.loadState(obj.data);
  config.docId=id;
  $("cloudReportsPanel").hidden=true;
  status("✓ បានបើក Report — អាចកែ ហើយចុចរក្សាទុកម្ដងទៀត","success");
 }catch(e){status("មិនអាចបើក Report៖ "+e.message,"error");}
 finally{config.busy=false;updateUI();}
}
// Virtual year/month folders keep every existing Drive file in its original place.
const MONTHS_KM=["មករា","កុម្ភៈ","មីនា","មេសា","ឧសភា","មិថុនា","កក្កដា","សីហា","កញ្ញា","តុលា","វិច្ឆិកា","ធ្នូ"];
function reportDate(r){
 const m=/^(\\d{4})-(\\d{2})-(\\d{2})(?=\\D|$)/.exec(r.name||"");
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
function renderReportFolders(){
 const list=$("cloudReportsList"),query=$("cloudReportsSearch").value.trim().toLowerCase();
 const rows=config.reports.map(r=>({...r,reportDate:reportDate(r)}))
  .filter(r=>!query||(r.name+" "+r.reportDate).toLowerCase().includes(query))
  .sort((a,b)=>b.reportDate.localeCompare(a.reportDate)||a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:"base"}));
 list.replaceChildren();
 $("cloudReportsMeta").textContent="បង្ហាញ "+rows.length+" / "+config.reports.length+" Reports • រៀបតាមកាលបរិច្ឆេទ";
 if(!rows.length){const empty=document.createElement("p");empty.className="cloud-report-empty";empty.textContent=config.reports.length?"មិនមាន Report ត្រូវនឹងការស្វែងរកទេ":"មិនទាន់មាន Report ដែលបានរក្សាទុកក្នុង Google Drive";list.appendChild(empty);return;}
 const years=new Map();
 for(const r of rows){
  const y=r.reportDate?r.reportDate.slice(0,4):"ផ្សេងទៀត",m=r.reportDate?r.reportDate.slice(5,7):"00";
  if(!years.has(y))years.set(y,new Map());
  const months=years.get(y);
  if(!months.has(m))months.set(m,[]);
  months.get(m).push(r);
 }
 let yearIndex=0;
 for(const [y,months] of years){
  const year=document.createElement("details");year.className="cloud-year-folder";year.open=!!query||yearIndex===0;
  const yearCount=[...months.values()].reduce((sum,items)=>sum+items.length,0);
  year.appendChild(folderSummary(y==="ផ្សេងទៀត"?"មិនមានឆ្នាំ":"ឆ្នាំ "+y,yearCount));
  const monthWrap=document.createElement("div");monthWrap.className="cloud-months";
  let monthIndex=0;
  for(const [m,items] of months){
   const month=document.createElement("details");month.className="cloud-month-folder";month.open=!!query||(yearIndex===0&&monthIndex===0);
   const label=m==="00"?"មិនមានខែ":"ខែ"+MONTHS_KM[Number(m)-1]+" ("+m+"/"+y+")";
   month.appendChild(folderSummary(label,items.length));
   const reportWrap=document.createElement("div");reportWrap.className="cloud-month-reports";
   for(const r of items){
    const line=document.createElement("div");line.className="cloud-report-row";
    const info=document.createElement("div");info.className="cloud-report-info";
    const name=document.createElement("strong");name.textContent=r.name.replace(/\\.json$/i,"");
    const sub=document.createElement("small");sub.textContent=(r.reportDate?"កាលបរិច្ឆេទ៖ "+r.reportDate+" • ":"")+(r.modifiedTime?"កែចុងក្រោយ៖ "+new Date(r.modifiedTime).toLocaleString("en-GB"):"");
    const b=document.createElement("button");b.type="button";b.textContent="បើក / កែ";b.addEventListener("click",()=>openReport(r.id));
    info.append(name,sub);line.append(info,b);reportWrap.appendChild(line);
   }
   month.appendChild(reportWrap);monthWrap.appendChild(month);monthIndex++;
  }
  year.appendChild(monthWrap);list.appendChild(year);yearIndex++;
 }
}
async function showReports(){
 if(config.busy)return;
 config.busy=true;updateUI();
 try{
  status("កំពុងទាញយកបញ្ជី Report ទាំងអស់ពី Google Drive...");
  config.reports=await listReports();
  $("cloudReportsSearch").value="";
  renderReportFolders();
  $("cloudReportsPanel").hidden=false;
  status("✓ រកឃើញ "+config.reports.length+" Reports ក្នុង Google Drive","success");
 }catch(e){status("មិនអាចបង្ហាញ Report៖ "+e.message,"error");}
 finally{config.busy=false;updateUI();}
}
async function logout(){
 if(config.auth)await config.auth.signOut();
 config.user=null;config.token=null;config.tokenUntil=0;config.folderId=null;config.docId=null;config.reports=[];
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
  config.auth.onAuthStateChanged(user=>{
   if(config.user?.uid!==user?.uid){config.docId=null;config.folderId=null;config.token=null;config.tokenUntil=0;}
   config.user=user;updateUI();
   status(user?(driveReady()?"✓ Google Drive បានភ្ជាប់":"បានចូល Google — សូមចុច «បន្តភ្ជាប់ Google» ដើម្បីប្រើ Drive"):"សូម Login ដើម្បីរក្សាទុក Report ទៅ Google Drive");
  });
 }catch(e){status("Google Login មិនទាន់ដំណើរការ៖ "+e.message,"error");}
}
$("googleLogin").addEventListener("click",googleLogin);
$("googleLogout").addEventListener("click",logout);
$("driveSave").addEventListener("click",save);
$("driveReports").addEventListener("click",showReports);
$("cloudReportsClose").addEventListener("click",()=>$("cloudReportsPanel").hidden=true);
$("cloudReportsSearch").addEventListener("input",renderReportFolders);
window.MiiCloudReports={newReport(){config.docId=null;}};
init();
})();