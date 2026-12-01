"use strict";
/* Standalone offline PDF download for construction takeoff. A4 raster pages
 * preserve Khmer glyphs without a printer driver or remote PDF API. */
(function(root){
 const W=1190,H=1684,PDFW=595.28,PDFH=841.89,M=56,R=1134,YTOP=305,YBOT=1545;
 const X=[M,102,355,656,780,876,R];
 const LABELS=["#","មុខការងារ / Item","ពណ៌នា / Detail","ចំនួន","ឯកតា","សម្គាល់ / Note"];
 function bytes(s){return new TextEncoder().encode(s);}
 function assemble(parts){const size=parts.reduce((v,p)=>v+p.length,0),data=new Uint8Array(size);let offset=0;for(const p of parts){data.set(p,offset);offset+=p.length;}return data;}
 function encodePDF(images){
  const chunks=[],xref=[0];let offset=0;
  function write(b){chunks.push(b);offset+=b.length;}
  function text(s){write(bytes(s));}
  function obj(id,s){xref[id]=offset;text(id+" 0 obj\n"+s+"\nendobj\n");}
  text("%PDF-1.4\n%");write(new Uint8Array([226,227,207,211]));text("\n");
  obj(1,"<< /Type /Catalog /Pages 2 0 R >>");
  obj(2,"<< /Type /Pages /Kids [ "+images.map((_,i)=>(i*3+5)+" 0 R").join(" ")+" ] /Count "+images.length+" >>");
  images.forEach((image,i)=>{
   const id=3+i*3,stream=id+1,page=id+2;
   xref[id]=offset;
   text(id+" 0 obj\n<< /Type /XObject /Subtype /Image /Width "+W+" /Height "+H+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+image.length+" >>\nstream\n");
   write(image);text("\nendstream\nendobj\n");
   const instructions="q\n"+PDFW+" 0 0 "+PDFH+" 0 0 cm\n/Im0 Do\nQ\n";
   obj(stream,"<< /Length "+bytes(instructions).length+" >>\nstream\n"+instructions+"endstream");
   obj(page,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+PDFW+" "+PDFH+"] /Resources << /XObject << /Im0 "+id+" 0 R >> >> /Contents "+stream+" 0 R >>");
  });
  const xrefOffset=offset;const count=images.length*3+3;
  text("xref\n0 "+count+"\n0000000000 65535 f \n");
  for(let i=1;i<count;i++)text(String(xref[i]).padStart(10,"0")+" 00000 n \n");
  text("trailer\n<< /Size "+count+" /Root 1 0 R >>\nstartxref\n"+xrefOffset+"\n%%EOF\n");
  return assemble(chunks);
 }
 function wrap(ctx,raw,width){
  const result=[],v=String(raw??"").replace(/\r/g,"");
  for(const paragraph of v.split("\n")){
   let str="";
   if(!paragraph){result.push("");continue;}
   const tokens=paragraph.split(/(\s+)/u);
   for(const token of tokens){
    if(!token)continue;
    if(ctx.measureText(str+token).width<=width){str+=token;continue;}
    if(str.trim()){result.push(str.trim());str="";}
    if(ctx.measureText(token).width<=width){str=token.trimStart();continue;}
    const parts=typeof Intl!=="undefined"&&Intl.Segmenter?Array.from(new Intl.Segmenter("km",{granularity:"grapheme"}).segment(token),x=>x.segment):Array.from(token);
    for(const part of parts){
     if(str&&ctx.measureText(str+part).width>width){result.push(str);str="";}
     str+=part;
    }
   }
   result.push(str.trim());
  }
  return result.length?result:[""];
 }
 function name(category){
  const slug=String(category||"Takeoff").replace(/[^a-z0-9_-]/gi,"").slice(0,28)||"Takeoff",date=new Date();
  return "MiiMama-"+slug+"-"+date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0")+".pdf";
 }
 function generate(rows,category,opts={}){
  if(!Array.isArray(rows)||rows.length===0)throw Error("សូមបញ្ចូលបរិមាណទៅតារាងជាមុន");
  if(rows.length>1000)throw Error("មានទិន្នន័យច្រើនពេកសម្រាប់ PDF");
  const canvas=opts.canvas||root.document.createElement("canvas");canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Browser មិនគាំទ្រ Canvas PDF");
  const images=[];let page=0,y=YTOP;
  function font(size=17,bold=false){ctx.font=(bold?"700 ":"400 ")+size+'px "Noto Sans Khmer","Khmer OS",Arial,sans-serif';}
  function text(value,x,yy,size=17,bold=false,color="#254538"){
   font(size,bold);ctx.fillStyle=color;ctx.textBaseline="top";ctx.fillText(String(value),x,yy);
  }
  function line(x1,y1,x2,y2,color="#c3d1c9"){
   ctx.strokeStyle=color;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
  }
  function start(){
   page++;y=YTOP;
   ctx.fillStyle="#fff";ctx.fillRect(0,0,W,H);
   ctx.fillStyle="#1b654f";ctx.fillRect(M,54,62,58);
   text("MM",M+10,62,29,true,"#fff");
   text("Mii mama",M+75,55,29,true,"#153f31");
   text("FOR CONSTRUCTION",M+75,98,15,true,"#52856e");
   line(M,132,R,132,"#38745a");
   text("បញ្ជីបរិមាណសំណង់ / QUANTITY TAKEOFF",M,150,27,true,"#184d3a");
   text("ប្រភេទ / Category: "+category,M,200,19);
   text("PRELIMINARY ESTIMATE • Verify with approved drawings and specifications",M,232,14,false,"#6c8174");
   ctx.fillStyle="#edf5ef";ctx.fillRect(M,YTOP,R-M,46);
   X.forEach(x=>line(x,YTOP,x,YTOP+46));
   for(let i=0;i<LABELS.length;i++)text(LABELS[i],X[i]+7,YTOP+9,15,true);
   line(M,YTOP,R,YTOP);line(M,YTOP+46,R,YTOP+46);
   y=YTOP+46;
  }
  function finish(){
   line(M,1592,R,1592);
   text("Mii mama • For Construction",M,1608,16,false,"#678070");
   text("A4 / Page "+page,R-161,1608,16,false,"#678070");
   const src=canvas.toDataURL("image/jpeg",.82).split(",")[1];
   if(!src)throw Error("PDF image generation failed");
   const bin=atob(src),arr=new Uint8Array(bin.length);
   for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
   images.push(arr);
  }
  start();
  for(let row=0;row<rows.length;row++){
   const item=rows[row];
   const values=[row+1,item.title||"",item.detail||"",Number(item.qty||0).toLocaleString("en-US",{maximumFractionDigits:5}),item.unit||"",item.note||""];
   const wrapped=values.map((v,i)=>{font(i===3?17:16,i===3);return wrap(ctx,v,X[i+1]-X[i]-13);});
   const maxLines=Math.max(...wrapped.map(a=>a.length));let used=0;
   while(used<maxLines){
    const room=Math.floor((YBOT-y-15)/26);
    if(room<2){finish();start();continue;}
    const taken=Math.min(room,20,maxLines-used);
    const height=Math.max(46,taken*26+12);
    if(y+height>YBOT){finish();start();continue;}
    if(row%2===0){ctx.fillStyle="#f9fbf9";ctx.fillRect(M,y,R-M,height);}
    for(const col of X)line(col,y,col,y+height);
    wrapped.forEach((cell,i)=>{
     let yy=y+7;for(const val of cell.slice(used,used+taken)){text(val,X[i]+7,yy,i===3?17:16,i===3);yy+=26;}
    });
    line(M,y+height,R,y+height);
    y+=height;used+=taken;
    if(used<maxLines){finish();start();}
   }
  }
  finish();
  return encodePDF(images);
 }
 // Keep a real File for iOS Safari's native Share > Save to Files.
 // The browser's download anchor often opens an inline PDF on iPhone, which
 // does not persist in Files until the user explicitly saves it.
 function createFile(rows,category,key){
  const pdf=generate(rows,category);
  const filename=name(key);
  const file=new File([pdf],filename,{type:"application/pdf",lastModified:Date.now()});
  return {file,filename,bytes:pdf.length};
 }
 async function saveToDevice(rows,category,key){
  const out=createFile(rows,category,key);
  const nav=root.navigator||{};
  if(typeof nav.share==="function"&&typeof nav.canShare==="function"&&nav.canShare({files:[out.file]})){
   try{
    // Share only the PDF file; Telegram may send title/text as an extra chat message.
    await nav.share({files:[out.file]});
    return {...out,method:"share"};
   }catch(e){
    // User dismissed native share sheet: don't trigger an unexpected download.
    if(e&&e.name==="AbortError")return {...out,method:"cancelled"};
    // Restricted contexts may reject Share; expose a manual save link.
   }
  }
  // Desktop supports direct download. On iOS without File Share support,
  // return a visible manual Save link rather than a silent anchor click.
  const url=URL.createObjectURL(out.file);
  const mobile=/iPhone|iPad|iPod/i.test(nav.userAgent||"")||
   (nav.platform==="MacIntel"&&nav.maxTouchPoints>1);
  if(mobile)return {...out,method:"manual",url};
  const a=root.document.createElement("a");a.href=url;a.download=out.filename;a.style.display="none";
  root.document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  return {...out,method:"download"};
 }
 // Preserve previous API for non-mobile integrations/tests.
 function download(rows,category,key){
  const pdf=generate(rows,category),blob=new Blob([pdf],{type:"application/pdf"}),url=URL.createObjectURL(blob);
  const a=root.document.createElement("a");a.href=url;a.download=name(key);a.style.display="none";
  root.document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  return {filename:a.download,bytes:pdf.length};
 }
 root.MiiTakeoffPDF={generate,download,createFile,saveToDevice,encodePDF,name};
})(typeof window!=="undefined"?window:globalThis);