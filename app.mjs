import {KEY,MAX_BYTES,MAX_TEXT,MAX_TITLE,MAX_NOTES,COLORS,blank,read,write,changeNote,visibleNotes,restore,textToNote,appendNotes,textShare,sharedTextToNote,addSharedNote,readRuledEditor,writeRuledEditor,hasNoteId,trashExpiresAt,purgeExpired,moveToTrash,restoreTrashedNote,deleteTrashedNote,emptyTrash,visibleTrash,MAX_ITEM_TEXT,MAX_CHECKLIST_ITEMS,newChecklist,isChecklist,orderedChecklistItems,newChecklistItem,reorderChecklistItems,noteContent,noteDisplayTitle,isRich,convertNoteFormat,APPEARANCE_KEY,readAppearance,writeAppearance,resolveTheme,DEFAULT_APPEARANCE,NOTE_FORMAT_KEY,DEFAULT_NOTE_FORMAT,RULED_KEY,readDefaultNoteFormat,writeDefaultNoteFormat,newTextNote,MAX_PHOTOS_PER_NOTE,MAX_PHOTO_TOTAL,notePhotos,allPhotos,validateState} from './model.mjs';
import {photoStore,preparePhoto,commitPhotos,removedPhotos,exportWithPhotos,parsePhotoTransfer,remapPhotos,MAX_TRANSFER_BYTES,MAX_INPUT_BYTES} from './attachments.mjs';
import {renderRichDom,readRichDom} from './rich.mjs';
import {canShareText,copyText,shareText,shareFile,createSharedReceiver,canUseServiceWorker} from './sharing.mjs';
import {localDateTimeValue,parseLocalReminder,reminderPlan,nativeReminderPlugin,createReminderSync} from './reminders.mjs';
const $=s=>document.querySelector(s),dlg=$('#dialog'),content=$('#dialog-content');
const text=(s,value)=>{$(s).textContent=value};
const requested=new URL(location.href).searchParams.get('lang');
let data,loadError=false,dirty=false,photoBusy=false,editorId=null,trashDetailId=null,toastTimer,filter={query:'',color:'all',archive:false,trash:false,sort:'updated'};
try{data=read(localStorage)}catch{data=blank();loadError=true}
if(!loadError&&['es','en'].includes(requested)&&requested!==data.language){try{data=write(localStorage,{...data,language:requested})}catch{}}
const tx=(es,en)=>data.language==='en'?en:es;
function loadAppearance(){try{return readAppearance(localStorage)}catch{return {...DEFAULT_APPEARANCE}}}
let appearance=loadAppearance();
const systemTheme=window.matchMedia?.('(prefers-color-scheme: dark)');
function applyAppearance(){
 const theme=resolveTheme(appearance.theme,systemTheme?.matches===true);
 document.documentElement.dataset.theme=theme;
 document.documentElement.dataset.writingSize=appearance.fontSize;
 const meta=$('meta[name="theme-color"]');if(meta)meta.content=theme==='dark'?'#142825':'#182f32';
 // Update controls as well if another tab changed local appearance.
 const themeSelect=$('#appearance-theme'),sizeSelect=$('#appearance-size');
 if(themeSelect)themeSelect.value=appearance.theme;
 if(sizeSelect)sizeSelect.value=appearance.fontSize;
}
applyAppearance();
if(systemTheme?.addEventListener)systemTheme.addEventListener('change',applyAppearance);
else systemTheme?.addListener?.(applyAppearance);
function refreshEditorSettings(){
 const format=$('#default-note-format'),ruled=$('#default-ruled-lines');
 if(format)format.value=readDefaultNoteFormat(localStorage);
 if(ruled)ruled.value=readRuledEditor(localStorage)?'yes':'no';
}
window.addEventListener('storage',ev=>{
 if(ev.key===APPEARANCE_KEY||ev.key===null){appearance=loadAppearance();applyAppearance()}
 if(ev.key===NOTE_FORMAT_KEY||ev.key===RULED_KEY||ev.key===null)refreshEditorSettings();
});
const colorNames=()=>({paper:tx('Blanco','White'),sun:tx('Amarillo','Yellow'),rose:tx('Rosado','Pink'),mint:tx('Verde','Green'),sky:tx('Azul','Blue'),lavender:tx('Lavanda','Lavender'),sand:tx('Arena','Sand')});
function toast(message){clearTimeout(toastTimer);text('#toast',message);toastTimer=setTimeout(()=>text('#toast',''),4500)}
function storageMessage(err){return err?.message==='tooLarge'?tx('El espacio de datos es demasiado grande. Exportá un respaldo y liberá espacio.','The data is too large. Export a backup and free up space.'):tx('No se pudieron guardar los cambios. Tu copia anterior sigue intacta.','Could not save changes. Your previous copy is intact.')}
function currentStorage(){if(loadError)return false;try{return JSON.stringify(read(localStorage))===JSON.stringify(data)}catch{return false}}
let nativeReminderStatus=null,pendingReminderOpen=null,checkingReminderOpen=false,reminderOpenAgain=false,reminderListener=null;
const reminderSync=createReminderSync(()=>loadError?null:reminderPlan(data),nativeReminderPlugin,(result,error)=>{nativeReminderStatus=error?'error':result?.enabled?'enabled':'disabled';});
function queueReminderSync(force=false){void reminderSync.queue(force)}
function removeUnreferenced(before,after){
 const ids=removedPhotos(before,after);
 if(ids.length)void photoStore.remove(ids).catch(()=>{toast(tx('Los cambios se guardaron, pero no se pudo liberar el espacio de imágenes.','Changes saved, but image storage could not be freed.'))});
}
function persist(next){if(!currentStorage()){loadError=true;toast(tx('No se puede escribir sobre datos que no se pudieron leer.','Cannot write over unreadable data.'));return false}try{const before=data;data=write(localStorage,next);removeUnreferenced(before,data);queueReminderSync();return true}catch(err){toast(storageMessage(err));return false}}
function cleanExpired(){if(loadError)return false;if(!data.trash.length)return true;const next=purgeExpired(data);return next===data||persist(next)}
function refreshExpired(){
 if(photoBusy||loadError||!data.trash.some(e=>Date.now()>=trashExpiresAt(e)))return;
 if(!dlg.open){render();return}
 if(cleanExpired()&&trashDetailId&&!data.trash.some(e=>e.note.id===trashDetailId)){closeDialog();toast(tx('El plazo de 90 días venció.','The 90-day period expired.'))}
}
function btn(label,handler,cls=''){const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.onclick=handler;return b}
function node(tag,cls,value){const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n}
const noteName=n=>noteDisplayTitle(n)|| (isChecklist(n)?tx('Lista sin título','Untitled checklist'):tx('Sin título','Untitled'));
const fmt=date=>new Intl.DateTimeFormat(data.language==='en'?'en-US':'es-CR',{dateStyle:'medium',timeStyle:'short'}).format(date);
function colorButton(color,selected,onClick){const b=btn(color==='all'?tx('Todos','All'):'',onClick,'color-button '+(color==='all'?'all':'color-'+color));const label=color==='all'?tx('Todos los colores','All colors'):colorNames()[color];b.setAttribute('aria-label',label);b.title=label;b.setAttribute('aria-pressed',String(color===selected));return b}
function selectOptions(el,values,current){el.replaceChildren(...Object.entries(values).map(([v,title])=>{const o=node('option','',title);o.value=v;o.selected=v===current;return o}))}
function locale(){
 document.documentElement.lang=data.language;$('#lang-es').setAttribute('aria-pressed',String(data.language==='es'));$('#lang-en').setAttribute('aria-pressed',String(data.language==='en'));
 text('#eyebrow',tx('TU ESPACIO PERSONAL','YOUR PERSONAL SPACE'));text('#heading',tx('Escribí. Guardá. Listo.','Write. Save. Done.'));
 text('#intro',tx('Capturá lo importante, a tu ritmo. Sin cuentas, anuncios ni distracciones.','Capture what matters, at your pace. No accounts, ads or distractions.'));
 text('#new-note',tx('+ Nueva nota','+ New note'));text('#new-checklist',tx('+ Nueva lista','+ New checklist'));text('#collection-label',tx('Colecciones','Collections'));text('#active-label',tx('Mis notas','My notes'));text('#archive-label',tx('Archivadas','Archived'));text('#trash-label',tx('Papelera','Trash'));text('#empty-trash',tx('Vaciar papelera','Empty trash'));
 text('#trash-info',tx('Las notas se eliminan definitivamente después de 90 días.','Notes are permanently deleted after 90 days.'));
 text('#color-label',tx('Colores','Colors'));text('#import-note',tx('Importar notas','Import notes'));text('#backups',tx('Respaldo completo','Full backup'));const settingsLabel=tx('Configuración','Settings');$('#settings').setAttribute('aria-label',settingsLabel);$('#settings').title=settingsLabel;
 $('#language-nav').setAttribute('aria-label',tx('Idioma','Language'));text('#filters-title',tx('Filtros y herramientas','Filters & tools'));text('#jump-notes',tx('↑ Volver a notas','↑ Back to notes'));
 text('#search-label',tx('Buscar notas','Search notes'));$('#search').placeholder=tx('Título o contenido…','Title or content…');text('#sort-label',tx('Ordenar','Sort'));
 selectOptions($('#sort'),{updated:filter.trash?tx('Eliminadas recientemente','Recently deleted'):tx('Última edición','Last edited'),created:tx('Más recientes','Newest'),title:tx('Título A–Z','Title A–Z')},filter.sort);
 text('#privacy',tx('Los datos se guardan en este dispositivo. El navegador y el APK tienen espacios separados. Exportá respaldos antes de cambiar de dispositivo o desinstalar. Los archivos compartidos no están cifrados.','Data stays on this device. Browser and APK storage are separate. Export backups before switching devices or uninstalling. Shared files are unencrypted.'));
 $('#storage-warning').hidden=!loadError;
 if(loadError)text('#storage-warning',tx('No se pudieron leer las notas guardadas. No se sobrescribirán.','Saved notes could not be read. They will not be overwritten.'));
 for(const k of ['new-note','new-checklist','import-note','backups','lang-es','lang-en'])$('#'+k).disabled=loadError;
}
function render(){
 if(!dlg.open)cleanExpired();
 locale();text('#active-count',String(data.notes.filter(x=>!x.archived).length));text('#archive-count',String(data.notes.filter(x=>x.archived).length));
 const now=Date.now(),recoverable=visibleTrash(data,{},now);
 text('#trash-count',String(recoverable.length));$('#trash-info').hidden=!filter.trash;
 $('#empty-trash').hidden=!filter.trash||!data.trash.length;$('#empty-trash').disabled=loadError;
 $('#active-notes').setAttribute('aria-pressed',String(!filter.trash&&!filter.archive));$('#archive-notes').setAttribute('aria-pressed',String(!filter.trash&&filter.archive));$('#trash-notes').setAttribute('aria-pressed',String(filter.trash));
 $('#colors').replaceChildren(...['all',...COLORS].map(c=>colorButton(c,filter.color,()=>{filter.color=c;render()})));
 text('#view-toggle',data.view==='grid'?tx('☰ Lista','☰ List'):tx('▦ Cuadrícula','▦ Grid'));
 const applied=(filter.query.trim()?1:0)+(filter.color!=='all'?1:0);
 text('#jump-filters',tx('Filtros','Filters')+(applied?' ('+applied+')':'')+' ↓');
 text('#list-title',filter.trash?tx('Papelera','Trash'):filter.archive?tx('Archivadas','Archived'):tx('Mis notas','My notes'));
 const entries=filter.trash?visibleTrash(data,filter,now):visibleNotes(data,filter).map(note=>({note}));text('#result-count',entries.length+' '+tx('notas','notes'));
 const host=$('#notes');host.className='notes '+data.view;host.replaceChildren();
 for(const entry of entries){const n=entry.note;
  const b=btn('',()=>filter.trash?openTrashDetail(n.id):openEditor(n.id),'note-card color-'+n.color);b.append(node('h3','',noteName(n)));
  if(isChecklist(n))b.append(node('p','checklist-card-progress',tx('Lista · ','Checklist · ')+n.items.filter(i=>i.checked).length+'/'+n.items.length));
  b.append(node('p','body-preview',noteContent(n)||tx('Nota vacía','Empty note')));
  if(notePhotos(n).length)b.append(node('p','photo-count','📷 '+notePhotos(n).length+' '+tx('foto(s)','photo(s)')));
  if(!filter.trash&&n.reminderAt){const due=n.reminderAt<=now;b.append(node('p','note-reminder'+(due?' due':''),(due?tx('Vencido · ','Due · '):tx('🔔 Recordatorio · ','🔔 Reminder · '))+fmt(n.reminderAt)))}
  const meta=node('div','meta');meta.append(node('span','',filter.trash?tx('Vence: ','Expires: ')+fmt(trashExpiresAt(entry)):fmt(n.updatedAt)));if(n.pinned&&!filter.trash)meta.append(node('span','pin',tx('📌 Fijada','📌 Pinned')));b.append(meta);host.append(b);
 }
 const empty=$('#empty');empty.hidden=!!entries.length;
 if(!entries.length){
  empty.replaceChildren(node('h3','',filter.query||filter.color!=='all'?tx('No se encontraron notas','No matching notes'):filter.trash?tx('La papelera está vacía','Trash is empty'):filter.archive?tx('No hay notas archivadas','No archived notes'):tx('Tu primera idea empieza aquí','Your first idea starts here')));
  empty.append(node('p','',filter.trash?tx('Las notas eliminadas aparecen aquí durante 90 días.','Deleted notes appear here for 90 days.'):filter.archive?tx('Archivá notas para mantener tu espacio ordenado.','Archive notes to keep your space tidy.'):tx('Escribí una nota, o traé las que ya tenés.','Write a note, or import your existing ones.')));
  if(!filter.trash&&!filter.archive&&!filter.query&&filter.color==='all'&&!loadError)empty.append(btn(tx('+ Crear nota','+ Create note'),()=>createNote(),'primary'));
 }
}
function resizeEditor(){
 if(!dlg.open||!dlg.classList.contains('editor-screen'))return;
 const vp=window.visualViewport;
 if(vp&&vp.scale===1)dlg.style.setProperty('--editor-height',Math.floor(Math.min(window.innerHeight,vp.height))+'px');
 else dlg.style.removeProperty('--editor-height');
}
window.addEventListener('resize',resizeEditor);
window.visualViewport?.addEventListener('resize',resizeEditor);
function clearDialog(){content.replaceChildren();dlg.classList.remove('editor-screen');dlg.style.removeProperty('--editor-height');editorId=null;trashDetailId=null;dirty=false}
function showDialog(title,fullScreen=false){clearDialog();dlg.classList.toggle('editor-screen',fullScreen);content.append(node('h2',fullScreen?'visually-hidden':'',title));content.firstChild.id='dialog-title';dlg.showModal();resizeEditor()}
function closeDialog(){if(photoBusy)return;if(dirty){toast(tx('Guardá los cambios pendientes o copialos antes de cerrar.','Save or copy unsaved changes before closing.'));return}dlg.close()}
dlg.addEventListener('cancel',ev=>{if(photoBusy){ev.preventDefault();return}if(dirty){ev.preventDefault();toast(tx('Hay cambios sin guardar.','There are unsaved changes.'))}});
dlg.addEventListener('close',()=>{clearDialog();render()});
function field(label,type='text',value=''){const wrap=node('label','',label),input=type==='textarea'?node('textarea'):node('input');if(type!=='textarea')input.type=type;input.value=value;wrap.append(input);return [wrap,input]}
function statusEl(){const s=node('p','status','');s.setAttribute('role','status');s.setAttribute('aria-live','polite');return s}
const iconPaths={back:'M19 12H5m7-7-7 7 7 7',check:'m5 12 4 4L19 6',palette:'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.2-3.6 1.5 1.5 0 0 1 1-2.7H17a4 4 0 0 0 4-4c0-4.2-4-7.7-9-7.7ZM7.5 10h.1m3-3h.1m4 0h.1m3.2 3h.1',more:'M12 5h.01M12 12h.01M12 19h.01',photo:'M4 7h4l2-3h4l2 3h4v13H4zM12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'};
function iconButton(icon,label,handler,cls=''){
 const b=btn('',handler,'editor-icon '+cls);b.setAttribute('aria-label',label);b.title=label;
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',iconPaths[icon]);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width',icon==='more'?3:2);path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.append(path);b.append(svg);return b;
}
function createNote(checklist=false){if(!cleanExpired())return;const fields={color:filter.color==='all'?'paper':filter.color};const n=checklist?newChecklist(fields):newTextNote(fields,readDefaultNoteFormat(localStorage));if(persist({...data,notes:[n,...data.notes]})){filter.archive=false;filter.trash=false;filter.query='';$('#search').value='';render();openEditor(n.id);$('#edit-title').focus()}}
function openEditor(id){
 const n=data.notes.find(x=>x.id===id);if(!n)return;
 const checklist=isChecklist(n),rich=isRich(n);let draftItems=checklist?n.items:[],draftCompletedLast=checklist?n.completedLast:false;
 showDialog(checklist?tx('Editar lista','Edit checklist'):tx('Editar nota','Edit note'),true);editorId=id;
 const [titleLabel,title]=field(tx('Título (opcional)','Title (optional)'),'text',n.title);title.id='edit-title';title.className='editor-title';title.maxLength=MAX_TITLE;
 const [bodyLabel,body]=field(tx('Contenido','Content'),'textarea',n.body);body.id='edit-body';body.className='editor-body';body.maxLength=MAX_TEXT;body.placeholder=tx('Escribí aquí…','Write here…');
 titleLabel.className='editor-title-field';bodyLabel.className='editor-body-field';
 const richSurface=rich?node('div','rich-writing'):null;
 if(richSurface){
  richSurface.id='edit-rich';richSurface.contentEditable='true';richSurface.setAttribute('role','textbox');
  richSurface.setAttribute('aria-multiline','true');richSurface.setAttribute('aria-label',tx('Contenido enriquecido','Rich text content'));
  richSurface.setAttribute('spellcheck','true');renderRichDom(richSurface,n.blocks);
 }
 let ruled=readRuledEditor(localStorage);
 // Keep accessible field names while dropping the visible label rows.
 title.setAttribute('aria-label',tx('Título (opcional)','Title (optional)'));title.placeholder=tx('Título (opcional)','Title (optional)');titleLabel.firstChild.remove();
 body.setAttribute('aria-label',tx('Contenido','Content'));bodyLabel.firstChild.remove();
 const status=statusEl();status.textContent=tx('Guardada','Saved');status.title=tx('Guardada en este dispositivo','Saved on this device');
 const error=statusEl();error.hidden=true;error.classList.add('error','editor-error');
 const colors=node('div','editor-colors');colors.id='editor-color-panel';colors.setAttribute('role','group');colors.setAttribute('aria-label',tx('Color de nota','Note color'));colors.hidden=true;
 const actions=node('div','editor-menu');actions.id='editor-action-panel';actions.setAttribute('role','group');actions.setAttribute('aria-label',tx('Más acciones','More actions'));actions.hidden=true;
 const toolbar=node('div','editor-toolbar');toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label',tx('Herramientas de nota','Note tools'));
 const back=iconButton('back',tx('Volver a las notas','Back to notes'),closeDialog);
 const chooseColor=iconButton('palette',tx('Elegir color','Choose color'),()=>togglePanel(colors,chooseColor,actions,more));
 const swatch=node('span','editor-swatch');swatch.setAttribute('aria-hidden','true');chooseColor.append(swatch);
 const more=iconButton('more',tx('Más acciones','More actions'),()=>togglePanel(actions,more,colors,chooseColor));
 for(const [control,panel] of [[chooseColor,colors],[more,actions]]){control.setAttribute('aria-controls',panel.id);control.setAttribute('aria-expanded','false')}
 function closePanel(panel,control){panel.hidden=true;control.setAttribute('aria-expanded','false')}
 function togglePanel(panel,control,other,otherControl){const wasHidden=panel.hidden;closePanel(other,otherControl);panel.hidden=!wasHidden;control.setAttribute('aria-expanded',String(wasHidden))}
 const lineStatus=statusEl();lineStatus.hidden=true;lineStatus.classList.add('error');
 const lines=btn(tx('Renglones','Ruled lines'),()=>{
  try{ruled=writeRuledEditor(localStorage,!ruled);redrawLines();lineStatus.hidden=true}
  catch{lineStatus.hidden=false;lineStatus.textContent=tx('No se pudo guardar la preferencia de renglones.','Could not save the ruled lines preference.')}
 },'toggle');
 function redrawLines(){(rich?richSurface:body).classList.toggle('ruled',ruled);lines.setAttribute('aria-pressed',String(ruled))}
 const format=btn(rich?tx('Texto simple','Plain text'):tx('Texto enriquecido','Rich text'),()=>{
  if(rich&&!confirm(tx('¿Convertir a texto simple? Se quitarán negrita, cursiva, subrayado y tachado; las listas quedarán como texto.','Convert to plain text? Bold, italic, underline and strike will be removed; lists remain as text.')))return;
  if(!saveText())return;
  try{if(persist(convertNoteFormat(data,id,!rich))){dlg.close();dlg.addEventListener('close',()=>openEditor(id),{once:true})}}
  catch(err){toast(tx('No se pudo convertir la nota. Tu contenido sigue intacto.','Could not convert the note. Your content is intact.'))}
 });
 const pin=btn('',()=>applyMeta({pinned:!current().pinned}),'toggle');
 const archive=btn('',()=>{if(applyMeta({archived:!current().archived}))closeDialog()});
 const save=iconButton('check',tx('Guardar y cerrar','Save and close'),()=>{if(saveText())closeDialog()},'primary');
 const photos=iconButton('photo',tx('Fotos adjuntas','Photo attachments'),()=>{
  if(saveText()){dlg.close();dlg.addEventListener('close',()=>openPhotos(id),{once:true})}
 });
 const share=btn(tx('Compartir / exportar','Share / export'),()=>{if(saveText()){const snapshot=current();dlg.close();dlg.addEventListener('close',()=>openShare(snapshot),{once:true})}});
 const del=btn(tx('Mover a papelera','Move to trash'),()=>{if(!confirm(tx('¿Mover esta nota a la papelera? Podés recuperarla durante 90 días.','Move this note to Trash? You can recover it for 90 days.')))return;if(saveText()&&persist(moveToTrash(data,id))){dirty=false;closeDialog();toast(tx('Nota movida a la papelera.','Note moved to Trash.'))}},'danger');
 function current(){return data.notes.find(x=>x.id===id)}
 function redrawMeta(){const item=current();if(!item)return;const count=notePhotos(item).length;photos.setAttribute('aria-label',tx('Fotos adjuntas','Photo attachments')+(count?' ('+count+')':''));photos.title=photos.getAttribute('aria-label');reminderButton.textContent=item.reminderAt?tx('🔔 Editar recordatorio','🔔 Edit reminder'):tx('🔔 Recordatorio','🔔 Reminder');colors.replaceChildren(...COLORS.map(c=>colorButton(c,item.color,()=>{if(applyMeta({color:c})){closePanel(colors,chooseColor);chooseColor.focus()}})));swatch.className='editor-swatch color-'+item.color;chooseColor.title=tx('Elegir color: ','Choose color: ')+colorNames()[item.color];chooseColor.setAttribute('aria-label',chooseColor.title);pin.textContent=item.pinned?tx('Desfijar','Unpin'):tx('📌 Fijar','📌 Pin');pin.setAttribute('aria-pressed',String(item.pinned));archive.textContent=item.archived?tx('Desarchivar','Unarchive'):tx('Archivar','Archive')}
 function reportSaved(ok){status.textContent=ok?tx('Guardada','Saved'):tx('Sin guardar','Unsaved');status.title=ok?tx('Guardada en este dispositivo','Saved on this device'):tx('Cambios sin guardar','Unsaved changes');status.classList.toggle('error',!ok);error.hidden=ok;error.textContent=ok?'':tx('Sin guardar. Conservá el texto o volvé a intentar.','Unsaved. Keep the text or retry.')}
 function saveText(){
  const item=current();if(!item)return false;
  let ok=false;
  try{
   const changes=checklist?{title:title.value,items:draftItems,completedLast:draftCompletedLast}:rich?{title:title.value,blocks:readRichDom(richSurface)}:{title:title.value,body:body.value};
   const unchanged=Object.entries(changes).every(([key,value])=>JSON.stringify(item[key])===JSON.stringify(value));
   if(unchanged){dirty=false;reportSaved(true);return true}
   ok=persist(changeNote(data,id,changes));
  }catch(err){toast(storageMessage(err))}
  dirty=!ok;reportSaved(ok);return ok;
 }
 function applyMeta(changes){if(!saveText())return false;const ok=persist(changeNote(data,id,changes));if(ok)redrawMeta();return ok}
 title.addEventListener('input',saveText);body.addEventListener('input',saveText);
 for(const field of [title,body])field.addEventListener('focus',()=>{closePanel(colors,chooseColor);closePanel(actions,more)});
 body.addEventListener('blur',()=>{if(dirty)saveText()});
 const reminderButton=btn('',()=>{
  if(!saveText())return;
  const item=current();if(!item)return;
  dlg.close();dlg.addEventListener('close',()=>openReminderEditor(id),{once:true});
 });
 if(!checklist)actions.append(format,lines,lineStatus);
 actions.append(reminderButton,pin,archive,share,del);toolbar.append(back,status,photos,chooseColor,more,save);
 const editor=node('div','editor-writing');editor.append(titleLabel);
 if(checklist){
  const panel=node('section','checklist-editor');panel.setAttribute('aria-label',tx('Elementos de la lista','Checklist items'));
  const header=node('div','checklist-header'),progressText=node('span','checklist-progress-text'),progress=node('progress','checklist-progress');
  progress.setAttribute('aria-label',tx('Progreso de la lista','Checklist progress'));
  const completed=btn(tx('Completados al final','Completed last'),()=>{draftCompletedLast=!draftCompletedLast;saveText();drawChecklist()},'toggle checklist-order');
  const list=node('div','checklist-items');list.setAttribute('role','list');
  const add=btn(tx('+ Agregar elemento','+ Add item'),addItem,'primary checklist-add');
  header.append(progressText,progress,completed);panel.append(header,list,add);editor.append(panel);
  function focusItem(itemId,control='text'){
   if(!itemId){add.focus();return}
   const row=[...list.children].find(x=>x.dataset.itemId===itemId);
   const target=row?.querySelector('[data-control="'+control+'"]');
   if(target&&!target.disabled)target.focus();else if(row)row.querySelector('[data-control="text"]')?.focus();else add.focus();
  }
  function updateItem(itemId,change){
   draftItems=draftItems.map(item=>item.id===itemId?{...item,...change}:item);saveText();
  }
  function addItem(){
   try{const item=newChecklistItem(draftItems);draftItems=[...draftItems,item];saveText();drawChecklist();focusItem(item.id)}
   catch{toast(tx('La lista alcanzó el límite de elementos.','The checklist reached its item limit.'))}
  }
  function drawChecklist(){
   const visible=orderedChecklistItems(draftItems,draftCompletedLast),done=draftItems.filter(i=>i.checked).length;
   progressText.textContent=done+'/'+draftItems.length+' '+tx('completados','completed');
   progress.max=Math.max(1,draftItems.length);progress.value=done;
   completed.setAttribute('aria-pressed',String(draftCompletedLast));add.disabled=draftItems.length>=MAX_CHECKLIST_ITEMS;
   list.replaceChildren();
   if(!visible.length)list.append(node('p','checklist-empty',tx('Agregá el primer elemento.','Add your first item.')));
   for(const [index,item] of visible.entries()){
    const row=node('div','checklist-row'+(item.checked?' checked':''));row.dataset.itemId=item.id;row.setAttribute('role','listitem');
    const check=node('input','checklist-checkbox');check.type='checkbox';check.checked=item.checked;check.dataset.control='check';
    check.setAttribute('aria-label',tx('Completar elemento ','Complete item ')+(index+1));
    check.onchange=()=>{updateItem(item.id,{checked:check.checked});drawChecklist();focusItem(item.id,'check')};
    const input=node('input','checklist-input');input.type='text';input.value=item.text;input.maxLength=MAX_ITEM_TEXT;input.dataset.control='text';
    input.placeholder=tx('Elemento','Item');input.setAttribute('aria-label',tx('Elemento ','Item ')+(index+1));
    input.oninput=()=>updateItem(item.id,{text:input.value});input.onkeydown=ev=>{if(ev.key==='Enter'&&!ev.isComposing){ev.preventDefault();if(!add.disabled)addItem()}};
    const controls=node('div','checklist-item-actions');
    const move=(direction,control)=>{draftItems=reorderChecklistItems(draftItems,item.id,direction,draftCompletedLast);saveText();drawChecklist();focusItem(item.id,control)};
    const up=btn('↑',()=>move(-1,'up'),'checklist-control');up.dataset.control='up';up.setAttribute('aria-label',tx('Subir elemento ','Move item up ')+(index+1));
    up.disabled=index===0||(draftCompletedLast&&visible[index-1].checked!==item.checked);
    const down=btn('↓',()=>move(1,'down'),'checklist-control');down.dataset.control='down';down.setAttribute('aria-label',tx('Bajar elemento ','Move item down ')+(index+1));
    down.disabled=index===visible.length-1||(draftCompletedLast&&visible[index+1].checked!==item.checked);
    const remove=btn('×',()=>{if(item.text.trim()&&!confirm(tx('¿Eliminar este elemento?','Remove this item?')))return;const next=visible[index+1]??visible[index-1];draftItems=draftItems.filter(i=>i.id!==item.id);saveText();drawChecklist();focusItem(next?.id)},'danger checklist-control');
    remove.setAttribute('aria-label',tx('Eliminar elemento ','Remove item ')+(index+1));
    const checkTarget=node('label','checklist-check-target');checkTarget.append(check);
    controls.append(up,down,remove);row.append(checkTarget,input,controls);list.append(row);
   }
  }
  panel.addEventListener('focusin',()=>{closePanel(colors,chooseColor);closePanel(actions,more)});
  drawChecklist();
 }else if(rich){
  const controls=node('div','rich-toolbar');controls.setAttribute('role','group');controls.setAttribute('aria-label',tx('Formato de texto','Text formatting'));
  let savedRange=null,composing=false;
  const buttons=[];
  const inside=range=>richSurface.contains(range.startContainer)&&richSurface.contains(range.endContainer);
  function rememberSelection(){
   const selection=window.getSelection();
   if(!selection?.rangeCount||!inside(selection.getRangeAt(0)))return;
   savedRange=selection.getRangeAt(0).cloneRange();
   if(composing)return;
   for(const [button,command,toggle] of buttons){
    try{if(toggle)button.setAttribute('aria-pressed',String(document.queryCommandState(command)));else button.disabled=!document.queryCommandEnabled(command)}catch{}
   }
  }
  function restoreSelection(){
   const previous=savedRange?.cloneRange();
   richSurface.focus({preventScroll:true});
   const selection=window.getSelection();if(!selection)return false;
   if(previous&&inside(previous)){selection.removeAllRanges();selection.addRange(previous)}
   else if(!selection.rangeCount||!inside(selection.getRangeAt(0))){
    const range=document.createRange();range.selectNodeContents(richSurface);range.collapse(false);selection.removeAllRanges();selection.addRange(range);
   }
   return true;
  }
  function runCommand(command,value=null){
   if(composing||!restoreSelection())return;
   try{
    if(command!=='undo'&&command!=='redo'&&command!=='insertText')document.execCommand('styleWithCSS',false,false);
    const result=document.execCommand(command,false,value);
    if(!result&&command==='insertText'&&typeof value==='string'){
     const selection=window.getSelection();if(!selection?.rangeCount)return;
     const range=selection.getRangeAt(0);if(!inside(range))return;
     range.deleteContents();const plain=document.createTextNode(value);range.insertNode(plain);
     range.setStartAfter(plain);range.collapse(true);selection.removeAllRanges();selection.addRange(range);
    }else if(!result&&command!=='undo'&&command!=='redo')toast(tx('Formato no disponible en este navegador.','Formatting unavailable in this browser.'));
    saveText();rememberSelection();
   }catch{toast(tx('No se pudo aplicar el formato.','Could not apply formatting.'))}
  }
  for(const [command,label,caption,toggle] of [
   ['bold',tx('Negrita','Bold'),'B',true],['italic',tx('Cursiva','Italic'),'I',true],['underline',tx('Subrayado','Underline'),'U',true],['strikeThrough',tx('Tachado','Strikethrough'),'S',true],
   ['insertUnorderedList',tx('Viñetas','Bullet list'),'• ≡',true],['insertOrderedList',tx('Lista numerada','Numbered list'),'1. ≡',true],
   ['undo',tx('Deshacer','Undo'),'↶',false],['redo',tx('Rehacer','Redo'),'↷',false]
  ]){
   const control=btn(caption,()=>runCommand(command),'rich-control');control.dataset.command=command;
   control.title=label;control.setAttribute('aria-label',label);if(toggle)control.setAttribute('aria-pressed','false');
   control.addEventListener('pointerdown',ev=>{rememberSelection();if(ev.pointerType==='mouse')ev.preventDefault()});
   buttons.push([control,command,toggle]);controls.append(control);
  }
  richSurface.addEventListener('focus',()=>{closePanel(colors,chooseColor);closePanel(actions,more);rememberSelection()});
  richSurface.addEventListener('input',ev=>{if(composing||ev.isComposing){dirty=true;return}saveText();rememberSelection()});
  richSurface.addEventListener('compositionstart',()=>{composing=true});
  richSurface.addEventListener('compositionend',()=>{composing=false;saveText();rememberSelection()});
  richSurface.addEventListener('paste',ev=>{ev.preventDefault();const plain=ev.clipboardData?.getData('text/plain');if(plain){rememberSelection();runCommand('insertText',plain)}});
  richSurface.addEventListener('drop',ev=>ev.preventDefault());
  richSurface.addEventListener('dragover',ev=>ev.preventDefault());
  richSurface.addEventListener('beforeinput',ev=>{if(['insertFromDrop','insertFromPaste','insertFromPasteAsQuotation','insertHTML'].includes(ev.inputType))ev.preventDefault()});
  document.addEventListener('selectionchange',rememberSelection);
  dlg.addEventListener('close',()=>document.removeEventListener('selectionchange',rememberSelection),{once:true});
  editor.append(richSurface,controls);
 }else editor.append(bodyLabel);
 content.append(toolbar,colors,actions,error,editor);if(!checklist)redrawLines();redrawMeta();resizeEditor();
}
function openTrashDetail(id){
 if(loadError||!cleanExpired())return;
 const entry=data.trash.find(e=>e.note.id===id);
 if(!entry||Date.now()>=trashExpiresAt(entry)){render();return}
 const note=entry.note;showDialog(tx('Nota en papelera','Note in Trash'));trashDetailId=id;
 content.append(node('h3','',noteName(note)),node('p','',tx('Eliminada: ','Deleted: ')+fmt(entry.deletedAt)),node('p','',tx('Eliminación definitiva: ','Permanent deletion: ')+fmt(trashExpiresAt(entry))));
 const preview=node('div','trash-preview color-'+note.color);if(isRich(note))renderRichDom(preview,note.blocks);else preview.textContent=noteContent(note)||tx('Nota vacía','Empty note');
 const status=statusEl(),actions=node('div','actions');
 actions.append(btn(tx('Restaurar','Restore'),()=>{
  try{if(persist(restoreTrashedNote(data,id))){closeDialog();toast(tx('Nota restaurada.','Note restored.'))}}
  catch(err){if(err.message==='expired'){closeDialog();toast(tx('El plazo de 90 días venció.','The 90-day period expired.'))}else status.textContent=tx('No se pudo restaurar la nota.','Could not restore note.')}
 },'primary'),btn(tx('Eliminar definitivamente','Delete permanently'),()=>{
  if(!confirm(tx('¿Eliminar definitivamente esta nota? No se puede deshacer.','Permanently delete this note? This cannot be undone.')))return;
  try{if(persist(deleteTrashedNote(data,id,true))){closeDialog();toast(tx('Nota eliminada definitivamente.','Note permanently deleted.'))}}catch{status.textContent=tx('La nota ya no está disponible.','The note is no longer available.')}
 },'danger'),btn(tx('Cerrar','Close'),closeDialog));
 if(notePhotos(note).length)actions.prepend(btn(tx('Ver fotos','View photos')+' ('+notePhotos(note).length+')',()=>{dlg.close();dlg.addEventListener('close',()=>openPhotos(id,true),{once:true})}));
 content.append(preview,status,actions);
}
function openPhotos(id,trashed=false){
 const current=()=>trashed?data.trash.find(e=>e.note.id===id)?.note:data.notes.find(n=>n.id===id);
 if(!current())return;
 showDialog(tx('Fotos adjuntas','Photo attachments'));
 const title=node('h3','',noteName(current())),status=statusEl(),grid=node('div','photo-grid'),controls=node('div','actions'),viewer=node('section','photo-viewer');viewer.hidden=true;
 const urls=new Set();let generation=0;
 function releaseUrls(){for(const url of urls)URL.revokeObjectURL(url);urls.clear()}
 dlg.addEventListener('close',()=>{generation++;releaseUrls();dlg.classList.remove('photo-viewing')},{once:true});
 const back=()=>{if(photoBusy)return;dlg.close();dlg.addEventListener('close',()=>trashed?openTrashDetail(id):openEditor(id),{once:true})};
 const backButton=btn(tx('Volver a la nota','Back to note'),back,'primary');
 const gallery=node('input','visually-hidden'),camera=node('input','visually-hidden');
 for(const input of [gallery,camera]){
  input.type='file';input.accept='image/*';input.tabIndex=-1;
  input.setAttribute('aria-label',input===camera?tx('Cámara','Camera'):tx('Galería','Gallery'));
  input.onchange=()=>{const files=[...input.files];input.value='';if(files.length)void addFiles(files)};
 }
 gallery.multiple=true;camera.setAttribute('capture','environment');
 const take=btn(tx('📷 Tomar foto','📷 Take photo'),()=>camera.click());
 const choose=btn(tx('＋ Elegir imágenes','＋ Choose images'),()=>gallery.click());
 if(!trashed)controls.append(take,choose,gallery,camera);
 controls.append(backButton);
 function updateControls(){
  const full=notePhotos(current()).length>=MAX_PHOTOS_PER_NOTE;
  take.disabled=choose.disabled=photoBusy||full||loadError;backButton.disabled=photoBusy;
  camera.disabled=gallery.disabled=photoBusy||full||loadError;
 }
 function setBusy(busy){photoBusy=busy;updateControls();for(const button of grid.querySelectorAll('button'))button.disabled=busy}
 function errorMessage(err){return err?.message==='tooLarge'?tx('Límite de fotos o espacio alcanzado.','Photo or storage limit reached.'):err?.message==='storage'?storageMessage(err):tx('No se pudo leer o guardar la imagen. Usá JPG, PNG o WebP.','Could not read or save the image. Use JPG, PNG or WebP.')}
 async function addFiles(files){
  if(photoBusy||trashed||loadError)return;
  const existing=notePhotos(current());
  if(existing.length+files.length>MAX_PHOTOS_PER_NOTE||files.some(f=>f.size>MAX_INPUT_BYTES)){status.textContent=errorMessage(Error('tooLarge'));return}
  setBusy(true);status.textContent=tx('Procesando imágenes…','Processing images…');
  try{
   const records=[];
   for(const file of files){records.push(await preparePhoto(file));if(allPhotos(data).reduce((sum,p)=>sum+p.size,0)+records.reduce((sum,r)=>sum+r.photo.size,0)>MAX_PHOTO_TOTAL)throw Error('tooLarge')}
   if(!current()||!currentStorage())throw Error('storage');
   const next=changeNote(data,id,{photos:[...notePhotos(current()),...records.map(r=>r.photo)]});
   await commitPhotos(records,()=>persist(next));
   status.textContent=tx('Fotos guardadas.','Photos saved.');void redraw();
  }catch(err){status.textContent=errorMessage(err)}
  finally{setBusy(false)}
 }
 function openFull(url,index){
  if(photoBusy)return;viewer.replaceChildren();
  const img=node('img','photo-full');img.src=url;img.alt=tx('Foto ','Photo ')+(index+1);
  const close=btn(tx('← Volver a fotos','← Back to photos'),()=>{viewer.hidden=true;title.hidden=grid.hidden=controls.hidden=status.hidden=false;dlg.classList.remove('photo-viewing');grid.querySelector('button')?.focus()},'primary');
  viewer.append(close,img);viewer.hidden=false;title.hidden=grid.hidden=controls.hidden=status.hidden=true;dlg.classList.add('photo-viewing');close.focus();
 }
 async function redraw(){
  const seq=++generation;releaseUrls();grid.replaceChildren();updateControls();
  const photos=notePhotos(current());
  if(!photos.length){grid.append(node('p','',tx('Todavía no hay fotos.','No photos yet.')));return}
  for(const [index,photo] of photos.entries()){
   const row=node('article','photo-tile'),label=tx('Foto ','Photo ')+(index+1);
   row.append(node('p','',label));grid.append(row);
   try{
    const blob=await photoStore.get(photo.id);
    if(seq!==generation||!grid.isConnected)return;
    if(!(blob instanceof Blob)||blob.size!==photo.size||blob.type!==photo.mime)throw Error('missing');
    const url=URL.createObjectURL(blob);urls.add(url);
    const thumb=btn('',()=>openFull(url,index),'photo-thumb');thumb.disabled=photoBusy;thumb.setAttribute('aria-label',tx('Abrir ','Open ')+label);
    const img=node('img','');img.src=url;img.alt=label;img.loading='lazy';thumb.append(img);row.prepend(thumb);
    img.onerror=()=>{thumb.disabled=true;row.append(node('p','error',tx('Imagen no disponible.','Image unavailable.')))};
   }catch{if(seq!==generation||!grid.isConnected)return;row.append(node('p','error',tx('Imagen no disponible.','Image unavailable.')))}
   if(!trashed){
    const remove=btn(tx('Eliminar','Remove'),()=>{
     if(photoBusy||!confirm(tx('¿Eliminar esta foto de la nota?','Remove this photo from the note?')))return;
     try{if(persist(changeNote(data,id,{photos:notePhotos(current()).filter(p=>p.id!==photo.id)}))){status.textContent=tx('Foto eliminada.','Photo removed.');void redraw()}}
     catch(err){status.textContent=errorMessage(err)}
    },'danger');remove.setAttribute('aria-label',tx('Eliminar ','Remove ')+label);remove.disabled=photoBusy;row.append(remove);
   }
  }
 }
 content.append(title,node('p','',tx('Las imágenes se guardan localmente, optimizadas hasta 2400 px. Máximo 12 por nota y 40 MB en total.','Images are stored locally, optimized to up to 2400 px. Up to 12 per note and 40 MB total.')),controls,status,grid,viewer);
 void redraw();
}
function openReminderEditor(id){
 const item=data.notes.find(n=>n.id===id);if(!item)return;
 showDialog(tx('Recordatorio de nota','Note reminder'));
 content.append(node('h3','',noteName(item)));
 const [label,input]=field(tx('Fecha y hora','Date and time'),'datetime-local',item.reminderAt?localDateTimeValue(item.reminderAt):localDateTimeValue(Date.now()+60*60*1000));input.id='reminder-at';input.min=localDateTimeValue(Date.now());
 const native=()=>nativeReminderPlugin();
 const help=node('p','',native()?tx('Android puede avisarte con la app cerrada. El ahorro de batería puede retrasar el aviso. Si forzás la detención, abrí la app de nuevo.','Android can notify with the app closed. Battery saving can delay the alert. After force-stop, reopen the app.'):tx('En la web solo se muestra la fecha y el estado al abrir la app; no hay avisos con la app cerrada.','On the web only the date and status are shown when the app is open; there are no closed-app alerts.'));
 const status=statusEl(),actions=node('div','actions');
 const back=()=>{dlg.close();dlg.addEventListener('close',()=>openEditor(id),{once:true})};
 let busy=false;
 async function saveAt(at){
  if(busy||loadError)return;
  try{if(!persist(changeNote(data,id,{reminderAt:at})))throw Error('storage')}catch{status.textContent=tx('No se pudo guardar el recordatorio.','Could not save the reminder.');return}
  remove.hidden=at===null;later.hidden=at===null;busy=true;save.disabled=true;later.disabled=true;remove.disabled=true;cancel.disabled=true;
  try{
   const plugin=native();if(at!==null&&plugin){const result=await plugin.requestNotifications();await reminderSync.queue(true);
    if(!status.isConnected||!dlg.open)return;
    if(!result?.enabled||nativeReminderStatus!=='enabled'){status.textContent=tx('Recordatorio guardado. Activá las notificaciones de Notepad en Ajustes de Android para recibir avisos.','Reminder saved. Enable Notepad notifications in Android Settings to receive alerts.');remove.disabled=false;return}
   }else await reminderSync.queue(true);
   if(!status.isConnected||!dlg.open)return;
   if(plugin&&nativeReminderStatus==='error'){status.textContent=tx('Cambio guardado en la nota, pero Android no confirmó la programación. Reabrí la app para reintentar.','Change saved in the note, but Android did not confirm scheduling. Reopen the app to retry.');return}
   toast(at===null?tx('Recordatorio cancelado.','Reminder cancelled.'):tx('Recordatorio guardado.','Reminder saved.'));back();
  }catch{status.textContent=tx('Guardado en la nota. No se pudo confirmar el aviso Android; abrí la app y revisá permisos.','Saved in the note. Android alert could not be confirmed; reopen the app and check permissions.')}
  finally{busy=false;save.disabled=false;later.disabled=false;remove.disabled=false;cancel.disabled=false}
 }
 const save=btn(tx('Guardar recordatorio','Save reminder'),()=>{try{void saveAt(parseLocalReminder(input.value))}catch{status.textContent=tx('Elegí una fecha y hora futuras válidas.','Choose a valid future date and time.')}},'primary');
 const later=btn(tx('Posponer 1 hora','Snooze 1 hour'),()=>void saveAt(Date.now()+60*60*1000));later.hidden=!item.reminderAt;
 const remove=btn(tx('Cancelar recordatorio','Cancel reminder'),()=>void saveAt(null),'danger');remove.hidden=!item.reminderAt;
 const cancel=btn(tx('Volver','Back'),()=>{if(!busy)back()});
 actions.append(save,later,remove,cancel);content.append(label,help,status,actions);
}
function emptyTrashDialog(){
 if(loadError||!cleanExpired()||!data.trash.length){render();return}
 if(!confirm(tx('¿Eliminar definitivamente TODAS las notas de la papelera ('+data.trash.length+')? No se puede deshacer.','Permanently delete ALL notes in Trash ('+data.trash.length+')? This cannot be undone.')))return;
 if(persist(emptyTrash(data,true))){render();toast(tx('Papelera vaciada.','Trash emptied.'))}
}
function fileName(prefix,ext){return prefix+'-'+new Date().toISOString().slice(0,10)+'-'+crypto.randomUUID()+'.'+ext}
async function sendFile(button,raw,prefix,ext,mime,title,status){
 button.disabled=true;
 try{await shareFile(raw,fileName(prefix,ext),mime,title);status.textContent=tx('Archivo preparado.','File prepared.')}
 catch{status.textContent=tx('No se pudo exportar o compartir el archivo.','Could not export or share the file.')}
 finally{button.disabled=false}
}
function photoExportOption(host){
 const label=node('label','photo-option',tx('Incluir imágenes en el JSON','Include images in JSON')),check=node('input','');check.type='checkbox';check.checked=true;label.prepend(check);host.append(label);return check;
}
function openShare(note){
 showDialog(tx('Compartir nota','Share note'));
 content.append(node('p','',tx('Revisá el texto antes de compartir. El archivo JSON conserva color, contenido, formato y fecha. Los recordatorios no se programan al importar una copia. El texto compartido no conserva estilos ni fotos.','Review the text before sharing. JSON preserves color, content, formatting and dates. Imported copies do not schedule reminders. Shared text does not preserve styles or photos.')));
 const [label,preview]=field(tx('Vista previa de texto','Text preview'),'textarea',textShare(note));preview.readOnly=true;preview.rows=7;
 const status=statusEl(),actions=node('div','actions');
 actions.append(btn(tx('Copiar texto','Copy text'),async()=>{status.textContent=await copyText(preview.value,preview)?tx('Texto copiado.','Text copied.'):tx('Seleccioná el texto y elegí Copiar.','Select the text and choose Copy.')},'primary'));
 if(canShareText())actions.append(btn(tx('Compartir texto','Share text'),async ev=>{try{await shareText(preview.value,noteName(note))}catch{status.textContent=tx('No se pudo compartir; podés copiar el texto.','Sharing failed; you can copy the text.')}}));
 const txt=btn(tx('Exportar TXT','Export TXT'),()=>sendFile(txt,preview.value,'notepad-note','txt','text/plain',noteName(note),status));
 const opts=node('div',''),include=notePhotos(note).length?photoExportOption(opts):null;
 const json=btn(tx('Exportar JSON','Export JSON'),async()=>{
  json.disabled=true;
  try{const raw=await exportWithPhotos(note,{single:true,include:include?.checked??true});if(status.isConnected)await sendFile(json,raw,'notepad-note','json','application/json',noteName(note),status)}
  catch{status.textContent=tx('No se pudo exportar. Verificá las imágenes y el espacio.','Export failed. Check images and storage.')}
  finally{json.disabled=false}
 });
 actions.append(txt,json,btn(tx('Cerrar','Close'),closeDialog));content.append(label,opts,status,actions);
}
function settingsDialog(){
 showDialog(tx('Configuración','Settings'));
 content.append(node('h3','',tx('Apariencia','Appearance')));
 const themeLabel=node('label','',tx('Tema','Theme')),theme=node('select','');theme.id='appearance-theme';
 const sizeLabel=node('label','',tx('Tamaño de letra al escribir','Writing font size')),size=node('select','');size.id='appearance-size';
 selectOptions(theme,{system:tx('Automático (sistema)','Automatic (system)'),light:tx('Claro','Light'),dark:tx('Oscuro','Dark')},appearance.theme);
 selectOptions(size,{small:tx('Pequeña','Small'),medium:tx('Mediana','Medium'),large:tx('Grande','Large'),'extra-large':tx('Extra grande','Extra large')},appearance.fontSize);
 themeLabel.append(theme);sizeLabel.append(size);
 const preview=node('div','appearance-preview');preview.append(node('div','appearance-preview-label',tx('Vista previa','Preview')),node('div','appearance-preview-title',tx('Mi nota','My note')),node('div','appearance-preview-body',tx('Escribí a tu ritmo.','Write at your own pace.')));
 const status=statusEl(),actions=node('div','actions');
 function update(next){
  try{appearance=writeAppearance(localStorage,next);applyAppearance();status.classList.remove('error');status.textContent=tx('Preferencias guardadas en este dispositivo.','Preferences saved on this device.')}
  catch{applyAppearance();status.classList.add('error');status.textContent=tx('No se pudieron guardar las preferencias. Se conserva la configuración anterior.','Could not save preferences. The previous settings are retained.')}
 }
 theme.onchange=()=>update({...appearance,theme:theme.value});size.onchange=()=>update({...appearance,fontSize:size.value});
 actions.append(btn(tx('Restablecer apariencia','Reset appearance'),()=>update({...DEFAULT_APPEARANCE})));
 const formatLabel=node('label','',tx('Formato de notas nuevas','Default format for new notes')),format=node('select','');format.id='default-note-format';
 selectOptions(format,{plain:tx('Texto plano','Plain text'),rich:tx('Texto enriquecido','Rich text')},readDefaultNoteFormat(localStorage));formatLabel.append(format);
 const ruledLabel=node('label','',tx('Mostrar renglones por defecto','Show ruled lines by default')),ruled=node('select','');ruled.id='default-ruled-lines';
 selectOptions(ruled,{no:tx('No','No'),yes:tx('Sí','Yes')},readRuledEditor(localStorage)?'yes':'no');ruledLabel.append(ruled);
 const editorStatus=statusEl(),editorActions=node('div','actions');
 function updateEditor(change){
  try{change();editorStatus.classList.remove('error');editorStatus.textContent=tx('Preferencias del editor guardadas.','Editor preferences saved.')}
  catch{editorStatus.classList.add('error');editorStatus.textContent=tx('No se pudo guardar todo. Se muestran las preferencias que quedaron guardadas.','Could not save everything. Showing the preferences actually saved.')}
  refreshEditorSettings();
 }
 format.onchange=()=>updateEditor(()=>writeDefaultNoteFormat(localStorage,format.value));
 ruled.onchange=()=>updateEditor(()=>writeRuledEditor(localStorage,ruled.value==='yes'));
 editorActions.append(btn(tx('Restablecer editor','Reset editor'),()=>updateEditor(()=>{writeDefaultNoteFormat(localStorage,DEFAULT_NOTE_FORMAT);writeRuledEditor(localStorage,false)})),btn(tx('Cerrar','Close'),closeDialog,'primary'));
 content.append(themeLabel,sizeLabel,preview,status,actions,node('h3','separator',tx('Editor','Editor')),formatLabel,ruledLabel,node('p','',tx('El formato se aplica solo a notas de texto nuevas. Los renglones se recuerdan también al cambiarlos dentro del editor. Estas preferencias son locales y no se incluyen en respaldos ni cambian notas existentes.','Format applies only to newly created text notes. Ruled lines are also remembered when changed inside the editor. These preferences are device-local, excluded from backups, and do not change existing notes.')),editorStatus,editorActions);
}
function backupDialog(){
 cleanExpired();
 showDialog(tx('Respaldo completo','Full backup'));
 content.append(node('p','',tx('Guardá tus notas, papelera, colores, fechas, recordatorios, idioma y vista en un JSON sin cifrar. Los recordatorios futuros del respaldo se reprogramarán en este dispositivo. Restaurar reemplaza los datos; las notas de papelera de más de 90 días no se recuperan. Guardá una copia antes.','Save notes, Trash, colors, dates, reminders, language and view in unencrypted JSON. Future reminders from the backup will be rescheduled on this device. Restore replaces data; Trash entries older than 90 days are not recovered. Export your current notes first.')));
 const status=statusEl(),actions=node('div','actions'),opts=node('div',''),include=photoExportOption(opts),exp=btn(tx('Exportar respaldo JSON','Export JSON backup'),async()=>{
  if(photoBusy)return;photoBusy=true;exp.disabled=true;input.disabled=true;
  try{if(!cleanExpired())throw Error('storage');const raw=await exportWithPhotos(data,{include:include.checked});if(status.isConnected)await sendFile(exp,raw,'notepad-backup','json','application/json',tx('Respaldo de Notepad','Notepad backup'),status)}
  catch{status.textContent=tx('No se pudo exportar. Verificá las imágenes y el espacio.','Export failed. Check images and storage.')}
  finally{photoBusy=false;exp.disabled=false;input.disabled=false}
 },'primary');
 const [label,input]=field(tx('Restaurar respaldo JSON','Restore JSON backup'),'file');input.accept='.json,application/json';
 let request=0;
 input.onchange=async()=>{
  const file=input.files[0];input.value='';if(!file||photoBusy)return;const current=++request;photoBusy=true;input.disabled=true;exp.disabled=true;
  try{if(file.size>MAX_TRANSFER_BYTES)throw Error('tooLarge');const transfer=parsePhotoTransfer(await file.text()),backup=transfer.backup;if(!status.isConnected||!dlg.open||request!==current)return;
   if(backup.app!=='fabesa-notepad')throw Error('invalid');
   if((transfer.omitted||allPhotos(data).length&&!transfer.records.length)&&!confirm(tx('Este respaldo se exportó SIN imágenes. Al restaurarlo se perderán las fotos de las notas reemplazadas. ¿Continuar?','This backup was exported WITHOUT images. Restoring it will remove photos from the replaced notes. Continue?')))return;
   if(!confirm(tx('¿Reemplazar TODAS las notas, el idioma y la vista con este respaldo ('+backup.data.notes.length+' notas y '+(backup.data.trash?.length??0)+' en papelera)?','Replace ALL notes, language and view with this backup ('+backup.data.notes.length+' notes and '+(backup.data.trash?.length??0)+' in Trash)?'))){status.textContent=tx('Restauración cancelada.','Restore cancelled.');return}
   if(!currentStorage())throw Error('storage');
   if(backup.version===6){
    const staged=await remapPhotos(transfer),next=purgeExpired(staged.backup.data),ids=new Set(allPhotos(next).map(p=>p.id));
    await commitPhotos(staged.records.filter(r=>ids.has(r.photo.id)),()=>persist(next));
   }else{const before=data;data=restore(localStorage,backup,true);removeUnreferenced(before,data)}
   photoBusy=false;queueReminderSync(true);const url=new URL(location.href);url.searchParams.set('lang',data.language);history.replaceState(null,'',url);filter={query:'',color:'all',archive:false,trash:false,sort:'updated'};$('#search').value='';closeDialog();toast(tx('Respaldo restaurado.','Backup restored.'))
  }catch(err){if(status.isConnected&&request===current)status.textContent=err.message==='storage'?storageMessage(err):tx('Respaldo inválido o incompatible. No se cambió ningún dato.','Invalid or incompatible backup. No data changed.')}
  finally{photoBusy=false;input.disabled=false;exp.disabled=false}
 };
 actions.append(exp,btn(tx('Cerrar','Close'),closeDialog));content.append(opts,label,status,actions);
}
function importDialog(){
 showDialog(tx('Importar notas','Import notes'));
 content.append(node('p','',tx('Desde otra app: compartí una nota como texto con Notepad en Android, o pegá su texto aquí. Podés seleccionar varios archivos UTF-8 a la vez. También se acepta JSON individual de Notepad; no respaldos privados o propietarios de otras apps.','From another app: share a note as text with Notepad on Android, or paste its text here. Select several UTF-8 files at once. Individual Notepad JSON is supported; private or proprietary backups from other apps are not.')));
 const [titleLabel,title]=field(tx('Título (opcional, para texto pegado)','Title (optional, for pasted text)'),'text');title.maxLength=MAX_TITLE;
 const [bodyLabel,body]=field(tx('Pegar texto de una nota','Paste note text'),'textarea');body.rows=5;body.maxLength=MAX_TEXT;
 const [fileLabel,input]=field(tx('O elegir archivos de texto / JSON individual','Or choose text files / individual JSON'),'file');input.multiple=true;
 const preview=node('div','stack'),status=statusEl(),actions=node('div','actions');let selected=[],request=0;
 const resetFiles=()=>{selected=[];preview.replaceChildren();request++;input.value=''};
 body.oninput=()=>{if(selected.length||input.files.length)resetFiles();status.textContent=''};
 input.onchange=async()=>{
  const files=[...input.files];if(!files.length)return;const rev=++request;selected=[];preview.replaceChildren();status.textContent=tx('Leyendo archivos…','Reading files…');
  try{
   if(files.length>MAX_NOTES||files.reduce((sum,f)=>sum+f.size,0)>MAX_TRANSFER_BYTES)throw Error('tooLarge');
   const records=[];
   for(const file of files){
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(file.name.toLowerCase().endsWith('.json')){const transfer=parsePhotoTransfer(raw);if(transfer.backup.app!=='fabesa-notepad-note')throw Error('invalid');records.push(transfer)}
    else {if(/\.(?:html?|bin|dat|db|backup)$/i.test(file.name))throw Error('invalidText');records.push({backup:{app:'fabesa-notepad-note',version:1,note:textToNote(raw,file.name)},records:[],omitted:false})}
   }
   if(rev!==request||!status.isConnected||!dlg.open)return;
   body.value='';title.value='';selected=records;preview.replaceChildren();
   for(const transfer of records.slice(0,20)){const record=transfer.backup.note;const row=node('article','separator');row.append(node('h3','',noteName(record)),node('p','import-preview',noteContent(record).slice(0,500)));if(notePhotos(record).length)row.append(node('p','photo-count','📷 '+notePhotos(record).length+' '+tx('foto(s)','photo(s)')));if(transfer.omitted)row.append(node('p','',tx('Exportada sin fotos','Exported without photos')));preview.append(row)}
   status.textContent=tx('Listas para importar: ','Ready to import: ')+records.length;
  }catch{if(rev===request&&status.isConnected){input.value='';status.textContent=tx('Archivo incompatible, demasiado grande o no es texto UTF-8. Elegí TXT o un JSON individual de Notepad.','Unsupported file, too large or not UTF-8 text. Choose TXT or a single Notepad JSON.')}} 
 };
 const imp=btn(tx('Importar como copias','Import as copies'),async()=>{
  try{
   if(!selected.length&&input.files.length){status.textContent=tx('Esperá a que se lean los archivos.','Wait for the files to finish reading.');return}
   const transfers=selected.length?selected:[{backup:{app:'fabesa-notepad-note',version:1,note:{...textToNote(body.value),title:title.value.trim()}},records:[],omitted:false}];
   const notes=transfers.map(t=>t.backup.note);
   if(!confirm(tx('¿Agregar '+notes.length+' nota(s) sin reemplazar otras?','Add '+notes.length+' note(s) without replacing existing notes?')))return;
   photoBusy=true;imp.disabled=true;input.disabled=true;body.readOnly=true;title.readOnly=true;
   if(allPhotos(data).reduce((sum,p)=>sum+p.size,0)+transfers.flatMap(t=>t.records).reduce((sum,r)=>sum+r.photo.size,0)>MAX_PHOTO_TOTAL)throw Error('tooLarge');
   const staged=[];for(const transfer of transfers)staged.push(await remapPhotos(transfer));
   await commitPhotos(staged.flatMap(t=>t.records),()=>{if(!currentStorage())throw Error('storage');data=appendNotes(localStorage,data,staged.map(t=>t.backup.note),true);return true});
   photoBusy=false;queueReminderSync();filter.archive=false;filter.trash=false;filter.query='';filter.color='all';$('#search').value='';closeDialog();toast(tx('Notas importadas como copias.','Notes imported as copies.'))
  }catch(err){status.textContent=err.message==='storage'?storageMessage(err):tx('No se pudieron importar las notas. Revisá el contenido o el tamaño; no se cambió ningún dato.','Could not import notes. Check content or size; no data changed.')}
  finally{photoBusy=false;imp.disabled=false;input.disabled=false;body.readOnly=false;title.readOnly=false}
 },'primary');
 actions.append(imp,btn(tx('Cerrar','Close'),closeDialog));content.append(titleLabel,bodyLabel,fileLabel,preview,status,actions);
}
$('#new-note').onclick=()=>createNote();$('#new-checklist').onclick=()=>createNote(true);
$('#import-note').onclick=importDialog;$('#backups').onclick=backupDialog;$('#settings').onclick=settingsDialog;
function jumpTo(selector){const target=$(selector);target.focus({preventScroll:true});target.scrollIntoView({block:'start'});}
$('#jump-filters').onclick=()=>jumpTo('#filters-title');$('#jump-notes').onclick=()=>jumpTo('#list-title');
$('#active-notes').onclick=()=>{filter.trash=false;filter.archive=false;render()};$('#archive-notes').onclick=()=>{filter.trash=false;filter.archive=true;render()};
$('#trash-notes').onclick=()=>{filter.trash=true;filter.query='';filter.color='all';$('#search').value='';render()};$('#empty-trash').onclick=emptyTrashDialog;
$('#search').oninput=ev=>{filter.query=ev.target.value;render()};$('#sort').onchange=ev=>{filter.sort=ev.target.value;render()};
$('#view-toggle').onclick=()=>{if(persist({...data,view:data.view==='grid'?'list':'grid'}))render()};
for(const lang of ['es','en'])$('#lang-'+lang).onclick=()=>{if(persist({...data,language:lang})){const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url);render()}};
window.addEventListener('storage',ev=>{if(ev.key!==KEY)return;if(dlg.open){toast(tx('Los datos cambiaron en otra pestaña. Cerrá esta pestaña antes de seguir editando.','Data changed in another tab. Close this tab before editing further.'));loadError=true;return}try{data=read(localStorage);queueReminderSync(true);render()}catch{loadError=true;render()}});
window.addEventListener('beforeunload',ev=>{if(dirty){ev.preventDefault();ev.returnValue=''}});
// Render the saved/default language immediately, before any optional native integration.
render();
window.addEventListener('focus',refreshExpired);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshExpired()});
setInterval(()=>{refreshExpired();if(!dlg.open&&data.notes.some(n=>n.reminderAt))render()},60*1000);
async function checkReminderOpen(){
 const plugin=nativeReminderPlugin();if(!plugin||dlg.open||loadError)return;
 if(checkingReminderOpen){reminderOpenAgain=true;return}
 checkingReminderOpen=true;
 try{
  if(!pendingReminderOpen)pendingReminderOpen=(await plugin.takeOpen())?.id??null;
  if(dlg.open||!pendingReminderOpen)return;
  const note=data.notes.find(n=>n.id.toLowerCase()===pendingReminderOpen.toLowerCase());pendingReminderOpen=null;
  if(note)openEditor(note.id);else toast(tx('La nota del recordatorio ya no está disponible.','The reminder note is no longer available.'));
 }catch{}finally{checkingReminderOpen=false;if(reminderOpenAgain){reminderOpenAgain=false;setTimeout(checkReminderOpen,0)}}
}
function connectReminders(){
 const plugin=nativeReminderPlugin();if(!plugin)return;
 queueReminderSync(true);
 if(reminderListener!==plugin&&typeof plugin.addListener==='function'){
  reminderListener=plugin;try{Promise.resolve(plugin.addListener('open',()=>void checkReminderOpen())).catch(()=>{reminderListener=null})}catch{reminderListener=null}
 }
 void checkReminderOpen();
}
window.addEventListener('focus',connectReminders);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)connectReminders()});
dlg.addEventListener('close',()=>setTimeout(checkReminderOpen,0));
connectReminders();setTimeout(connectReminders,500);
// The native Capacitor plugin is absent on the website. It queues cold and
// warm Android shares until the user has reviewed and saved or discarded them.
let sharedPlugin=null;
let shareBusy=false,shareAgain=false,sharePreview=false;
function scheduleShared(){setTimeout(()=>{void pumpShared()},0)}
async function pumpShared(){
 if(!sharedPlugin)return;
 if(shareBusy){shareAgain=true;return}
 if(dlg.open)return;
 shareBusy=true;
 try{
  const item=await sharedPlugin.peek();
  if(!item?.pending||dlg.open)return;
  // Covers a WebView reload or an acknowledgement failure after a successful save.
  if(hasNoteId(data,String(item.id))){
   await sharedPlugin.acknowledge({id:item.id});shareAgain=true;return;
  }
  openSharedPreview(item);
 }catch{toast(tx('No se pudo leer la nota compartida. Volvé a compartirla.','Could not read the shared note. Share it again.'))}
 finally{shareBusy=false;if(shareAgain){shareAgain=false;scheduleShared()}}
}
function openSharedPreview(item){
 showDialog(tx('Nota compartida','Shared note'));sharePreview=true;
 const status=statusEl(),actions=node('div','actions');
 let original;
 try{original=sharedTextToNote(item)}catch{}
 let saved=false,running=false,saveButton;
 const discard=btn(tx('Cancelar','Cancel'),()=>finish());
 async function finish(){
  if(running)return;running=true;discard.disabled=true;if(saveButton)saveButton.disabled=true;
  try{await sharedPlugin.acknowledge({id:item.id});sharePreview=false;dlg.close()}
  catch{status.textContent=tx('No se pudo cerrar la recepción. Intentá de nuevo.','Could not close the shared note. Try again.')}
  finally{running=false;discard.disabled=false;if(saveButton)saveButton.disabled=saved||loadError}
 }
 if(original){
  content.append(node('p','',tx('Revisá el texto antes de guardarlo. Se agregará una nota nueva; las demás no cambiarán.','Review the text before saving. A new note will be added; existing notes are unchanged.')));
  const [titleLabel,title]=field(tx('Título (opcional)','Title (optional)'),'text',original.title);title.maxLength=MAX_TITLE;
  const [bodyLabel,body]=field(tx('Contenido','Content'),'textarea',original.body);body.maxLength=MAX_TEXT;body.rows=9;
  saveButton=btn(tx('Guardar como nota nueva','Save as new note'),async()=>{
   if(running||saved)return;
   try{
    const note=sharedTextToNote(item,title.value,body.value);
    const next=addSharedNote(data,note,true);
    if(!persist(next)){status.textContent=tx('No se pudo guardar. Tu texto sigue aquí; podés copiarlo e intentar de nuevo.','Could not save. Your text remains here; copy it or retry.');return}
    saved=true;saveButton.disabled=true;title.readOnly=true;body.readOnly=true;discard.textContent=tx('Cerrar','Close');
    status.textContent=tx('Nota guardada.','Note saved.');
    filter.archive=false;filter.trash=false;filter.query='';filter.color='all';$('#search').value='';
    await finish();toast(tx('Nota compartida guardada.','Shared note saved.'));
   }catch{status.textContent=tx('El texto está vacío, es inválido o supera el límite.','The text is empty, invalid or too large.')}
  },'primary');saveButton.disabled=loadError;
  actions.append(saveButton);content.append(titleLabel,bodyLabel);
 }else{
  content.append(node('p','',tx('No se recibió texto válido. Elegí compartir como texto; si tenés un archivo TXT, usá Importar notas.','No valid text was received. Choose share as text; for a TXT file, use Import notes.')));
 }
 actions.append(discard);content.append(status,actions);
}
dlg.addEventListener('cancel',ev=>{if(sharePreview){ev.preventDefault();toast(tx('Guardá la nota o elegí Cancelar.','Save the note or choose Cancel.'))}});
dlg.addEventListener('close',scheduleShared);
const receiver=createSharedReceiver({
 onAvailable:()=>{if(dlg.open)toast(tx('Hay una nota compartida pendiente. Cerrá esta ventana para revisarla.','A shared note is waiting. Close this window to review it.'));scheduleShared()},
 onReady:scheduleShared
});
function connectShared(){
 const plugin=receiver.connect();
 if(plugin){sharedPlugin=plugin;scheduleShared()}
}
window.addEventListener('focus',connectShared);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)connectShared()});
connectShared();
// A bounded retry covers delayed bridge injection; focus/resume can retry later.
setTimeout(connectShared,500);
if('serviceWorker' in navigator&&canUseServiceWorker())navigator.serviceWorker.register('./sw.js').catch(()=>{});
