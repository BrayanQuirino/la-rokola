const CACHE="rokola-f38104194ed9", ASSETS=["./assets/index-BRCKzx7u.js","./assets/index-XOw3X58y.css","./icon-192.png","./icon-512.png","./index.html","./manifest.webmanifest","./pilot-sources.json"];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('rokola-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
 const scope=self.registration.scope;
 if(!e.request.url.startsWith(scope))return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match(new URL('./index.html',scope).href)));return;}
 e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});
