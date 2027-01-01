export const KEY='fabesa-notepad-v1';
// Display-only preference: separate from the versioned note backup schema.
export const RULED_KEY='fabesa-notepad-ruled-editor';
export function readRuledEditor(storage){try{return storage.getItem(RULED_KEY)==='true'}catch{return false}}
export function writeRuledEditor(storage,enabled){if(typeof enabled!=='boolean')throw Error('invalid');try{storage.setItem(RULED_KEY,String(enabled))}catch{throw Error('storage')}return enabled}
// Default format affects only newly created text notes, not imported or existing notes.
export const NOTE_FORMAT_KEY='fabesa-notepad-default-note-format';
export const DEFAULT_NOTE_FORMAT='plain';
export function readDefaultNoteFormat(storage){try{return storage.getItem(NOTE_FORMAT_KEY)==='rich'?'rich':DEFAULT_NOTE_FORMAT}catch{return DEFAULT_NOTE_FORMAT}}
export function writeDefaultNoteFormat(storage,format){if(!['plain','rich'].includes(format))throw Error('invalid');try{storage.setItem(NOTE_FORMAT_KEY,format)}catch{throw Error('storage')}return format}
// Appearance belongs to this device, never to the note/backup schema.
export const APPEARANCE_KEY='fabesa-notepad-appearance';
export const THEMES=Object.freeze(['system','light','dark']);
export const WRITING_SIZES=Object.freeze(['small','medium','large','extra-large']);
export const DEFAULT_APPEARANCE=Object.freeze({theme:'system',fontSize:'medium'});
function validateAppearance(prefs){
 if(!prefs||typeof prefs!=='object'||Array.isArray(prefs)||Object.keys(prefs).length!==2||
    !Object.hasOwn(prefs,'theme')||!Object.hasOwn(prefs,'fontSize')||
    !THEMES.includes(prefs.theme)||!WRITING_SIZES.includes(prefs.fontSize))throw Error('invalid');
 return {theme:prefs.theme,fontSize:prefs.fontSize};
}
export function readAppearance(storage){
 try{const raw=storage.getItem(APPEARANCE_KEY);return raw===null?{...DEFAULT_APPEARANCE}:validateAppearance(JSON.parse(raw))}
 catch{return {...DEFAULT_APPEARANCE}}
}
export function writeAppearance(storage,prefs){
 const valid=validateAppearance(prefs);
 try{storage.setItem(APPEARANCE_KEY,JSON.stringify(valid))}catch{throw Error('storage')}
 return valid;
}
export function resolveTheme(theme,systemDark){
 return theme==='dark'||(theme==='system'&&systemDark===true)?'dark':'light';
}
export const TRASH_RETENTION_MS=90*24*60*60*1000;
export const MAX_BYTES=5*1024*1024,MAX_TEXT=200000,MAX_TITLE=200,MAX_NOTES=3000;
export const MAX_PHOTOS_PER_NOTE=12,MAX_PHOTO_BYTES=2*1024*1024,MAX_PHOTO_TOTAL=40*1024*1024;
export const PHOTO_TYPES=Object.freeze(['image/jpeg','image/png','image/webp']);
export const MAX_CHECKLIST_ITEMS=1000,MAX_ITEM_TEXT=1000;
export const MAX_RICH_BLOCKS=20000,MAX_RICH_RUNS=50000;
export const RICH_MARKS=Object.freeze({bold:1,italic:2,underline:4,strike:8});
export const COLORS=['paper','sun','rose','mint','sky','lavender','sand'];
export const LANGUAGES=['es','en'];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail=(code='invalid')=>{throw Error(code)};
export const bytes=s=>new TextEncoder().encode(s).length;
const shape=(v,keys)=>{if(!v||typeof v!=='object'||Array.isArray(v)||Object.getPrototypeOf(v)!==Object.prototype||Object.keys(v).length!==keys.length||keys.some(k=>!Object.hasOwn(v,k)))fail()};
const str=(v,max)=>{if(typeof v!=='string'||v.length>max)fail()};
const time=v=>{if(!Number.isSafeInteger(v)||v<0||v>8640000000000000)fail()};
export function blank(language='es'){return {language,view:'grid',notes:[],trash:[]}}
const NOTE_KEYS=['id','title','body','color','pinned','archived','createdAt','updatedAt'];
export const isChecklist=note=>note?.type==='checklist';
export const isRich=note=>note?.type==='rich';
export function validateRichBlocks(blocks){
 if(!Array.isArray(blocks)||!blocks.length||blocks.length>MAX_RICH_BLOCKS)fail();
 let count=0,length=blocks.length-1;
 for(const block of blocks){
  shape(block,['kind','runs']);if(!['paragraph','bullet','number'].includes(block.kind)||!Array.isArray(block.runs))fail();
  for(const run of block.runs){
   shape(run,['text','marks']);str(run.text,MAX_TEXT);
   if(!run.text.length||/[\r\n]/.test(run.text)||!Number.isInteger(run.marks)||run.marks<0||run.marks>15)fail();
   count++;length+=run.text.length;
  }
 }
 if(count>MAX_RICH_RUNS||length>MAX_TEXT)fail('tooLarge');
 return blocks;
}
export function richBlocksFromText(text){
 str(text,MAX_TEXT);
 return validateRichBlocks(text.split(/\r\n|\r|\n/).map(line=>({kind:'paragraph',runs:line?[{text:line,marks:0}]:[]})));
}
export function richPlainText(blocks,withLists=true){
 let number=0;
 return blocks.map(block=>{
  const prefix=block.kind==='number'?String(++number)+'. ':block.kind==='bullet'?'• ':'';
  if(block.kind!=='number')number=0;
  return (withLists?prefix:'')+block.runs.map(r=>r.text).join('');
 }).join('\n');
}
export function validateChecklistItems(items){
 if(!Array.isArray(items)||items.length>MAX_CHECKLIST_ITEMS)fail();
 const ids=new Set();let length=0;
 for(const item of items){
  shape(item,['id','text','checked']);
  if(typeof item.id!=='string'||!uuid.test(item.id)||ids.has(item.id.toLowerCase())||typeof item.checked!=='boolean')fail();
  str(item.text,MAX_ITEM_TEXT);if(/[\r\n]/.test(item.text))fail();ids.add(item.id.toLowerCase());length+=item.text.length;
 }
 if(length>MAX_TEXT)fail('tooLarge');return items;
}
export function validatePhotos(photos){
 if(!Array.isArray(photos)||photos.length<1||photos.length>MAX_PHOTOS_PER_NOTE)fail();
 const ids=new Set();
 for(const photo of photos){
  shape(photo,['id','mime','size']);
  if(typeof photo.id!=='string'||!uuid.test(photo.id)||ids.has(photo.id.toLowerCase())||!PHOTO_TYPES.includes(photo.mime)||!Number.isSafeInteger(photo.size)||photo.size<1||photo.size>MAX_PHOTO_BYTES)fail();
  ids.add(photo.id.toLowerCase());
 }
 return photos;
}
export const notePhotos=note=>note?.photos??[];
export const allPhotos=data=>[...data.notes,...data.trash.map(e=>e.note)].flatMap(notePhotos);
export function withoutPhotos(note){const {photos,...rest}=note;return rest}
export function stateWithoutPhotos(data){return {...data,notes:data.notes.map(withoutPhotos),trash:data.trash.map(e=>({...e,note:withoutPhotos(e.note)}))}}
export function validateNote(note,allowChecklist=true,allowRich=true,allowReminder=true,allowPhotos=true){
 const checklist=isChecklist(note),rich=isRich(note);
 if((checklist&&!allowChecklist)||(rich&&!allowRich))fail();
 const keys=checklist?[...NOTE_KEYS,'type','items','completedLast']:rich?[...NOTE_KEYS,'type','blocks']:[...NOTE_KEYS];
 if(Object.hasOwn(note??{},'reminderAt')){if(!allowReminder)fail();time(note.reminderAt);if(note.reminderAt===0)fail();keys.push('reminderAt')}
 if(Object.hasOwn(note??{},'photos')){if(!allowPhotos)fail();validatePhotos(note.photos);keys.push('photos')}
 shape(note,keys);
 if(rich){if(note.body!=='')fail();validateRichBlocks(note.blocks)}
 if(checklist){if(note.body!==''||typeof note.completedLast!=='boolean')fail();validateChecklistItems(note.items)}
 if(typeof note.id!=='string'||!uuid.test(note.id))fail();
 str(note.title,MAX_TITLE);str(note.body,MAX_TEXT);
 if(!COLORS.includes(note.color)||typeof note.pinned!=='boolean'||typeof note.archived!=='boolean')fail();
 time(note.createdAt);time(note.updatedAt);if(note.updatedAt<note.createdAt)fail();
 return note;
}
function validateNotes(data,legacy=false,allowChecklist=true,allowRich=true,allowReminder=true,allowPhotos=true){
 shape(data,legacy?['language','view','notes']:['language','view','notes','trash']);
 if(!LANGUAGES.includes(data.language)||!['grid','list'].includes(data.view)||!Array.isArray(data.notes)||(!legacy&&!Array.isArray(data.trash)))fail();
 const trash=legacy?[]:data.trash;
 if(data.notes.length+trash.length>MAX_NOTES)fail();
 const ids=new Set(),photoIds=new Set();let photoBytes=0;
 function check(note){
  validateNote(note,allowChecklist,allowRich,allowReminder,allowPhotos);if(ids.has(note.id.toLowerCase()))fail();ids.add(note.id.toLowerCase());
  for(const photo of notePhotos(note)){const id=photo.id.toLowerCase();if(photoIds.has(id))fail();photoIds.add(id);photoBytes+=photo.size;if(photoBytes>MAX_PHOTO_TOTAL)fail('tooLarge')}
 }
 for(const note of data.notes)check(note);
 for(const entry of trash){shape(entry,['note','deletedAt']);time(entry.deletedAt);if(entry.deletedAt>8640000000000000-TRASH_RETENTION_MS)fail();check(entry.note)}
 return data;
}
export function validateState(data){return validateNotes(data)}
function migrateLegacy(data){validateNotes(data,true,false,false,false,false);return {...data,trash:[]}}
export function read(storage){
 const saved=storage.getItem(KEY);
 if(saved===null)return blank();
 const data=JSON.parse(saved);
 return data&&Object.hasOwn(data,'trash')?validateState(data):migrateLegacy(data);
}
export function hasNoteId(data,id){
 const lower=id.toLowerCase();
 return data.notes.some(n=>n.id.toLowerCase()===lower)||data.trash.some(e=>e.note.id.toLowerCase()===lower);
}
export function trashExpiresAt(entry){return entry.deletedAt+TRASH_RETENTION_MS}
export function purgeExpired(data,now=Date.now()){
 validateState(data);time(now);
 const trash=data.trash.filter(e=>now<trashExpiresAt(e));
 return trash.length===data.trash.length?data:{...data,trash};
}
export function moveToTrash(data,id,now=Date.now()){
 validateState(data);time(now);
 const note=data.notes.find(n=>n.id===id);if(!note)fail();
 return validateState({...data,notes:data.notes.filter(n=>n.id!==id),trash:[{note,deletedAt:now},...data.trash]});
}
export function restoreTrashedNote(data,id,now=Date.now()){
 validateState(data);time(now);
 const entry=data.trash.find(e=>e.note.id===id);if(!entry)fail();
 if(now>=trashExpiresAt(entry))fail('expired');
 return validateState({...data,notes:[entry.note,...data.notes],trash:data.trash.filter(e=>e.note.id!==id)});
}
export function deleteTrashedNote(data,id,confirmed){
 if(confirmed!==true)return false;
 validateState(data);if(!data.trash.some(e=>e.note.id===id))fail();
 return {...data,trash:data.trash.filter(e=>e.note.id!==id)};
}
export function emptyTrash(data,confirmed){
 if(confirmed!==true)return false;
 validateState(data);return {...data,trash:[]};
}
export function visibleTrash(data,{query='',color='all',sort='updated'}={},now=Date.now()){
 const q=normalize(query.trim());
 return data.trash.filter(e=>now<trashExpiresAt(e)&&(color==='all'||e.note.color===color)&&(!q||normalize(e.note.title+'\n'+noteContent(e.note)).includes(q)))
 .sort((a,b)=>(sort==='title'?normalize(noteSortText(a.note)).localeCompare(normalize(noteSortText(b.note))):sort==='created'?b.note.createdAt-a.note.createdAt:b.deletedAt-a.deletedAt)||a.note.id.localeCompare(b.note.id));
}
export function write(storage,data){
 validateState(data);const raw=JSON.stringify(data);
 if(bytes(raw)>MAX_BYTES)fail('tooLarge');
 try{storage.setItem(KEY,raw)}catch{fail('storage')}
 return data;
}
export function newNote(fields={},makeId=()=>crypto.randomUUID(),now=Date.now()){
 return validateNote({id:makeId(),title:fields.title??'',body:fields.body??'',color:fields.color??'paper',pinned:false,archived:false,createdAt:now,updatedAt:now});
}
export function newTextNote(fields={},format=DEFAULT_NOTE_FORMAT,makeId=()=>crypto.randomUUID(),now=Date.now()){
 if(!['plain','rich'].includes(format))fail();
 const note=newNote(fields,makeId,now);
 return format==='rich'?validateNote({...note,body:'',type:'rich',blocks:richBlocksFromText(note.body)}):note;
}
export function newChecklist(fields={},makeId=()=>crypto.randomUUID(),now=Date.now()){
 return validateNote({...newNote({title:fields.title,color:fields.color},makeId,now),type:'checklist',items:[],completedLast:false});
}
export function orderedChecklistItems(items,completedLast=false){
 return completedLast?[...items.filter(i=>!i.checked),...items.filter(i=>i.checked)]:items;
}
export function newChecklistItem(items,makeId=()=>crypto.randomUUID()){
 if(items.length>=MAX_CHECKLIST_ITEMS)fail('tooLarge');
 return {id:makeUnique(new Set(items.map(i=>i.id.toLowerCase())),makeId),text:'',checked:false};
}
export function reorderChecklistItems(items,id,direction,completedLast=false){
 if(direction!==-1&&direction!==1)fail();
 const visible=orderedChecklistItems(items,completedLast),index=visible.findIndex(i=>i.id===id);
 if(index<0)fail();const next=visible[index+direction];
 if(!next||(completedLast&&next.checked!==visible[index].checked))return items;
 const a=items.findIndex(i=>i.id===id),b=items.findIndex(i=>i.id===next.id),copy=[...items];
 [copy[a],copy[b]]=[copy[b],copy[a]];return copy;
}
export function noteContent(note){
 return isChecklist(note)?orderedChecklistItems(note.items,note.completedLast).map(i=>(i.checked?'[x] ':'[ ] ')+i.text).join('\n'):isRich(note)?richPlainText(note.blocks):note.body;
}
export function noteDisplayTitle(note){
 return note.title.trim()||(isChecklist(note)?note.items.find(i=>i.text.trim())?.text.trim().slice(0,80):(isRich(note)?richPlainText(note.blocks,false):note.body).trim().split(/\r?\n/)[0].slice(0,80))||'';
}
const noteSortText=n=>n.title||(isChecklist(n)?noteDisplayTitle(n):noteContent(n));
export function changeNote(data,id,changes,now=Date.now()){
 const note=data.notes.find(x=>x.id===id);if(!note)fail();
 const allowed=isChecklist(note)?['title','color','pinned','archived','items','completedLast']:isRich(note)?['title','blocks','color','pinned','archived']:['title','body','color','pinned','archived'];
 allowed.push('reminderAt','photos');
 if(Object.keys(changes).some(k=>!allowed.includes(k)))fail();
 const updated={...note,...changes,updatedAt:Math.max(now,note.updatedAt)};
 if(Object.hasOwn(changes,'reminderAt')&&changes.reminderAt===null)delete updated.reminderAt;
 if(changes.photos===null||Array.isArray(changes.photos)&&!changes.photos.length)delete updated.photos;
 return validateState({...data,notes:data.notes.map(n=>n.id===id?validateNote(updated):n)});
}
export function convertNoteFormat(data,id,rich,now=Date.now()){
 validateState(data);time(now);if(typeof rich!=='boolean')fail();
 const n=data.notes.find(note=>note.id===id);if(!n||isChecklist(n))fail();
 if(isRich(n)===rich)return data;
 let converted;
 if(rich)converted={...n,body:'',type:'rich',blocks:richBlocksFromText(n.body),updatedAt:Math.max(now,n.updatedAt)};
 else{const {type,blocks,...rest}=n;converted={...rest,body:richPlainText(blocks),updatedAt:Math.max(now,n.updatedAt)}}
 return validateState({...data,notes:data.notes.map(note=>note.id===id?converted:note)});
}
export const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function visibleNotes(data,{query='',color='all',archive=false,sort='updated'}={}){
 const q=normalize(query.trim());
 return data.notes.filter(n=>n.archived===archive&&(color==='all'||n.color===color)&&(!q||normalize(n.title+'\n'+noteContent(n)).includes(q)))
 .sort((a,b)=>Number(b.pinned)-Number(a.pinned)||(sort==='title'?normalize(noteSortText(a)).localeCompare(normalize(noteSortText(b))):sort==='created'?b.createdAt-a.createdAt:b.updatedAt-a.updatedAt)||a.id.localeCompare(b.id));
}
const FULL='fabesa-notepad',SINGLE='fabesa-notepad-note';
export function fullExport(data){validateState(data);if(allPhotos(data).length)fail('photosRequired');return encode({app:FULL,version:[...data.notes,...data.trash.map(e=>e.note)].some(n=>Object.hasOwn(n,'reminderAt'))?5:4,data})}
export function noteExport(note){if(notePhotos(note).length)fail('photosRequired');return encode({app:SINGLE,version:Object.hasOwn(note,'reminderAt')?4:isRich(note)?3:isChecklist(note)?2:1,note:validateNote(note)})}
function encode(value){const raw=JSON.stringify(value,null,2);if(bytes(raw)>MAX_BYTES)fail('tooLarge');return raw}
export function parseExport(raw){
 if(typeof raw!=='string'||bytes(raw)>MAX_BYTES)fail('tooLarge');
 let v;try{v=JSON.parse(raw)}catch{fail()}
 if(v?.app===FULL){shape(v,['app','version','data']);if(v.version===1)validateNotes(v.data,true,false,false,false,false);else if(v.version===2)validateNotes(v.data,false,false,false,false,false);else if(v.version===3)validateNotes(v.data,false,true,false,false,false);else if(v.version===4)validateNotes(v.data,false,true,true,false,false);else if(v.version===5)validateNotes(v.data,false,true,true,true,false);else fail()}
 else if(v?.app===SINGLE){shape(v,['app','version','note']);if(v.version===1)validateNote(v.note,false,false,false,false);else if(v.version===2&&isChecklist(v.note))validateNote(v.note,true,false,false,false);else if(v.version===3&&isRich(v.note))validateNote(v.note,true,true,false,false);else if(v.version===4&&Object.hasOwn(v.note??{},'reminderAt'))validateNote(v.note,true,true,true,false);else fail()}
 else fail();
 return v;
}
export function restore(storage,backup,confirmed,now=Date.now()){
 if(confirmed!==true)return false;
 const parsed=parseExport(encode(backup));if(parsed.app!==FULL)fail();
 return write(storage,purgeExpired(parsed.version===1?migrateLegacy(parsed.data):parsed.data,now));
}
function makeUnique(used,makeId){
 for(let n=0;n<20;n++){const id=makeId();if(!uuid.test(id))fail();if(!used.has(id.toLowerCase())){used.add(id.toLowerCase());return id}}
 fail('invalid');
}
export function appendNotes(storage,data,notes,confirmed,makeId=()=>crypto.randomUUID()){
 if(confirmed!==true)return false;
 validateState(data);if(!Array.isArray(notes)||notes.length<1||data.notes.length+data.trash.length+notes.length>MAX_NOTES)fail();
 const used=new Set([...data.notes,...data.trash.map(e=>e.note),...notes].map(n=>validateNote(n).id.toLowerCase()));
 const copies=notes.map(n=>{const {reminderAt,...copy}=n;return {...copy,id:makeUnique(used,makeId)}}); // Copies never silently duplicate alarms.
 return write(storage,{...data,notes:[...copies,...data.notes]});
}
export function importNote(storage,data,backup,confirmed,makeId=()=>crypto.randomUUID()){
 if(confirmed!==true)return false;
 const parsed=parseExport(encode(backup));if(parsed.app!==SINGLE)fail();
 return appendNotes(storage,data,[parsed.note],true,makeId);
}
// Plain text is intentionally not interpreted as HTML or Markdown. Accept UTF-8
// text from ColorNote's Share/Send menu or ordinary text files, even extensionless.
export function textToNote(text,filename='',makeId=()=>crypto.randomUUID(),now=Date.now()){
 if(typeof text!=='string'||bytes(text)>MAX_BYTES||text.includes('\0')||text.includes('\uFFFD'))fail('invalidText');
 text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 if(!text.trim()||text.length>MAX_TEXT)fail('invalidText');
 const title=filename.replace(/\.[tT][xX][tT]$/,'').trim().slice(0,MAX_TITLE);
 return newNote({title,body:text},makeId,now);
}
export function textShare(note){validateNote(note);return [note.title,noteContent(note)].filter(Boolean).join('\n\n')}

// Android share deliveries use a stable UUID. A repeated delivery after saving
// but before native acknowledgement must never create a second copy.
export function sharedTextToNote(share,title=share?.title,body=share?.text,now=Date.now()){
 if(!share||typeof share.id!=='string'||!uuid.test(share.id)||share.error!==''||typeof share.title!=='string'||typeof share.text!=='string')fail('invalidText');
 str(title,MAX_TITLE);
 const parsed=textToNote(body,'',()=>share.id,now);
 return validateNote({...parsed,title:title.trim()});
}
export function addSharedNote(data,note,confirmed){
 if(confirmed!==true)return false;
 validateState(data);validateNote(note);
 if(hasNoteId(data,note.id))return data;
 return validateState({...data,notes:[note,...data.notes]});
}
