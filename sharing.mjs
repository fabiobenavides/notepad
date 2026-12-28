const native=()=>globalThis.Capacitor?.isNativePlatform?.()===true;
export function canShareText(){return native()?globalThis.Capacitor.isPluginAvailable('Share'):typeof navigator.share==='function'}
export async function copyText(text,field){
 try{await navigator.clipboard.writeText(text);return true}catch{}
 field.focus();field.select();try{return document.execCommand('copy')}catch{return false}
}
export async function shareText(text,title){
 if(native())return globalThis.Capacitor.Plugins.Share.share({text,title});
 if(navigator.share)return navigator.share({text,title});
 throw Error('shareUnavailable');
}
export async function shareFile(content,filename,mime,title){
 if(native()){
  const cap=globalThis.Capacitor;
  if(!cap.isPluginAvailable('Filesystem')||!cap.isPluginAvailable('Share'))throw Error('shareUnavailable');
  const file=await cap.Plugins.Filesystem.writeFile({path:filename,data:content,directory:'CACHE',encoding:'utf8'});
  return cap.Plugins.Share.share({title,files:[file.uri]});
 }
 const url=URL.createObjectURL(new Blob([content],{type:mime})),a=document.createElement('a');
 a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
