'use strict';
const CACHE='cleaning-shift-v1';
const ROOT=new URL('./',self.location).href;
const ASSETS=['./','./index.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('cleaning-shift-')&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
  // Only app-shell assets are cached. No Google requests or personal data.
  const url=new URL(event.request.url);if(event.request.mode==='navigate'){
    event.respondWith(fetch(event.request).then(response=>{if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(c=>c.put(ROOT+'index.html',copy)));}return response;}).catch(()=>caches.match(ROOT+'index.html')));return;
  }
  if(ASSETS.map(path=>new URL(path,ROOT).href).includes(url.href))event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));
});
