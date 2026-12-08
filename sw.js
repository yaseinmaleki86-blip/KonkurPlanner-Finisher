'use strict';
const root=self.registration.scope;
const cacheName='konkur-finisher-demo-v1:'+root;
const url=path=>new URL(path,root).href;
const allowed=['./','./index.html','./assets/finisher.css','./assets/mark.svg','./assets/vazirmatn.woff2','./demo-finisher/modules/app.mjs','./demo-finisher/modules/indexeddb-event-store.mjs','./shared/event-store-contract.mjs'].map(url);
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(allowed.map(asset=>new Request(asset,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const requested=new URL(event.request.url);
  if(!requested.href.startsWith(root))return;
  if(event.request.mode==='navigate'&&[root,url('./index.html')].includes(requested.origin+requested.pathname)){
    event.respondWith(fetch(event.request).catch(async()=>{
      return (await caches.open(cacheName)).match(url('./index.html'));
    }));
  }else if(allowed.includes(requested.href)){
    event.respondWith((async()=>{
      const cached=await (await caches.open(cacheName)).match(event.request);
      return cached||fetch(event.request);
    })());
  }
});
