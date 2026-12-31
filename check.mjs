import assert from 'node:assert/strict';
import {blank,read,write,KEY,MAX_BYTES,MAX_TEXT,newNote,changeNote,visibleNotes,fullExport,noteExport,parseExport,restore,importNote,textToNote,appendNotes,textShare,RULED_KEY,readRuledEditor,writeRuledEditor,MAX_NOTES,TRASH_RETENTION_MS,hasNoteId,trashExpiresAt,purgeExpired,moveToTrash,restoreTrashedNote,deleteTrashedNote,emptyTrash,visibleTrash,MAX_ITEM_TEXT,MAX_CHECKLIST_ITEMS,newChecklist,isChecklist,validateNote,orderedChecklistItems,newChecklistItem,reorderChecklistItems,noteContent,noteDisplayTitle} from './model.mjs';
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
for(const mutate of [x=>x.version=6,x=>x.app='colornote',x=>x.data.notes[0].color='evil',x=>x.data.notes.push(x.data.notes[0]),x=>x.data.language='invalid',x=>x.data.notes[0].injected=true,x=>x.data.notes[0].updatedAt=-1]){const v=parseExport(full);mutate(v);assert.throws(()=>parseExport(JSON.stringify(v)))}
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

// Full backup stores trash with original deadlines; expired entries never reappear on restore.
const trashBackup=parseExport(fullExport(bothTrash));assert.equal(trashBackup.version,4);assert.deepEqual(trashBackup.data,bothTrash);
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

// Checklists are a separate note type; text notes retain their exact v1 representation.
const checklist=newChecklist({title:'Compras',color:'mint'},()=>id(200000),1000);
assert.equal(isChecklist(checklist),true);assert.equal(isChecklist(a),false);assert.equal(checklist.body,'');assert.deepEqual(checklist.items,[]);assert.equal(checklist.completedLast,false);
const first={...newChecklistItem([],()=>id(200001)),text:'Café'};
const second={...newChecklistItem([first],(()=>{let count=0;return ()=>count++===0?first.id:id(200002)})()),text:'Café',checked:true};
const third={...newChecklistItem([first,second],()=>id(200003)),text:'Pan'};
const clState={...blank(),notes:[checklist,a]};
const filled=changeNote(clState,checklist.id,{items:[first,second,third],completedLast:true},1001);
const listNote=filled.notes[0];assert.deepEqual(clState.notes[0].items,[]);assert.equal(listNote.updatedAt,1001);
assert.deepEqual(orderedChecklistItems(listNote.items,true),[first,third,second]);assert.deepEqual(orderedChecklistItems(listNote.items,false),[first,second,third]);
assert.equal(noteContent(listNote),'[ ] Café\n[ ] Pan\n[x] Café');assert.equal(textShare(listNote),'Compras\n\n[ ] Café\n[ ] Pan\n[x] Café');
assert.equal(noteDisplayTitle({...listNote,title:''}),'Café');assert.equal(visibleNotes(filled,{query:'pan'})[0].id,checklist.id);assert.equal(visibleNotes(filled,{query:'cafe'}).length,2);
const reordered=reorderChecklistItems(listNote.items,third.id,-1,true);assert.deepEqual(reordered,[third,second,first]);assert.deepEqual(listNote.items,[first,second,third]);
assert.equal(reorderChecklistItems(listNote.items,first.id,-1,true),listNote.items);assert.equal(reorderChecklistItems(listNote.items,third.id,1,true),listNote.items);
assert.deepEqual(reorderChecklistItems(listNote.items,first.id,1,false),[second,first,third]);assert.throws(()=>reorderChecklistItems(listNote.items,first.id,0));
const checked=changeNote(filled,listNote.id,{items:listNote.items.map(i=>i.id===first.id?{...i,checked:true}:i)},1002);assert.equal(checked.notes[0].items[0].checked,true);assert.equal(filled.notes[0].items[0].checked,false);
const removed=changeNote(checked,listNote.id,{items:checked.notes[0].items.filter(i=>i.id!==second.id)},1003);assert.equal(removed.notes[0].items.length,2);
assert.throws(()=>changeNote(filled,listNote.id,{body:'text'}));assert.throws(()=>changeNote(filled,a.id,{items:[]}));assert.throws(()=>changeNote(filled,listNote.id,{type:'text'}));
const listBackup=parseExport(noteExport(listNote));assert.equal(listBackup.version,2);assert.deepEqual(listBackup.note,listNote);
assert.equal(parseExport(noteExport(a)).version,1);assert.deepEqual(parseExport(noteExport(a)).note,a);
assert.throws(()=>parseExport(JSON.stringify({...listBackup,version:1})));assert.throws(()=>parseExport(JSON.stringify({app:'fabesa-notepad-note',version:2,note:a})));
const copyStore=memory();write(copyStore,filled);const listCopy=importNote(copyStore,filled,listBackup,true,()=>id(200004));assert.notEqual(listCopy.notes[0].id,listNote.id);assert.deepEqual(listCopy.notes[0].items,listNote.items);assert.deepEqual(listCopy.notes[0].completedLast,true);
const trashedList=moveToTrash(filled,listNote.id,at);assert.equal(visibleTrash(trashedList,{query:'pan'},at).length,1);assert.deepEqual(restoreTrashedNote(trashedList,listNote.id,at).notes[0],listNote);
const fullList=parseExport(fullExport(trashedList));assert.equal(fullList.version,4);assert.deepEqual(fullList.data,trashedList);assert.deepEqual(restore(copyStore,fullList,true,at),trashedList);
assert.equal(restore(copyStore,fullList,true,at+TRASH_RETENTION_MS).trash.length,0);
// Prior v2 full backups contain ordinary notes and optional trash, and still restore intact.
const previousV2={app:'fabesa-notepad',version:2,data:bothTrash};assert.deepEqual(restore(copyStore,parseExport(JSON.stringify(previousV2)),true,at),bothTrash);
assert.throws(()=>parseExport(JSON.stringify({...fullList,version:2})));
for(const mutate of [n=>n.items.push({...n.items[0]}),n=>n.items[0].id='invalid',n=>n.items[0].checked='true',n=>n.items[0].text='a\nb',n=>n.items[0].text='x'.repeat(MAX_ITEM_TEXT+1),n=>n.items[0].extra=true,n=>n.completedLast='yes',n=>n.body='not empty',n=>delete n.items,n=>n.type='text']){const invalid=JSON.parse(JSON.stringify(listNote));mutate(invalid);assert.throws(()=>validateNote(invalid));}
const maxItems=Array.from({length:MAX_CHECKLIST_ITEMS},(_,i)=>({id:id(300000+i),text:'',checked:false}));assert.throws(()=>newChecklistItem(maxItems));assert.throws(()=>validateNote({...listNote,items:[...maxItems,first]}));
const hugeItems=Array.from({length:Math.floor(MAX_TEXT/MAX_ITEM_TEXT)+1},(_,i)=>({id:id(400000+i),text:'a'.repeat(MAX_ITEM_TEXT),checked:false}));assert.throws(()=>validateNote({...listNote,items:hugeItems}),/tooLarge/);
write(copyStore,filled);const clBlocked={...copyStore,setItem(){throw Error('quota')}};assert.throws(()=>write(clBlocked,checked),/storage/);assert.deepEqual(read(copyStore),filled);
console.log('PASS: checklist creation, repeated text, completion, ordering, item removal, plain-text/JSON export, v1/v2 compatibility, Trash, validation, limits and storage failure.');

import {isRich,convertNoteFormat,richBlocksFromText,richPlainText,validateRichBlocks,RICH_MARKS,MAX_RICH_BLOCKS} from './model.mjs';
import {renderRichDom,readRichDom} from './rich.mjs';
const richSource=newNote({title:'Format',body:'First\n\nLast',color:'rose',pinned:true},()=>id(600000),1000);
const richBase={...blank(),notes:[richSource,listNote]};
const richState=convertNoteFormat(richBase,richSource.id,true,1002);
const converted=richState.notes[0];
assert.equal(isRich(converted),true);
assert.deepEqual(converted.blocks,richBlocksFromText(richSource.body));
assert.equal(converted.color,richSource.color);assert.equal(converted.pinned,richSource.pinned);assert.equal(converted.id,richSource.id);
assert.equal(noteContent(converted),richSource.body);assert.deepEqual(richBase.notes[0],richSource);
const sampleBlocks=[
 {kind:'paragraph',runs:[{text:'A <script>',marks:RICH_MARKS.bold|RICH_MARKS.italic},{text:' literal',marks:0}]},
 {kind:'paragraph',runs:[]},
 {kind:'bullet',runs:[{text:'Milk',marks:RICH_MARKS.underline}]},
 {kind:'bullet',runs:[{text:'Bread',marks:RICH_MARKS.strike}]},
 {kind:'number',runs:[{text:'One',marks:0}]},
 {kind:'number',runs:[]},
 {kind:'paragraph',runs:[{text:'End',marks:15}]}
];
const richEdited=changeNote(richState,converted.id,{blocks:sampleBlocks},1003);
const richNote=richEdited.notes[0];
assert.equal(noteContent(richNote),'A <script> literal\n\n• Milk\n• Bread\n1. One\n2. \nEnd');
assert.equal(visibleNotes(richEdited,{query:'milk'})[0].id,richNote.id);
assert.equal(noteDisplayTitle({...richNote,title:''}),'A <script> literal');
const plainAgain=convertNoteFormat(richEdited,richNote.id,false,1004).notes[0];
assert.equal(isRich(plainAgain),false);assert.equal(plainAgain.body,noteContent(richNote));assert.equal(plainAgain.id,richNote.id);
assert.throws(()=>convertNoteFormat(richBase,listNote.id,true));assert.throws(()=>changeNote(richEdited,richNote.id,{body:'bad'}));
const richSingle=parseExport(noteExport(richNote));assert.equal(richSingle.version,3);assert.deepEqual(richSingle.note,richNote);
assert.throws(()=>parseExport(JSON.stringify({...richSingle,version:2})));
const richTrash=moveToTrash(richEdited,richNote.id,at);
const richFull=parseExport(fullExport(richTrash));assert.equal(richFull.version,4);assert.deepEqual(restore(copyStore,richFull,true,at),richTrash);
assert.throws(()=>parseExport(JSON.stringify({...richFull,version:3})));
assert.deepEqual(restore(copyStore,parseExport(JSON.stringify({...fullList,version:3})),true,at),trashedList);
const richCopied=importNote(copyStore,richEdited,richSingle,true,()=>id(600001));assert.deepEqual(richCopied.notes[0].blocks,sampleBlocks);assert.notEqual(richCopied.notes[0].id,richNote.id);
for(const mutate of [n=>n.blocks[0].kind='html',n=>n.blocks[0].runs[0].marks=16,n=>n.blocks[0].runs[0].marks=-1,n=>n.blocks[0].runs[0].text='a\nb',n=>n.blocks[0].runs[0].text='',n=>n.blocks[0].html='<img>',n=>n.body='bad',n=>delete n.blocks]){
 const corrupt=JSON.parse(JSON.stringify(richNote));mutate(corrupt);assert.throws(()=>validateNote(corrupt));
}
assert.throws(()=>validateRichBlocks([]));assert.throws(()=>validateRichBlocks(Array.from({length:MAX_RICH_BLOCKS+1},()=>({kind:'paragraph',runs:[]}))));
assert.throws(()=>validateRichBlocks([{kind:'paragraph',runs:[{text:'a'.repeat(MAX_TEXT+1),marks:0}]}]));
write(copyStore,richEdited);assert.throws(()=>write({...copyStore,setItem(){throw Error('quota')}},richTrash),/storage/);assert.deepEqual(read(copyStore),richEdited);
// DOM tree adapter tests without a browser: real editing/IME/selection is tested separately on device.
const docFixture={
 createElement(tag){return {nodeType:1,tagName:tag.toUpperCase(),style:{},childNodes:[],ownerDocument:docFixture,append(...nodes){this.childNodes.push(...nodes)},replaceChildren(...nodes){this.childNodes=nodes}}},
 createTextNode(text){return {nodeType:3,nodeValue:text}}
};
const rootFixture=docFixture.createElement('div');renderRichDom(rootFixture,sampleBlocks);
assert.deepEqual(readRichDom(rootFixture),sampleBlocks);
assert.equal(rootFixture.childNodes[2].tagName,'UL');assert.equal(rootFixture.childNodes[2].childNodes.length,2);assert.equal(rootFixture.childNodes[3].tagName,'OL');
const badElement=docFixture.createElement('script');badElement.append(docFixture.createTextNode('bad code'));rootFixture.append(badElement);assert.deepEqual(readRichDom(rootFixture),sampleBlocks);
const styleFixture=docFixture.createElement('span');styleFixture.style={fontWeight:'700',fontStyle:'italic',textDecorationLine:'underline line-through'};styleFixture.append(docFixture.createTextNode('Styled'));rootFixture.replaceChildren(styleFixture);
assert.deepEqual(readRichDom(rootFixture),[{kind:'paragraph',runs:[{text:'Styled',marks:15}]}]);
rootFixture.replaceChildren();assert.deepEqual(readRichDom(rootFixture),richBlocksFromText(''));
console.log('PASS: rich text conversion, marks, safe DOM serialization, lists, search, plain export, backups v1–v4, Trash, validation and storage failure.');

import {readFileSync} from 'node:fs';
import {APPEARANCE_KEY,DEFAULT_APPEARANCE,THEMES,WRITING_SIZES,readAppearance,writeAppearance,resolveTheme} from './model.mjs';
const appearanceStore=memory();
assert.deepEqual(readAppearance(appearanceStore),DEFAULT_APPEARANCE);
assert.notEqual(readAppearance(appearanceStore),DEFAULT_APPEARANCE);
for(const theme of THEMES)for(const fontSize of WRITING_SIZES){
 const preferences={theme,fontSize};
 assert.deepEqual(writeAppearance(appearanceStore,preferences),preferences);
 assert.deepEqual(readAppearance(appearanceStore),preferences);
 assert.deepEqual(JSON.parse(appearanceStore.getItem(APPEARANCE_KEY)),preferences);
}
const savedAppearance=readAppearance(appearanceStore);
for(const invalid of [null,[],{}, {theme:'other',fontSize:'medium'}, {theme:'dark',fontSize:'huge'}, {theme:'dark',fontSize:'medium',extra:true}]){
 assert.throws(()=>writeAppearance(appearanceStore,invalid),/invalid/);
 assert.deepEqual(readAppearance(appearanceStore),savedAppearance);
}
for(const invalid of ['no JSON','null','[]','{"theme":"bad","fontSize":"medium"}','{"theme":"dark","fontSize":"medium","extra":true}']){
 appearanceStore.setItem(APPEARANCE_KEY,invalid);assert.deepEqual(readAppearance(appearanceStore),DEFAULT_APPEARANCE);
}
assert.deepEqual(readAppearance({getItem(){throw Error('blocked')}}),DEFAULT_APPEARANCE);
writeAppearance(appearanceStore,savedAppearance);
assert.throws(()=>writeAppearance({...appearanceStore,setItem(){throw Error('quota')}},{theme:'light',fontSize:'large'}),/storage/);
assert.deepEqual(readAppearance(appearanceStore),savedAppearance);
assert.equal(resolveTheme('system',true),'dark');assert.equal(resolveTheme('system',false),'light');
assert.equal(resolveTheme('dark',false),'dark');assert.equal(resolveTheme('light',true),'light');
assert.equal(resolveTheme('unknown',true),'light');
write(appearanceStore,richEdited);const appearanceBackup=fullExport(read(appearanceStore));const beforeAppearance=appearanceStore.getItem(KEY);
writeAppearance(appearanceStore,{theme:'dark',fontSize:'extra-large'});
assert.equal(appearanceStore.getItem(KEY),beforeAppearance);assert.equal(fullExport(read(appearanceStore)),appearanceBackup);
assert.equal(parseExport(appearanceBackup).version,4);assert.ok(!appearanceBackup.includes(APPEARANCE_KEY));
restore(appearanceStore,parseExport(appearanceBackup),true,at);
assert.deepEqual(readAppearance(appearanceStore),{theme:'dark',fontSize:'extra-large'});
// Check normal text contrast on both theme backgrounds and on all seven note colors.
const stylesheet=readFileSync(new URL('./style.css',import.meta.url),'utf8');
const readTokens=rule=>Object.fromEntries([...rule.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6}|#[0-9a-f]{3})(?=;|\s*})/gi)].map(([,key,value])=>[key,value]));
const lightTokens=readTokens(stylesheet.match(/:root\{[^}]+\}/)[0]);
const darkTokens={...lightTokens,...readTokens(stylesheet.match(/:root\[data-theme=dark\]\s*\{[^}]+\}/)[0])};
function luma(hex){
 const h=hex.slice(1);const rgb=(h.length===3?[...h].map(x=>x+x):h.match(/../g)).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
}
for(const [theme,tokens] of [['light',lightTokens],['dark',darkTokens]]){
 const assertContrast=(fg,bg,min=4.5)=>{
  assert.ok(tokens[fg]&&tokens[bg],`${theme} missing ${fg}/${bg}`);
  const a=luma(tokens[fg]),b=luma(tokens[bg]);const ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  assert.ok(ratio>=min,`${theme} ${fg}/${bg}: ${ratio.toFixed(2)} below ${min}`);
 };
 for(const fg of ['ink','muted','heading','accent'])for(const bg of ['page','paper'])assertContrast(fg,bg);
 for(const noteColor of ['paper','sun','rose','mint','sky','lavender','sand']){
  for(const fg of ['ink','card-preview','card-meta','card-accent'])assertContrast(fg,'note-'+noteColor);
 }
 assertContrast('primary-ink','accent');assertContrast('primary-ink','accent-hover');assertContrast('active-ink','active-bg');
 assertContrast('ink','selected-bg');assertContrast('error','error-bg');assertContrast('error','paper');
 assertContrast('focus','paper',3);assertContrast('focus','page',3);
}
console.log('PASS: appearance defaults, 12 valid preference combinations, invalid storage, quota failure, theme resolution, backup isolation and contrast of both palettes.');

await import('./appearance-ui-check.mjs');

import {reminderPlan,localDateTimeValue,parseLocalReminder,nativeReminderPlugin,createReminderSync} from './reminders.mjs';
const remindAt=at+3600000,withReminder=changeNote(richEdited,richNote.id,{reminderAt:remindAt},1005);
assert.equal(withReminder.notes[0].reminderAt,remindAt);
assert.equal(reminderPlan(withReminder).reminders[0].id,richNote.id);
assert.equal(reminderPlan(withReminder).reminders[0].at,remindAt);
assert.equal(parseExport(fullExport(withReminder)).version,5);
assert.deepEqual(restore(copyStore,parseExport(fullExport(withReminder)),true,at),withReminder);
const remSingle=parseExport(noteExport(withReminder.notes[0]));assert.equal(remSingle.version,4);
assert.throws(()=>parseExport(JSON.stringify({...remSingle,version:3})));
assert.throws(()=>parseExport(JSON.stringify({...parseExport(fullExport(withReminder)),version:4})));
assert.equal(importNote(copyStore,withReminder,remSingle,true,()=>id(605001)).notes[0].reminderAt,undefined);
const remTrash=moveToTrash(withReminder,richNote.id,at);assert.equal(reminderPlan(remTrash).reminders.length,0);
assert.equal(reminderPlan(restoreTrashedNote(remTrash,richNote.id,at)).reminders[0].at,remindAt);
const cleared=changeNote(withReminder,richNote.id,{reminderAt:null},1006);assert.equal(Object.hasOwn(cleared.notes[0],'reminderAt'),false);assert.equal(parseExport(fullExport(cleared)).version,4);
for(const invalid of ['tomorrow',-1,0,1.5,Infinity])assert.throws(()=>changeNote(richEdited,richNote.id,{reminderAt:invalid}));
const future=new Date(2030,0,1,12,30).getTime();assert.equal(parseLocalReminder(localDateTimeValue(future),future-1),future);
for(const value of ['', '2030-02-30T12:30', '2020-01-01T12:30'])assert.throws(()=>parseLocalReminder(value,new Date(2029,0,1).getTime()));
assert.equal(nativeReminderPlugin(null),null);
let snapshot=reminderPlan(withReminder),calls=[],failed=false;
const fakeReminder={sync:async plan=>{calls.push(plan);if(failed)throw Error('offline');return {enabled:true}},requestNotifications:async()=>({enabled:true}),takeOpen:async()=>({})};
const syncer=createReminderSync(()=>snapshot,()=>fakeReminder);
await syncer.queue();await syncer.queue();assert.equal(calls.length,1);
snapshot=reminderPlan(remTrash);await syncer.queue();assert.equal(calls.at(-1).reminders.length,0);
failed=true;await syncer.queue(true);failed=false;await syncer.queue();assert.equal(calls.length,4);
snapshot=reminderPlan(withReminder);const firstSync=syncer.queue();snapshot=reminderPlan(cleared);await syncer.queue();await firstSync;assert.equal(calls.at(-1).reminders.length,0);
console.log('PASS: reminder schema v5, old backups, single note copy safety, trash restoration, dates, Android sync retry and serialization.');

import {NOTE_FORMAT_KEY,DEFAULT_NOTE_FORMAT,readDefaultNoteFormat,writeDefaultNoteFormat,newTextNote} from './model.mjs';
const editorPrefs=memory();
assert.equal(readDefaultNoteFormat(editorPrefs),DEFAULT_NOTE_FORMAT);
assert.equal(writeDefaultNoteFormat(editorPrefs,'rich'),'rich');
assert.equal(readDefaultNoteFormat(editorPrefs),'rich');
const richDefault=newTextNote({title:'New',color:'sun'},readDefaultNoteFormat(editorPrefs),()=>id(700001),100);
assert.equal(richDefault.type,'rich');assert.equal(richDefault.color,'sun');assert.equal(richDefault.body,'');assert.deepEqual(richDefault.blocks,richBlocksFromText(''));assert.equal(noteContent(richDefault),'');
assert.throws(()=>newTextNote({},'unsupported',()=>id(700002),100),/invalid/);
assert.equal(newTextNote({},'plain',()=>id(700003),100).type,undefined);
assert.equal(newChecklist({},()=>id(700004),100).type,'checklist');
const importedPlain=textToNote('Imported','Plain content',()=>id(700005),100);
assert.equal(importedPlain.type,undefined,'plain-text import must not read editor defaults');
write(editorPrefs,withReminder);const prefsBackup=fullExport(read(editorPrefs)),prefsNotes=editorPrefs.getItem(KEY);
assert.equal(writeRuledEditor(editorPrefs,true),true);writeDefaultNoteFormat(editorPrefs,'plain');
assert.equal(editorPrefs.getItem(KEY),prefsNotes);assert.equal(fullExport(read(editorPrefs)),prefsBackup);
writeDefaultNoteFormat(editorPrefs,'rich');
restore(editorPrefs,parseExport(prefsBackup),true,at);
assert.equal(readDefaultNoteFormat(editorPrefs),'rich');assert.equal(readRuledEditor(editorPrefs),true);
assert.throws(()=>writeDefaultNoteFormat(editorPrefs,'invalid'),/invalid/);
assert.throws(()=>writeDefaultNoteFormat({...editorPrefs,setItem(){throw Error('quota')}},'plain'),/storage/);
assert.equal(readDefaultNoteFormat(editorPrefs),'rich');
editorPrefs.setItem(NOTE_FORMAT_KEY,'invalid');assert.equal(readDefaultNoteFormat(editorPrefs),'plain');
assert.equal(readDefaultNoteFormat({getItem(){throw Error('blocked')}}),'plain');
const homeMarkup=readFileSync(new URL('./index.html',import.meta.url),'utf8');
assert.ok(homeMarkup.indexOf('id="notes"')<homeMarkup.indexOf('id="filters-panel"'));
assert.ok(homeMarkup.indexOf('id="filters-panel"')<homeMarkup.indexOf('id="search"'));
assert.ok(homeMarkup.indexOf('id="notes"')<homeMarkup.indexOf('id="heading"'));
assert.match(homeMarkup,/<\/nav><button type="button" id="settings"/);
console.log('PASS: notes-first layout, default rich/plain creation, checklist and import isolation, local format/lines, restore isolation and storage error handling.');
