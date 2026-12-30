// Ship a new cache name with every release. A failed install leaves the old worker active.
const prefix='tile-club:'+self.registration.scope+':',version=prefix+'1.2.0'
const files=['index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','art.png','wood.svg','credits.txt',
 ...['layout.css','install.js','game.js','dictionary.js','words.js','rules.js','bot.js','book.js','review.js','engine/wolges_wasm.js','engine/wolges_wasm_bg.wasm','engine/club.kwg'].map(f=>f+'?v=120'),'engine/LICENSE.txt']
const url=f=>new URL(f,self.registration.scope).href
const assets=new Set(files.map(url))
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version)
 await Promise.all(files.map(async file=>{
  const response=await fetch(url(file),{cache:'reload'})
  if(!response.ok||response.redirected||file!=='index.html'&&/text\/html/i.test(response.headers.get('content-type')||''))throw Error(file)
  await cache.put(url(file),response)
 }))
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==version)await caches.delete(name)
 await self.clients.claim()
})()))
self.addEventListener('message',e=>{if(e.data==='activate')e.waitUntil(self.skipWaiting())})
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
 const path=new URL(req.url).pathname
 const home=req.mode==='navigate'&&(path===new URL(url('./')).pathname||path===new URL(url('index.html')).pathname)
 const key=home?url('index.html'):req.url
 if(!assets.has(key))return
 event.respondWith(caches.open(version).then(cache=>cache.match(key)).then(r=>r||fetch(req)))
})
