import assert from 'node:assert/strict';
import {blank,read,write,KEY,MAX_BYTES,MAX_TEXT,newNote,changeNote,visibleNotes,fullExport,noteExport,parseExport,restore,importNote,textToNote,appendNotes,textShare,RULED_KEY,readRuledEditor,writeRuledEditor,MAX_NOTES,TRASH_RETENTION_MS,hasNoteId,trashExpiresAt,purgeExpired,moveToTrash,restoreTrashedNote,deleteTrashedNote,emptyTrash,visibleTrash} from './model.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
let next=1;const make=()=>id(next++);
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
const storage=memory(),empty=blank('en');assert.deepEqual(read(storage),blank());write(storage,empty);
let a=newNote({title:'Café',body:'Idea\nHola <script>literal</script>',color:'sun'},make,100),b=newNote({title:'Other',body:'B'},make,200);
let data=write(storage,{...empty,view:'list',notes:[a,b]});
assert.equal(visibleNotes(data,{query:'cafe'}).length,1);assert.equal(visibleNotes(data,{query:'hola'}).length,1);
assert.equal(visibleNotes(data,{color:'sun'})[0].id,a.id);assert.equal(visibleNotes(data)[0].id,b.id);
data=write(storage,changeNote(data,a.id,{pinned:true},300));assert.equal(visibleNotes(data)[0].id,a.id);
data=write(storage,changeNote(data,a.id,{archived:true},301));assert.equal(visibleNotes(data).length,1);assert.equal(visibleNotes(data,{archive:true})[0].id,a.id);
data=write(storage,changeNote(data,a.id,{archived:false},302));assert.equal(visibleNotes(data)[0].id,a.id);assert.equal(data.notes[0].createdAt,100);
const full=fullExport(data);assert.deepEqual(parseExport(full).data,data);
const single=noteExport(data.notes[0]);assert.equal(parseExport(single).note.title,'Café');
assert.ok(!single.includes('Other'));assert.throws(()=>restore(storage,parseExport(single),true));
assert.throws(()=>importNote(storage,data,parseExport(full),true));
const previous=read(storage);assert.equal(restore(storage,parseExport(full),false),false);assert.equal(importNote(storage,data,parseExport(single),false),false);
assert.deepEqual(read(storage),previous);
const copied=importNote(storage,data,parseExport(single),true,make);
assert.equal(copied.notes.length,3);assert.notEqual(copied.notes[0].id,data.notes[0].id);
assert.equal(copied.notes[0].body,data.notes[0].body);assert.equal(copied.notes[0].color,'sun');assert.equal(copied.notes[0].pinned,true);assert.deepEqual(copied.notes.slice(1),data.notes);assert.equal(copied.language,'en');assert.equal(copied.view,'list');
assert.deepEqual(data,previous);
const text1=textToNote('\uFEFFHola\r\nMundo','ColorNote Export.txt',make,400),text2=textToNote('No extension','ColorNote note',make,400);
assert.equal(text1.title,'ColorNote Export');assert.equal(text1.body,'Hola\nMundo');assert.equal(text2.title,'ColorNote note');
const both=appendNotes(storage,copied,[text1,text2],true,make);assert.equal(both.notes.length,5);assert.deepEqual(both.notes.slice(2),copied.notes);assert.equal(textShare(text1),'ColorNote Export\n\nHola\nMundo');assert.equal(appendNotes(storage,both,[text1],false),false);
assert.throws(()=>textToNote('   ','',make));assert.throws(()=>textToNote('a\0b','',make));assert.throws(()=>textToNote('a'.repeat(MAX_TEXT+1),'',make));
assert.throws(()=>parseExport(' '.repeat(MAX_BYTES+1)));assert.throws(()=>parseExport('bad'));assert.throws(()=>appendNotes(storage,both,[text1],true,()=>text1.id));
for(const mutate of [x=>x.version=3,x=>x.app='colornote',x=>x.data.notes[0].color='evil',x=>x.data.notes.push(x.data.notes[0]),x=>x.data.language='invalid',x=>x.data.notes[0].injected=true,x=>x.data.notes[0].updatedAt=-1]){const v=parseExport(full);mutate(v);assert.throws(()=>parseExport(JSON.stringify(v)))}
const blocked={...storage,setItem(){throw Error('quota')}};const original=read(storage);
assert.throws(()=>appendNotes(blocked,both,[text1],true,make),/storage/);assert.deepEqual(read(storage),original);
assert.throws(()=>restore(blocked,parseExport(full),true),/storage/);assert.deepEqual(read(storage),original);
restore(storage,parseExport(full),true);assert.deepEqual(read(storage),data);
console.log('PASS: local notes, search, color, pin, archive, backups, isolated JSON and text imports, limits, invalid files, cancellation, and storage failure.');

// Native shared notes are approved as new copies and replayed IDs cannot duplicate.
const {sharedTextToNote,addSharedNote}=await import('./model.mjs');
const incoming={id:id(999),title:'Una nota',text:'Hola\r\n<script>texto literal</script>',error:''};
const received=sharedTextToNote(incoming,'Título editado',incoming.text,500);
assert.equal(received.id,incoming.id);assert.equal(received.title,'Título editado');assert.equal(received.body,'Hola\n<script>texto literal</script>');
assert.equal(addSharedNote(data,received,false),false);
const receivedState=addSharedNote(data,received,true);
assert.deepEqual(receivedState.notes.slice(1),data.notes);assert.equal(receivedState.notes[0],received);assert.equal(receivedState.language,data.language);assert.equal(receivedState.view,data.view);
assert.equal(addSharedNote(receivedState,received,true),receivedState);
const another=sharedTextToNote({...incoming,id:id(1000)},'',incoming.text,501);
assert.equal(addSharedNote(receivedState,another,true).notes.length,receivedState.notes.length+1);
assert.throws(()=>sharedTextToNote({...incoming,error:'invalid'}));
assert.throws(()=>sharedTextToNote({...incoming,id:'bad'}));
assert.throws(()=>sharedTextToNote(incoming,'a'.repeat(201)));
assert.throws(()=>sharedTextToNote(incoming,'','a'.repeat(MAX_TEXT+1)));
assert.throws(()=>sharedTextToNote(incoming,'','\0'));
assert.throws(()=>sharedTextToNote(incoming,'','  '));
assert.throws(()=>write(blocked,receivedState),/storage/);
assert.deepEqual(read(storage),data);
write(storage,receivedState);assert.deepEqual(read(storage),receivedState);
console.log('PASS: Android share preview, approval, replay protection, distinct copies, validation and storage failure.');

// Startup must not depend on the optional Android bridge.
const {createSharedReceiver,canUseServiceWorker}=await import('./sharing.mjs');
let cap,subscriptions=0,ready=0,available=0;
const receiver=createSharedReceiver({getCap:()=>cap,onAvailable:()=>available++,onReady:()=>ready++});
assert.equal(receiver.connect(),null);
cap={isNativePlatform:()=>true};assert.equal(receiver.connect(),null);
cap={isNativePlatform:()=>{throw Error('bridge not ready')}};assert.equal(receiver.connect(),null);
let failListen=true;
const plugin={peek:async()=>({pending:false}),acknowledge:async()=>{},addListener(event,cb){subscriptions++;assert.equal(event,'available');if(failListen)throw Error('not ready');cb();return Promise.resolve({remove(){}})}};
cap={isNativePlatform:()=>true,isPluginAvailable:()=>true,Plugins:{SharedNote:plugin}};
assert.equal(receiver.connect(),plugin);assert.equal(subscriptions,1);assert.equal(ready,0);
failListen=false;
assert.equal(receiver.connect(),plugin);assert.equal(receiver.connect(),plugin);
await new Promise(resolve=>setTimeout(resolve,0));
assert.equal(ready,1);assert.equal(available,1);assert.equal(subscriptions,2);
assert.equal(receiver.connect(),plugin);assert.equal(subscriptions,2);
const rejected={...plugin,addListener(){return Promise.reject(Error('bridge offline'))}};
cap.Plugins.SharedNote=rejected;assert.equal(receiver.connect(),rejected);
await new Promise(resolve=>setTimeout(resolve,0));
assert.equal(receiver.connect(),rejected);await new Promise(resolve=>setTimeout(resolve,0));assert.equal(ready,1);
assert.equal(canUseServiceWorker(null),true);
assert.equal(canUseServiceWorker({isNativePlatform:()=>false}),true);
assert.equal(canUseServiceWorker({isNativePlatform:()=>true}),false);
assert.equal(canUseServiceWorker({}),false);
assert.equal(canUseServiceWorker({isNativePlatform:()=>{throw Error('bridge not ready')}}),false);
console.log('PASS: absent, incomplete, throwing and rejecting native bridge; late listener retry and deduplication; service worker isolation.');

// Ruled editor preference is local-only and never changes the versioned note schema.
const displayStorage=memory();write(displayStorage,data);
const originalRaw=displayStorage.getItem(KEY);
assert.equal(readRuledEditor(displayStorage),false);
assert.equal(writeRuledEditor(displayStorage,true),true);
assert.equal(readRuledEditor(displayStorage),true);
assert.equal(displayStorage.getItem(KEY),originalRaw);
assert.equal(fullExport(read(displayStorage)),full);
restore(displayStorage,parseExport(full),true);
assert.equal(readRuledEditor(displayStorage),true);
assert.equal(writeRuledEditor(displayStorage,false),false);
assert.equal(readRuledEditor(displayStorage),false);
displayStorage.setItem(RULED_KEY,'invalid');assert.equal(readRuledEditor(displayStorage),false);
assert.throws(()=>writeRuledEditor(displayStorage,'true'),/invalid/);
assert.throws(()=>writeRuledEditor(blocked,true),/storage/);
assert.equal(readRuledEditor({getItem(){throw Error('blocked')}}),false);
console.log('PASS: ruled editor preference, persistence, v1 backup compatibility and storage failure.');

// v1 saved data and full backups migrate without changing any note metadata.
const legacy={language:data.language,view:data.view,notes:data.notes};
const legacyBackup={app:'fabesa-notepad',version:1,data:legacy};
const legacyStorage=memory();legacyStorage.setItem(KEY,JSON.stringify(legacy));
assert.deepEqual(read(legacyStorage),{...legacy,trash:[]});
assert.equal(legacyStorage.getItem(KEY),JSON.stringify(legacy));
assert.deepEqual(restore(legacyStorage,parseExport(JSON.stringify(legacyBackup)),true),data);
assert.throws(()=>parseExport(JSON.stringify({...legacyBackup,data:{...legacy,trash:[]}})));
assert.throws(()=>parseExport(JSON.stringify({...legacyBackup,version:2})));

// Trash preserves the complete note and exact deletion date, including archived/pinned state.
const at=Date.UTC(2026,0,1),expiry=at+90*24*60*60*1000;
assert.equal(TRASH_RETENTION_MS,expiry-at);
const archived=changeNote(data,b.id,{archived:true,pinned:true},400);
const expected=archived.notes.find(n=>n.id===b.id);
const trashed=moveToTrash(archived,b.id,at);
assert.equal(trashed.notes.length,1);assert.deepEqual(trashed.trash,[{note:expected,deletedAt:at}]);
assert.deepEqual(archived.notes.find(n=>n.id===b.id),expected);assert.equal(archived.trash.length,0);
assert.equal(trashExpiresAt(trashed.trash[0]),expiry);
assert.equal(visibleNotes(trashed,{archive:true}).length,0);assert.equal(visibleNotes(trashed,{query:'other'}).length,0);
assert.equal(visibleTrash(trashed,{query:'Other'},at).length,1);assert.equal(visibleTrash(trashed,{color:'sun'},at).length,0);
assert.equal(visibleTrash(trashed,{},expiry-1).length,1);assert.equal(visibleTrash(trashed,{},expiry).length,0);
assert.equal(hasNoteId(trashed,b.id.toUpperCase()),true);assert.equal(addSharedNote(trashed,expected,true),trashed);
assert.throws(()=>moveToTrash(trashed,b.id,at));assert.throws(()=>changeNote(trashed,b.id,{title:'changed'}));
assert.deepEqual(restoreTrashedNote(trashed,b.id,expiry-1).notes.find(n=>n.id===b.id),expected);
assert.equal(restoreTrashedNote(trashed,b.id,expiry-1).trash.length,0);
assert.throws(()=>restoreTrashedNote(trashed,b.id,expiry),/expired/);
assert.equal(purgeExpired(trashed,expiry-1),trashed);assert.equal(purgeExpired(trashed,at-1),trashed);
const expired=purgeExpired(trashed,expiry);assert.equal(expired.trash.length,0);assert.deepEqual(expired.notes,trashed.notes);
assert.equal(purgeExpired(expired,expiry+1),expired);
const bothTrash=moveToTrash(trashed,a.id,at+1000);assert.equal(purgeExpired(bothTrash,expiry).trash.length,1);assert.equal(purgeExpired(bothTrash,expiry).trash[0].note.id,a.id);
assert.equal(deleteTrashedNote(bothTrash,b.id,false),false);assert.equal(emptyTrash(bothTrash,false),false);
assert.equal(deleteTrashedNote(bothTrash,b.id,true).trash.length,1);assert.equal(emptyTrash(bothTrash,true).trash.length,0);assert.equal(bothTrash.trash.length,2);
assert.throws(()=>deleteTrashedNote(trashed,a.id,true));

// v2 backup stores trash with original deadlines; expired entries never reappear on restore.
const trashBackup=parseExport(fullExport(bothTrash));assert.equal(trashBackup.version,2);assert.deepEqual(trashBackup.data,bothTrash);
const persistedTrash=memory();write(persistedTrash,bothTrash);assert.deepEqual(read(persistedTrash),bothTrash);
assert.equal(restore(persistedTrash,trashBackup,false,expiry),false);assert.deepEqual(read(persistedTrash),bothTrash);
assert.deepEqual(restore(persistedTrash,trashBackup,true,expiry-1),bothTrash);
assert.deepEqual(restore(persistedTrash,trashBackup,true,expiry),purgeExpired(bothTrash,expiry));
assert.equal(restore(persistedTrash,trashBackup,true,expiry+1000).trash.length,0);
const wontWrite={...persistedTrash,setItem(){throw Error('quota')}};
write(persistedTrash,bothTrash);assert.throws(()=>write(wontWrite,purgeExpired(bothTrash,expiry)),/storage/);assert.deepEqual(read(persistedTrash),bothTrash);
assert.throws(()=>restore(wontWrite,trashBackup,true,expiry),/storage/);assert.deepEqual(read(persistedTrash),bothTrash);
for(const mutate of [x=>x.data.trash[0].deletedAt=-1,x=>x.data.trash[0].deletedAt=8640000000000000,x=>x.data.trash[0].unexpected=true,x=>x.data.trash[0].note.title=42,x=>x.data.trash.push(x.data.trash[0]),x=>x.data.notes.push(x.data.trash[0].note),x=>delete x.data.trash]){
 const v=JSON.parse(fullExport(bothTrash));mutate(v);assert.throws(()=>parseExport(JSON.stringify(v)));
}
const uniqueCopy=appendNotes(persistedTrash,trashed,[expected],true,(()=>{let tries=0;return ()=>tries++===0?b.id:id(999999)})());assert.equal(uniqueCopy.notes[0].id,id(999999));assert.deepEqual(uniqueCopy.trash,trashed.trash);
const capData={...blank(),notes:Array.from({length:MAX_NOTES-1},(_,i)=>newNote({},()=>id(i+20000),100)),trash:[{note:expected,deletedAt:at}]};
assert.throws(()=>appendNotes(persistedTrash,capData,[a],true,make));assert.throws(()=>addSharedNote(capData,a,true));
console.log('PASS: v1 migration, trash metadata, 90-day boundary, mixed expiry, confirmed deletion, v2 restore, ID isolation, storage failure and combined limits.');
