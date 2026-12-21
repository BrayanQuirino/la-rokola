import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const root='docs';
const walk=(dir)=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
const files=walk(root).filter(f=>!f.endsWith('sw.js')&&!f.endsWith('.nojekyll'));
const hash=crypto.createHash('sha256');for(const f of files.sort()) hash.update(fs.readFileSync(f));
const paths=files.map(f=>'./'+path.relative(root,f).split(path.sep).join('/'));
const name='rokola-'+hash.digest('hex').slice(0,12);
fs.writeFileSync(path.join(root,'sw.js'),`const CACHE=${JSON.stringify(name)}, ASSETS=${JSON.stringify(paths)};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('rokola-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
 const scope=self.registration.scope;
 if(!e.request.url.startsWith(scope))return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match(new URL('./index.html',scope).href)));return;}
 e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});
`);
fs.writeFileSync(path.join(root,'.nojekyll'),'');
