// Local reminder helpers: a timestamp is an instant, not a timezone-dependent string.
export function localDateTimeValue(when){
 const d=new Date(when);if(!Number.isFinite(d.getTime()))return '';
 const two=n=>String(n).padStart(2,'0');
 return [String(d.getFullYear()).padStart(4,'0'),two(d.getMonth()+1),two(d.getDate())].join('-')+'T'+two(d.getHours())+':'+two(d.getMinutes());
}
export function parseLocalReminder(value,now=Date.now()){
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw Error('invalid');
 const at=new Date(value).getTime();
 if(!Number.isSafeInteger(at)||at<=now||localDateTimeValue(at)!==value)throw Error('invalid');
 return at;
}
export function reminderPlan(data){
 return {language:data.language,reminders:data.notes.filter(n=>Number.isSafeInteger(n.reminderAt)).map(n=>({id:n.id.toLowerCase(),at:n.reminderAt})).sort((a,b)=>a.id.localeCompare(b.id))};
}
export function nativeReminderPlugin(cap=globalThis.Capacitor){
 try{if(cap?.isNativePlatform?.()!==true||!cap.isPluginAvailable?.('NoteReminders'))return null;const p=cap.Plugins?.NoteReminders;return p&&typeof p.sync==='function'&&typeof p.requestNotifications==='function'&&typeof p.takeOpen==='function'?p:null}catch{return null}
}
// Keep sync operations ordered; pending snapshots coalesce but no stale write can overtake a later write.
export function createReminderSync(getSnapshot,getPlugin,onResult=()=>{}){
 let chain=Promise.resolve(),last='';
 return {queue(force=false){
  chain=chain.then(async()=>{
   const plugin=getPlugin(),snapshot=getSnapshot();if(!plugin||!snapshot)return;
   const key=JSON.stringify(snapshot);if(!force&&key===last)return;
   try{const result=await plugin.sync(snapshot);last=key;onResult(result,null)}catch(err){last='';onResult(null,err)}
  }).catch(()=>{last=''});
  return chain;
 }};
}
