const CACHE='fabesa-notepad-v12';
const FILES=['./','./index.html','./app.mjs','./model.mjs','./attachments.mjs','./rich.mjs','./reminders.mjs','./sharing.mjs','./style.css','./manifest.webmanifest','./icon-192.png','./icon-512.png','./maskable-512.png','./apple-touch-icon.png'];
const urls=new Set(FILES.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('fabesa-notepad-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const u=new URL(event.request.url);if(u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
 const plain=new URL(u);plain.search='';plain.hash='';
 if(!urls.has(plain.href)&&event.request.mode!=='navigate')return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  try{
   const response=await fetch(event.request);
   if(response.ok&&urls.has(plain.href))await cache.put(plain.href,response.clone());
   return response;
  }catch{
   return (await cache.match(plain.href))||(event.request.mode==='navigate'&&await cache.match('./index.html'))||Response.error();
  }
 })());
});
