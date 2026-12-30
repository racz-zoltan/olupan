/* Olupan service worker – gyorsítótár: olupan-<tartalom-hash>. A buildet a tools/build.py generálja, ne szerkeszd kézzel. */
const CACHE='olupan-42fc62fa20a7';
const CORE=["/", "/index.html", "/manifest.webmanifest", "/scanner.html", "/utmutato.html", "/guide.html", "/adatvedelem.html", "/privacy.html", "/jogi-nyilatkozat.html", "/disclaimer.html", "/assets/app.css", "/assets/app.js", "/assets/apple-touch-icon.png", "/assets/argon2.js", "/assets/bemutato/izom.jpg", "/assets/bemutato/javaslat.jpg", "/assets/bemutato/kaloria.jpg", "/assets/bemutato/menu.jpg", "/assets/bemutato/offline.jpg", "/assets/bemutato/stat.jpg", "/assets/exinfo.js", "/assets/favicon.svg", "/assets/fonts/onest-400-hu.woff2", "/assets/fonts/onest-400.woff2", "/assets/fonts/onest-500-hu.woff2", "/assets/fonts/onest-500.woff2", "/assets/fonts/onest-600-hu.woff2", "/assets/fonts/onest-600.woff2", "/assets/icon-192.png", "/assets/icon-32.png", "/assets/icon-512.png", "/assets/icon-maskable-512.png", "/assets/legal.css", "/assets/legal.js", "/assets/olupan-szovedjegy-sotet-hatterre.svg", "/assets/olupan-szovedjegy-vilagos-hatterre.svg", "/assets/scanner.css", "/assets/scanner.js", "/assets/zxing-reader.js"];
/* a 3D bemutató külön gyorsítótárban: csak akkor töltődik le újra, ha maga a bemutató változott */
const C3='olu3d-e978d6447a';
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(CACHE);
  await c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('olupan-')&&k!==CACHE||k.startsWith('olu3d-')&&k!==C3)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  if(new URL(r.url).pathname.startsWith('/assets/ex3d/e978d6447a/')){e.respondWith((async()=>{const c=await caches.open(C3),h=await c.match(r);if(h)return h;const res=await fetch(r);if(res.ok)c.put(r,res.clone());return res})());return}
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    const hit=await c.match(r,{ignoreSearch:true});
    if(hit)return hit;
    /* gyorsítótárban nem szereplő oldal: előbb a hálózat; ha nincs net vagy nincs ilyen oldal, az app */
    if(r.mode==='navigate'){try{const res=await fetch(r);if(res.ok)return res}catch(err){}return await c.match('/index.html')||fetch(r)}
    const res=await fetch(r);
    if(res.ok&&/(\.wasm|pwcheck\.js|qrcode\.js|\/ocr\/[^/]+\.js)$/.test(new URL(r.url).pathname))c.put(r,res.clone()); // a vonalkód-olvasó és a címkefelismerő első használat után offline is elérhető
    return res;
  })());
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil((async()=>{
    const all=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const c of all)if('focus' in c)return c.focus();
    if(self.clients.openWindow)return self.clients.openWindow('/');
  })());
});
