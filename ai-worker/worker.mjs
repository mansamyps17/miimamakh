// Mii mama AI Poster — Khmer label references v1.1
const MODEL = '@cf/black-forest-labs/flux-2-klein-4b';
const ORIGIN = 'https://mansamyps17.github.io';
const MAX_FILE = 2 * 1024 * 1024;
const MAX_BODY = 5 * 1024 * 1024;
const STYLES = {
 white:'Clean white seamless studio background, realistic soft contact shadows, professional e-commerce product photography.',
 poster:'Premium advertising photography, elegant creative studio background, realistic lighting, tasteful composition and soft shadows.',
 luxury:'Sophisticated luxury studio photography, rich restrained colors, elegant directional lighting and subtle realistic reflections.',
 natural:'Natural lifestyle product photography, soft daylight, tasteful organic background and realistic contact shadows.'
};
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
function promptFor(style,detail){
 return 'Create a polished photorealistic product photograph from reference image 0. '+STYLES[style]+' The original product is the only product identity reference. Preserve its exact shape, packaging, proportions, colors, brand, label layout and all existing printed characters, especially Khmer script. Treat the printed label as a fixed visual design: faithfully reproduce every visible Khmer glyph, vowel mark, subscript, spacing, Latin letter, logo and number. Do not translate, transliterate, paraphrase, invent, replace, mirror or add text. '+(detail?'Reference image 1 is a close-up of the SAME original package label, for exact visual text and logo detail only. Do not place it as a second product or separate graphic. Match its glyph shapes to the label on the product from image 0. ':'')+'Make the product label clear, sharp, readable and facing the camera where consistent with the reference. Keep the product centered with space around it. Improve the background, lighting, reflections and shadows naturally. Do not add promotional text, watermarks or new labels.';
}
async function validJpeg(file){
 if(!(file instanceof Blob)||file.size<4||file.size>MAX_FILE||file.type!=='image/jpeg')return false;
 const a=new Uint8Array(await file.arrayBuffer());
 if(a[0]!==255||a[1]!==216)return false;
 let i=2;
 while(i<a.length){
  if(a[i++]!==255)return false;
  while(i<a.length&&a[i]===255)i++;
  const marker=a[i++];
  if(marker===0xd9||marker===0xda)return false;
  if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
  if(i+2>a.length)return false;
  const len=(a[i]<<8)|a[i+1];
  if(len<2||i+len>a.length)return false;
  if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){
   if(len<8)return false;
   const h=(a[i+3]<<8)|a[i+4],w=(a[i+5]<<8)|a[i+6];
   return w>0&&h>0&&w<512&&h<512;
  }
  i+=len;
 }
 return false;
}
function classify(e){
 const m=String(e?.message||e||'').toLowerCase();
 const status=Number(e?.status||e?.statusCode||0);
 if(/quota|neurons|daily limit|allocation|usage limit/.test(m))return [429,'AI daily quota or usage limit reached. Check Workers AI usage.','QUOTA'];
 if(status===429||/rate limit|too many requests/.test(m))return [429,'AI is rate limited. Try again later.','RATE_LIMIT'];
 if(/timeout|timed out|deadline/.test(m))return [504,'AI request timed out. Try again later.','TIMEOUT'];
 if(/image|dimension|invalid input|validation/.test(m)&&/invalid|unsupported|size|dimension|validation/.test(m))return [422,'AI rejected the reference image. Try another photo or remove the optional close-up.','INPUT_REJECTED'];
 return [502,'AI generation failed. Check mii-mama-ai Observability logs for the request ID.','AI_FAILURE'];
}
export default {async fetch(request,env){
 const u=new URL(request.url);
 const origin=request.headers.get('Origin');
 if(origin&&origin!==ORIGIN)return json({success:false,error:'Origin not allowed'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600'}});
 if(request.method==='GET'&&u.pathname==='/')return json({service:'Mii Mama AI Poster',ready:!!env.AI,access:'public',version:'1.1-khmer-reference',supportsLabelReference:true,model:MODEL});
 if(request.method!=='POST'||u.pathname!=='/')return json({success:false,error:'Not found'},404);
 if(!env.AI)return json({success:false,error:'Workers AI binding AI is missing.',code:'BINDING_MISSING'},503);
 const id=crypto.randomUUID();
 if(!/^multipart\/form-data\b/i.test(request.headers.get('content-type')||''))return json({success:false,error:'Expected multipart form data.',code:'INPUT'},400);
 if(Number(request.headers.get('content-length')||0)>MAX_BODY)return json({success:false,error:'Reference upload too large.',code:'INPUT'},413);
 let input;
 try{input=await request.formData()}catch{return json({success:false,error:'Invalid upload.',code:'INPUT'},400)}
 const image=input.get('image'),label=input.get('label_image'),style=String(input.get('style')||'white');
 if(!Object.hasOwn(STYLES,style))return json({success:false,error:'Invalid style.',code:'INPUT'},400);
 if(!await validJpeg(image)||(label!==null&&!await validJpeg(label)))return json({success:false,error:'Reference must be a JPEG smaller than 512 × 512 pixels.',code:'INPUT'},422);
 try{
  const form=new FormData();form.append('input_image_0',image,'product.jpg');
  if(label)form.append('input_image_1',label,'label.jpg');
  form.append('prompt',promptFor(style,!!label));form.append('width','1024');form.append('height','1024');
  const payload=new Response(form);
  const output=await env.AI.run(MODEL,{multipart:{body:payload.body,contentType:payload.headers.get('content-type')}});
  if(typeof output?.image!=='string'||!output.image.length)throw Error('Unexpected AI result');
  return json({success:true,image:output.image,references:label?2:1,requestId:id});
 }catch(e){const [status,error,code]=classify(e);console.error(JSON.stringify({requestId:id,code,message:String(e?.message||e).slice(0,500)}));return json({success:false,error,code,requestId:id},status)}
}};
