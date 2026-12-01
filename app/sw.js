const V='bfit-web-4';
const CORE=['./','index.html','style.css','app.js','lib.json','manifest.webmanifest','icon-192.png','icon-512.png','../fonts/Tajawal-Regular.ttf','../fonts/Tajawal-Medium.ttf','../fonts/Tajawal-Bold.ttf'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x.startsWith('bfit-web')).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET')return;
 e.respondWith(caches.match(r).then(hit=>{
  const net=fetch(r).then(res=>{if(res.ok&&new URL(r.url).origin===location.origin){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res}).catch(()=>hit);
  return hit||net}))});
