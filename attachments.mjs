import {MAX_BYTES,MAX_PHOTOS_PER_NOTE,MAX_PHOTO_BYTES,MAX_PHOTO_TOTAL,PHOTO_TYPES,bytes,validateNote,validateState,notePhotos,allPhotos,withoutPhotos,stateWithoutPhotos,fullExport,noteExport,parseExport} from './model.mjs';

export const MAX_TRANSFER_BYTES=5*1024*1024+Math.ceil(MAX_PHOTO_TOTAL/3)*4+1024*1024;
export const MAX_INPUT_BYTES=25*1024*1024;
const DB='fabesa-notepad-photos',STORE='images';
const invalid=()=>{throw Error('invalidPhotos')};
const ownKeys=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const toBase64=buffer=>{
 const data=new Uint8Array(buffer);let string='';
 for(let i=0;i<data.length;i+=8192)string+=String.fromCharCode(...data.subarray(i,i+8192));
 return btoa(string);
};
function fromBase64(value,size){
 if(typeof value!=='string'||value.length!==4*Math.ceil(size/3)||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))invalid();
 let binary;try{binary=atob(value)}catch{invalid()}
 if(binary.length!==size||btoa(binary)!==value)invalid();
 return Uint8Array.from(binary,c=>c.charCodeAt(0));
}
export async function matchesImage(blob,mime){
 if(!(blob instanceof Blob)||blob.type!==mime||!PHOTO_TYPES.includes(mime)||blob.size<12)return false;
 const h=new Uint8Array(await blob.slice(0,12).arrayBuffer());
 return mime==='image/jpeg'?h[0]===255&&h[1]===216&&h[2]===255:
  mime==='image/png'?[137,80,78,71,13,10,26,10].every((n,i)=>h[i]===n):
  String.fromCharCode(...h.slice(0,4))==='RIFF'&&String.fromCharCode(...h.slice(8,12))==='WEBP';
}
export async function verifyImage(blob,photo){
 if(!(blob instanceof Blob)||blob.size!==photo.size||!await matchesImage(blob,photo.mime))invalid();
 const bitmap=await createImageBitmap(blob);
 try{if(!bitmap.width||!bitmap.height||bitmap.width>2400||bitmap.height>2400)invalid()}finally{bitmap.close()}
 return blob;
}
// Normalize locally to a bounded raster, preserving transparency and stripping
// camera metadata (e.g. location). Never render SVG/HTML or load remote URLs.
export async function preparePhoto(file,makeId=()=>crypto.randomUUID()){
 if(!(file instanceof Blob)||file.size<1||file.size>MAX_INPUT_BYTES)throw Error('tooLarge');
 let mime=null;
 for(const type of PHOTO_TYPES)if(await matchesImage(new Blob([file],{type}),type)){mime=type;break}
 if(!mime)invalid();
 const bitmap=await createImageBitmap(new Blob([file],{type:mime}));
 try{
  if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>80_000_000)throw Error('tooLarge');
  const scale=Math.min(1,2400/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');if(!ctx)invalid();ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  let blob;
  for(const quality of [.85,.7,.5,.35]){
   blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
   if(blob&&blob.size<=MAX_PHOTO_BYTES)break;
  }
  canvas.width=1;canvas.height=1;
  if(!blob||blob.size>MAX_PHOTO_BYTES||!await matchesImage(blob,blob.type))throw Error('tooLarge');
  return {photo:{id:makeId(),mime:blob.type,size:blob.size},blob};
 }finally{bitmap.close()}
}
let dbPromise;
function database(){
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB,1);
  request.onupgradeneeded=()=>request.result.createObjectStore(STORE);
  request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();dbPromise=null};resolve(db)};
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('photoStorage'));
 }).catch(err=>{dbPromise=null;throw err});
 return dbPromise;
}
async function transaction(mode,operate){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,mode);
  let result;
  tx.oncomplete=()=>resolve(result?.result);
  tx.onabort=()=>reject(tx.error??Error('photoStorage'));
  tx.onerror=()=>reject(tx.error??Error('photoStorage'));
  try{result=operate(tx.objectStore(STORE))}catch(err){tx.abort();reject(err)}
 });
}
export const photoStore={
 get:id=>transaction('readonly',store=>store.get(id)),
 async add(records){if(records.length)await transaction('readwrite',store=>{for(const {photo,blob} of records)store.add(blob,photo.id)})},
 async remove(ids){if(ids.length)await transaction('readwrite',store=>{for(const id of ids)store.delete(id)})}
};
export const removedPhotos=(before,after)=>{
 const retained=new Set(allPhotos(after).map(p=>p.id));
 return allPhotos(before).filter(p=>!retained.has(p.id)).map(p=>p.id);
};
// The existing notes database is kept intact. Bytes are added atomically before
// metadata is committed, with fresh immutable IDs. If metadata save fails the
// new bytes are rolled back. Never delete existing referenced photos first.
export async function commitPhotos(records,commit,store=photoStore){
 await store.add(records);
 try{
  const ok=commit();
  if(ok!==true)throw Error('storage');
  return true;
 }catch(err){
  try{await store.remove(records.map(r=>r.photo.id))}catch{}
  throw err;
 }
}
export async function exportWithPhotos(value,{single=false,include=true,store=photoStore}={}){
 if(single)validateNote(value);else validateState(value);
 const refs=single?notePhotos(value):allPhotos(value);
 if(!refs.length)return single?noteExport(value):fullExport(value);
 const clean=include?value:single?withoutPhotos(value):stateWithoutPhotos(value);
 const images=[];
 if(include)for(const photo of refs){
  const blob=await store.get(photo.id);
  if(!(blob instanceof Blob)||blob.size!==photo.size||!await matchesImage(blob,photo.mime))invalid();
  images.push({id:photo.id,base64:toBase64(await blob.arrayBuffer())});
 }
 const result={app:single?'fabesa-notepad-note':'fabesa-notepad',version:single?5:6,[single?'note':'data']:clean,imagesIncluded:include,images};
 const raw=JSON.stringify(result);
 if(bytes(raw)>MAX_TRANSFER_BYTES)throw Error('tooLarge');
 return raw;
}
export function parsePhotoTransfer(raw){
 if(typeof raw!=='string'||bytes(raw)>MAX_TRANSFER_BYTES)throw Error('tooLarge');
 const v=JSON.parse(raw),single=v?.app==='fabesa-notepad-note',full=v?.app==='fabesa-notepad';
 if(!(single&&v.version===5)&&!(full&&v.version===6))return {backup:parseExport(raw),records:[],omitted:false};
 const key=single?'note':'data';
 if(!ownKeys(v,['app','version',key,'imagesIncluded','images'])||typeof v.imagesIncluded!=='boolean'||!Array.isArray(v.images))invalid();
 if(single)validateNote(v.note);else validateState(v.data);
 const refs=single?notePhotos(v.note):allPhotos(v.data),byId=new Map(refs.map(p=>[p.id,p]));
 if(refs.length!==v.images.length||(!v.imagesIncluded&&refs.length)||v.imagesIncluded&&!refs.length)invalid();
 const records=[];
 for(const row of v.images){
  if(!ownKeys(row,['id','base64'])||!byId.has(row.id))invalid();
  const photo=byId.get(row.id);byId.delete(row.id);
  records.push({photo,blob:new Blob([fromBase64(row.base64,photo.size)],{type:photo.mime})});
 }
 if(byId.size)invalid();
 // Enforce the original text/metadata limit independently of the images.
 const stripped=single?withoutPhotos(v.note):stateWithoutPhotos(v.data);
 if(single)noteExport(stripped);else fullExport(stripped);
 return {backup:{app:v.app,version:v.version,[key]:v[key]},records,omitted:!v.imagesIncluded};
}
// Remap every imported photo, even on full restore: existing live bytes remain
// available until the replacement metadata has been successfully saved.
export async function remapPhotos(transfer,makeId=()=>crypto.randomUUID(),verify=verifyImage){
 const records=[],mapping=new Map(),fresh=new Set();
 for(const row of transfer.records){
  await verify(row.blob,row.photo);
  const id=makeId();
  if(fresh.has(id)||id===row.photo.id)invalid();fresh.add(id);
  const photo={...row.photo,id};
  mapping.set(row.photo.id,photo);records.push({photo,blob:row.blob});
 }
 function mapNote(note){return notePhotos(note).length?{...note,photos:notePhotos(note).map(p=>{const mapped=mapping.get(p.id);if(!mapped)invalid();return mapped})}:note}
 const b=transfer.backup;
 const backup=b.app==='fabesa-notepad-note'?{...b,note:validateNote(mapNote(b.note))}:b.version===1?b:{...b,data:validateState({...b.data,notes:b.data.notes.map(mapNote),trash:b.data.trash.map(e=>({...e,note:mapNote(e.note)}))})};
 return {backup,records,omitted:transfer.omitted};
}
