
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {KEY,blank,newNote,write,read,APPEARANCE_KEY,readAppearance,DEFAULT_APPEARANCE,NOTE_FORMAT_KEY,RULED_KEY,readDefaultNoteFormat,readRuledEditor} from './model.mjs';

// Small DOM/event fixture exercising app.mjs' actual settings handlers.
// It checks wiring and persistence, not browser layout or Android rendering.
class Element {
 constructor(tag,id=''){
  this.tagName=tag.toUpperCase();this.id=id;this.children=[];this.dataset={};this.attributes={};this.listeners={};this.value='';this.textContent='';this.className='';this.open=false;
  this.style={setProperty(){},removeProperty(){}};
  this.classList={
   contains:name=>this.className.split(' ').includes(name),
   add:name=>{if(!this.classList.contains(name))this.className=(this.className+' '+name).trim()},
   remove:name=>{this.className=this.className.split(' ').filter(c=>c!==name).join(' ')},
   toggle:(name,force)=>{const enabled=force??!this.classList.contains(name);if(enabled)this.classList.add(name);else this.classList.remove(name);return enabled}
  };
 }
 get firstChild(){return this.children[0]??null}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){
  this.children=[...nodes];this.textContent='';
  if(this.tagName==='SELECT')this.value=nodes.find(n=>n.selected)?.value??nodes[0]?.value??'';
 }
 setAttribute(key,value){this.attributes[key]=String(value)}
 addEventListener(name,fn){(this.listeners[name]??=[]).push(fn)}
 emit(name,event={}){for(const fn of this.listeners[name]??[])fn(event)}
 focus(){this.focused=true}
 scrollIntoView(){this.scrolled=true}
 showModal(){this.open=true}
 close(){this.open=false;this.emit('close')}
}
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const byId=Object.fromEntries([...html.matchAll(/<([a-z][a-z0-9-]*)\b[^>]*\bid="([^"]+)"/gi)].map(([,tag,id])=>[id,new Element(tag,id)]));
assert.equal(byId.settings.tagName,'BUTTON');assert.ok(byId['dialog-content']);
byId.dialog.append(byId['dialog-content']);
const root=new Element('html'),meta=new Element('meta'),body=new Element('body');
function find(node,id){if(node.id===id)return node;for(const child of node.children){const match=find(child,id);if(match)return match}return null}
const documentFixture={
 documentElement:root,body,hidden:false,
 querySelector(selector){if(selector==='meta[name="theme-color"]')return meta;const id=selector.slice(1);return byId[id]??find(byId['dialog-content'],id)},
 createElement:tag=>new Element(tag),addEventListener(){}
};
const matchMedia={matches:true,listener:null,addEventListener(event,fn){assert.equal(event,'change');this.listener=fn}};
const events={};
const windowFixture={matchMedia:()=>matchMedia,addEventListener(name,fn){(events[name]??=[]).push(fn)}};
const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
const existing=newNote({title:'Existing note',body:'Preserved',color:'sun'},()=> '00000000-0000-4000-8000-000000000001',100);
write(storage,{...blank(),notes:[existing]});
const snapshot=storage.getItem(KEY);
const injected={document:documentFixture,window:windowFixture,location:{href:'https://example.invalid/'},localStorage:storage,history:{replaceState(){}},setTimeout:()=>0,setInterval:()=>0};
const previous=Object.fromEntries(Object.keys(injected).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
try{
 for(const [key,value] of Object.entries(injected))Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
 await import('./app.mjs');
 assert.equal(root.dataset.theme,'dark');assert.equal(root.dataset.writingSize,'medium');assert.equal(meta.content,'#142825');
 assert.equal(byId.settings.attributes['aria-label'],'Configuración');
 byId['jump-filters'].onclick();assert.ok(byId['filters-title'].focused&&byId['filters-title'].scrolled);
 byId['jump-notes'].onclick();assert.ok(byId['list-title'].focused&&byId['list-title'].scrolled);
 byId.search.value='Existing';byId.search.oninput({target:byId.search});assert.match(byId['jump-filters'].textContent,/\(1\)/);assert.equal(byId.notes.children.length,1);
 byId.settings.onclick();
 const theme=documentFixture.querySelector('#appearance-theme'),size=documentFixture.querySelector('#appearance-size');
 assert.equal(theme.value,'system');assert.equal(size.value,'medium');
 theme.value='light';theme.onchange();assert.equal(root.dataset.theme,'light');assert.equal(meta.content,'#182f32');
 size.value='extra-large';size.onchange();assert.equal(root.dataset.writingSize,'extra-large');
 assert.deepEqual(readAppearance(storage),{theme:'light',fontSize:'extra-large'});
 matchMedia.matches=false;matchMedia.listener();matchMedia.matches=true;matchMedia.listener();
 assert.equal(root.dataset.theme,'light','fixed theme must ignore system changes');
 theme.value='system';theme.onchange();assert.equal(root.dataset.theme,'dark');
 matchMedia.matches=false;matchMedia.listener();assert.equal(root.dataset.theme,'light');
 matchMedia.matches=true;matchMedia.listener();assert.equal(root.dataset.theme,'dark');
 const setItem=storage.setItem;
 storage.setItem=(key,value)=>{if(key===APPEARANCE_KEY)throw Error('quota');setItem(key,value)};
 theme.value='light';theme.onchange();assert.equal(theme.value,'system');assert.equal(root.dataset.theme,'dark');
 assert.equal(readAppearance(storage).theme,'system');
 storage.setItem=setItem;
 storage.setItem(APPEARANCE_KEY,JSON.stringify({theme:'dark',fontSize:'small'}));
 for(const fn of events.storage)fn({key:APPEARANCE_KEY});
 assert.equal(theme.value,'dark');assert.equal(size.value,'small');assert.equal(root.dataset.writingSize,'small');
 const reset=byId['dialog-content'].children.flatMap(x=>x.children).find(x=>x.textContent==='Restablecer apariencia');
 assert.ok(reset);reset.onclick();assert.deepEqual(readAppearance(storage),DEFAULT_APPEARANCE);assert.equal(root.dataset.writingSize,'medium');
 const format=documentFixture.querySelector('#default-note-format'),ruled=documentFixture.querySelector('#default-ruled-lines');
 assert.equal(format.value,'plain');assert.equal(ruled.value,'no');
 format.value='rich';format.onchange();ruled.value='yes';ruled.onchange();
 assert.equal(readDefaultNoteFormat(storage),'rich');assert.ok(readRuledEditor(storage));
 storage.setItem=(key,value)=>{if(key===NOTE_FORMAT_KEY||key===RULED_KEY)throw Error('quota');setItem(key,value)};
 format.value='plain';format.onchange();ruled.value='no';ruled.onchange();
 assert.equal(format.value,'rich');assert.equal(ruled.value,'yes');
 storage.setItem=setItem;storage.setItem(RULED_KEY,'false');
 for(const fn of events.storage)fn({key:RULED_KEY});assert.equal(ruled.value,'no');
 const resetEditor=byId['dialog-content'].children.flatMap(x=>x.children).find(x=>x.textContent==='Restablecer editor');
 assert.ok(resetEditor);resetEditor.onclick();assert.equal(readDefaultNoteFormat(storage),'plain');assert.equal(readRuledEditor(storage),false);
 assert.equal(storage.getItem(KEY),snapshot);assert.deepEqual(read(storage).notes,[existing]);
 byId.dialog.close();byId['lang-en'].onclick();assert.equal(byId.settings.attributes['aria-label'],'Settings');
 byId.settings.onclick();assert.equal(documentFixture.querySelector('#appearance-theme').children[0].textContent,'Automatic (system)');assert.equal(documentFixture.querySelector('#default-note-format').children[0].textContent,'Plain text');
 byId.dialog.close();
 console.log('PASS: settings UI handlers, system theme events, preview preferences, storage failure, reset, cross-tab synchronization, EN/ES and unchanged notes (DOM fixture).');
}finally{
 for(const [key,descriptor] of Object.entries(previous)){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
}
