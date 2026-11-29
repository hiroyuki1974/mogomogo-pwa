'use strict';const CACHE='mb-independent-shell-v2.1';const SHELL=['./','./index.html','./app.js','./library.js','./push.js','./style.css','./manifest.webmanifest','./icon.svg','./apple-touch-icon.png','./mogomogo-icon-192.png','./mogomogo-icon-512.png'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 try{
  const markers={'./':'v2.1｜個人学習','./index.html':'v2.1｜個人学習','./app.js':'/* mogomogo-build:v2.1 */','./style.css':'/* mogomogo-build:v2.1 */','./library.js':'/* mogomogo-build:v2.1 */','./manifest.webmanifest':'"short_name": "モゴモゴバスター"'};
  const assets=await Promise.all(SHELL.map(async p=>{
   const url=new URL(p,self.registration.scope);url.searchParams.set('build','v2.1');
   const response=await fetch(url,{cache:'reload'});
   if(!response.ok)throw Error('Release download failed: '+p);
   if(markers[p]&&!(await response.clone().text()).includes(markers[p]))throw Error('Release version mismatch: '+p);
   return [new URL(p,self.registration.scope),response];
  }));
  await Promise.all(assets.map(([url,response])=>c.put(url,response)));
  await self.skipWaiting();
 }catch(error){await caches.delete(CACHE);throw error;}
})()));self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('mb-independent-shell-')&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==self.location.origin)return;const allowed=SHELL.some(p=>new URL(p,self.registration.scope).pathname===new URL(r.url).pathname);if(!allowed)return;e.respondWith((async()=>{const c=await caches.open(CACHE);if(r.mode==='navigate'&&new URL(r.url).searchParams.has('icon')){try{const fresh=await fetch(r,{cache:'reload'});if(fresh.ok)return fresh}catch{}}return await c.match(r.mode==='navigate'?'./index.html':r,{ignoreSearch:true})||await fetch(r)})())});

self.addEventListener('push',event=>{
 let data;try{data=event.data?.json();}catch(_){}
 const n=data?.notification||{};
 event.waitUntil(self.registration.showNotification(n.title||'今日のモゴモゴバスター',{body:n.body||'タップして学習を始めましょう。',tag:'mogomogo-daily',icon:new URL('mogomogo-icon-192.png',self.registration.scope).href,data:{open:true}}));
});
self.addEventListener('notificationclick',event=>{
 if(event.notification.tag!=='mogomogo-daily')return;
 event.notification.close();
 event.waitUntil((async()=>{
  const target=new URL('./?reminder=1',self.registration.scope);
  const base=new URL(self.registration.scope);
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const client of windows){const u=new URL(client.url);if(u.origin===base.origin&&u.pathname.startsWith(base.pathname)){
   try{await client.focus();client.postMessage({type:'mogomogo:notification'});return;}catch(_){}
  }}
  await self.clients.openWindow(target.href);
 })());
});
