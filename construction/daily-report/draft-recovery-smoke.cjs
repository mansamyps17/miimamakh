const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const assert=require("node:assert/strict");
const html=fs.readFileSync(path.join(__dirname,"index.html"),"utf8");
const begin=html.indexOf("function nextDraftTimestamp(){");
const end=html.indexOf("// A deliberate per-report snapshot.",begin);
const rs=html.indexOf("async function restoreDraft(){");
const re=html.indexOf("function bindFields(){",rs);
assert(begin>=0&&end>begin&&rs>=0&&re>rs,"Locate production draft functions");
const production=html.slice(begin,end)+"\n"+html.slice(rs,re);
assert(html.includes("scheduleRender(){scheduleAutoSave()")||html.includes("function scheduleRender(){scheduleAutoSave()"),"Editor edits trigger draft saves");
assert(html.includes('window.addEventListener("pagehide",flushDraftOnExit)')||html.includes("window.addEventListener('pagehide',flushDraftOnExit)"),"Page hide flushes draft");
assert(html.includes("document.addEventListener('visibilitychange'"),"Mobile tab switch flushes draft");
assert(html.includes("syncDraftAfterExternalLoad();setSaveStatus('✓ បានរក្សាទុកក្នុង Google Drive')"),"Cloud Save refreshes browser draft");
async function run(){
 const docs=new Map(),local=new Map();
 const fakeLocal={setItem(k,v){local.set(k,v)},getItem(k){return local.get(k)||null}};
 function runtime(){
  const statuses=[],ctx={
   state:{project:"",date:"",majorWork:"",photos:[]},TEXT_KEY:"constructionDailyDraftV2Text",DRAFT_ID:"current",lastStoredAt:0,
   storageReady:true,saveTimeout:null,saveQueue:Promise.resolve(),editedBeforeRestore:false,
   initialState(){return {project:"",date:"",majorWork:"",photos:[]}},
   localStorage:fakeLocal,console,Date,Math,JSON,Promise,setTimeout,clearTimeout,
   dbWrite:async(p)=>{docs.set(p.id,structuredClone(p))},
   dbRead:async()=>structuredClone(docs.get("current")||null),
   resetTo(data){ctx.state=data},setSaveStatus(s){statuses.push(s)},notify(){}
  };
  vm.createContext(ctx);
  vm.runInContext(production+
   "\nthis.draftAPI={scheduleAutoSave,persistDraft,restoreDraft,syncDraftAfterExternalLoad,getDirty:()=>reportDirty,setDirty:v=>{reportDirty=v}};",ctx);
  ctx.api=ctx.draftAPI;ctx.statuses=statuses;
  return ctx;
 }
 // A refresh faster than the 500ms image snapshot still preserves text.
 const a=runtime();a.state.project="Gold Residence";a.state.date="2026-12-03";a.state.majorWork="Initial";
 a.api.scheduleAutoSave();a.state.majorWork="Latest Khmer ការងារបូក";a.api.scheduleAutoSave();
 assert(local.get("constructionDailyDraftV2Text")?.includes("Latest Khmer"),"Every input writes text synchronously");
 clearTimeout(a.saveTimeout); // Model browser unload before the debounce completes.
 const b=runtime();b.storageReady=false;await b.api.restoreDraft();
 assert.equal(b.state.majorWork,"Latest Khmer ការងារបូក","Immediate refresh restores most recent keystroke");
 assert.equal(b.api.getDirty(),true,"Unsaved Drive flag is retained");
 // Photo additions go through IndexedDB and recover with captions.
 b.state.photos=[{src:"data:image/jpeg;base64,SGVsbG8=",caption:"រូបថតការដ្ឋាន"}];
 b.api.scheduleAutoSave(true);await b.saveQueue;
 const c=runtime();c.storageReady=false;await c.api.restoreDraft();
 assert.equal(c.state.photos[0].caption,"រូបថតការដ្ឋាន","Photo caption restored from local backup");
 assert.equal(c.state.photos[0].src,"data:image/jpeg;base64,SGVsbG8=","Image itself restored from IndexedDB");
 // Loading an already saved report must not resurrect a different old draft.
 c.state.project="Project B";c.state.date="2026-12-04";c.state.majorWork="Saved from Google Drive";
 c.state.photos=[];c.api.setDirty(false);c.api.syncDraftAfterExternalLoad();await c.saveQueue;
 const d=runtime();d.storageReady=false;await d.api.restoreDraft();
 assert.equal(d.state.project,"Project B","Restores latest opened Drive report rather than older draft");
 assert.equal(d.state.majorWork,"Saved from Google Drive");
 assert.equal(d.api.getDirty(),false,"Previously saved report is not falsely marked unsaved");
 // A new report, saved before DB finishes, must not adopt the previous report photos.
 d.state.project="Project C";d.state.date="2026-12-05";d.state.majorWork="New draft";
 d.api.scheduleAutoSave();
 clearTimeout(d.saveTimeout);
 const e=runtime();e.storageReady=false;await e.api.restoreDraft();
 assert.equal(e.state.project,"Project C");
 assert.equal(e.state.photos.length,0,"Do not attach previous project photos to a different draft");
 console.log("PASS: rapid refresh restores text; IndexedDB restores photos; Google Drive Save remains manual; report switches never resurrect old drafts.");
}
run().catch(e=>{console.error(e);process.exitCode=1});
