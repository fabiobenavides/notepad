export const KEY='fabesa-notepad-v1';
// Display-only preference: separate from the versioned note backup schema.
export const RULED_KEY='fabesa-notepad-ruled-editor';
export function readRuledEditor(storage){try{return storage.getItem(RULED_KEY)==='true'}catch{return false}}
export function writeRuledEditor(storage,enabled){if(typeof enabled!=='boolean')throw Error('invalid');try{storage.setItem(RULED_KEY,String(enabled))}catch{throw Error('storage')}return enabled}
export const MAX_BYTES=5*1024*1024,MAX_TEXT=200000,MAX_TITLE=200,MAX_NOTES=3000;
export const COLORS=['paper','sun','rose','mint','sky','lavender','sand'];
export const LANGUAGES=['es','en'];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail=(code='invalid')=>{throw Error(code)};
export const bytes=s=>new TextEncoder().encode(s).length;
const shape=(v,keys)=>{if(!v||typeof v!=='object'||Array.isArray(v)||Object.getPrototypeOf(v)!==Object.prototype||Object.keys(v).length!==keys.length||keys.some(k=>!Object.hasOwn(v,k)))fail()};
const str=(v,max)=>{if(typeof v!=='string'||v.length>max)fail()};
const time=v=>{if(!Number.isSafeInteger(v)||v<0||v>8640000000000000)fail()};
export function blank(language='es'){return {language,view:'grid',notes:[]}}
export function validateNote(note){
 shape(note,['id','title','body','color','pinned','archived','createdAt','updatedAt']);
 if(typeof note.id!=='string'||!uuid.test(note.id))fail();
 str(note.title,MAX_TITLE);str(note.body,MAX_TEXT);
 if(!COLORS.includes(note.color)||typeof note.pinned!=='boolean'||typeof note.archived!=='boolean')fail();
 time(note.createdAt);time(note.updatedAt);if(note.updatedAt<note.createdAt)fail();
 return note;
}
export function validateState(data){
 shape(data,['language','view','notes']);
 if(!LANGUAGES.includes(data.language)||!['grid','list'].includes(data.view)||!Array.isArray(data.notes)||data.notes.length>MAX_NOTES)fail();
 const ids=new Set();for(const note of data.notes){validateNote(note);if(ids.has(note.id.toLowerCase()))fail();ids.add(note.id.toLowerCase())}
 return data;
}
export function read(storage){
 const saved=storage.getItem(KEY);
 return saved===null?blank():validateState(JSON.parse(saved));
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
export function changeNote(data,id,changes,now=Date.now()){
 if(!data.notes.some(x=>x.id===id))fail();
 if(Object.keys(changes).some(k=>!['title','body','color','pinned','archived'].includes(k)))fail();
 return {...data,notes:data.notes.map(n=>n.id===id?validateNote({...n,...changes,updatedAt:Math.max(now,n.updatedAt)}):n)};
}
export const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function visibleNotes(data,{query='',color='all',archive=false,sort='updated'}={}){
 const q=normalize(query.trim());
 return data.notes.filter(n=>n.archived===archive&&(color==='all'||n.color===color)&&(!q||normalize(n.title+'\n'+n.body).includes(q)))
 .sort((a,b)=>Number(b.pinned)-Number(a.pinned)||(sort==='title'?normalize(a.title||a.body).localeCompare(normalize(b.title||b.body)):sort==='created'?b.createdAt-a.createdAt:b.updatedAt-a.updatedAt)||a.id.localeCompare(b.id));
}
const FULL='fabesa-notepad',SINGLE='fabesa-notepad-note';
export function fullExport(data){return encode({app:FULL,version:1,data:validateState(data)})}
export function noteExport(note){return encode({app:SINGLE,version:1,note:validateNote(note)})}
function encode(value){const raw=JSON.stringify(value,null,2);if(bytes(raw)>MAX_BYTES)fail('tooLarge');return raw}
export function parseExport(raw){
 if(typeof raw!=='string'||bytes(raw)>MAX_BYTES)fail('tooLarge');
 let v;try{v=JSON.parse(raw)}catch{fail()}
 if(v?.app===FULL){shape(v,['app','version','data']);if(v.version!==1)fail();validateState(v.data)}
 else if(v?.app===SINGLE){shape(v,['app','version','note']);if(v.version!==1)fail();validateNote(v.note)}
 else fail();
 return v;
}
export function restore(storage,backup,confirmed){
 if(confirmed!==true)return false;
 const parsed=parseExport(encode(backup));if(parsed.app!==FULL)fail();
 return write(storage,parsed.data);
}
function makeUnique(used,makeId){
 for(let n=0;n<20;n++){const id=makeId();if(!uuid.test(id))fail();if(!used.has(id.toLowerCase())){used.add(id.toLowerCase());return id}}
 fail('invalid');
}
export function appendNotes(storage,data,notes,confirmed,makeId=()=>crypto.randomUUID()){
 if(confirmed!==true)return false;
 validateState(data);if(!Array.isArray(notes)||notes.length<1||data.notes.length+notes.length>MAX_NOTES)fail();
 const used=new Set([...data.notes,...notes].map(n=>validateNote(n).id.toLowerCase()));
 const copies=notes.map(n=>({...n,id:makeUnique(used,makeId)}));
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
export function textShare(note){validateNote(note);return [note.title,note.body].filter(Boolean).join('\n\n')}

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
 if(data.notes.some(n=>n.id.toLowerCase()===note.id.toLowerCase()))return data;
 return validateState({...data,notes:[note,...data.notes]});
}
