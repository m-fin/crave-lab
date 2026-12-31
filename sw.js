// Offline support for the Crave Lab home page and its apps.
// Live weather and Bitcoin data stay on the network and are never stored here.
const CACHE = 'crave-lab-home-v1';
const PREFIX = 'crave-lab-home-';
const PRECACHE = [
  "./",
  "./index.html",
  "./ride-check/",
  "./ride-check/icon.svg",
  "./ride-check/index.html",
  "./ride-check/logic.js",
  "./ride-check/manifest.webmanifest",
  "./wear-check/",
  "./wear-check/icon.svg",
  "./wear-check/index.html",
  "./wear-check/logic.js",
  "./wear-check/manifest.webmanifest",
  "./btc-board/",
  "./btc-board/icon.svg",
  "./btc-board/index.html",
  "./btc-board/logic.js",
  "./btc-board/manifest.webmanifest",
  "./calc/",
  "./calc/config.js",
  "./calc/graph.js",
  "./calc/icon.svg",
  "./calc/index.html",
  "./calc/manifest.webmanifest",
  "./calc/parser.js",
  "./calc/stats.js",
  "./games/neon-snake/",
  "./games/neon-snake/bots.js",
  "./games/neon-snake/game.js",
  "./games/neon-snake/index.html",
  "./games/neon-snake/render.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];

function saveAll(c) {
  return c.addAll(PRECACHE.map(p => new Request(p, {cache:'reload'})));
}
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(saveAll).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(
    ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});

let repairing = null;
self.addEventListener('message', e => {
  if (e.data !== 'restore-offline-copy') return;
  if (!repairing) {
    repairing = (async () => {
      const c = await caches.open(CACHE);
      const saved = new Set((await c.keys()).map(r => r.url));
      if (PRECACHE.some(p => !saved.has(new URL(p,self.registration.scope).href))) await saveAll(c);
    })().catch(() => {}).finally(() => { repairing = null; });
  }
  e.waitUntil(repairing);
});

self.addEventListener('fetch', e => {
  const req=e.request;
  const url=new URL(req.url);
  const scope=new URL(self.registration.scope);
  if(req.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith(scope.pathname)||req.headers.has('range'))return;
  const plain=new URL(url.pathname,url.origin).href;
  if(!PRECACHE.some(p=>new URL(p,scope).href===plain))return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    try{
      const res=await fetch(req);
      if(res.ok&&res.status===200){
        e.waitUntil(c.put(plain,res.clone()));
        return res;
      }
      if(res.status>=500){
        const hit=await c.match(plain);
        if(hit)return hit;
      }
      return res;
    }catch(err){
      const hit=(await c.match(plain))||(await caches.match(plain,{ignoreSearch:true}));
      return hit||Response.error();
    }
  })());
});
