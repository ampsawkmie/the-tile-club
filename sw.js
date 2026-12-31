// Ship a new cache name with every release. A failed install leaves the old worker active.
const prefix='tile-club:'+self.registration.scope+':',version=prefix+'1.7.0'
const files=['index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','art.png','portraits.jpg','members.jpg','laurels.jpg','fire.m4a','piano.m4a','tile.wav','victory.wav','wood.svg','credits.txt',
 ...['enable.txt','layout.css','install.js','grand.js','lounge.js','members.js','club.js','game.js','dictionary.js','words.js','rules.js','bot.js','book.js','review.js','engine/wolges_wasm.js','engine/wolges_wasm_bg.wasm','engine/club.kwg'].map(f=>f+'?v=170'),'engine/LICENSE.txt']
const url=f=>new URL(f,self.registration.scope).href
const assets=new Set(files.map(url))
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version)
 await Promise.all(files.map(async file=>{
  const response=await fetch(url(file),{cache:'no-store'})
  if(!response.ok||response.redirected||file!=='index.html'&&/text\/html/i.test(response.headers.get('content-type')||''))throw Error(file)
  if(file==='index.html'&&!(await response.clone().text()).includes('install.js?v=170'))throw Error('Incomplete release')
  await cache.put(url(file),response)
 }))
 await self.skipWaiting()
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
 if(home){
  event.respondWith(openBoard(req))
  return
 }
 const key=req.url
 if(!assets.has(key))return
 event.respondWith(caches.open(version).then(cache=>cache.match(key)).then(r=>r||fetch(req)))
})

async function openBoard(req){
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),4500)
 try{
  const response=await fetch(req,{cache:'no-store',signal:controller.signal})
  if(response.ok){
   const build=Number((await response.clone().text()).match(/install[.]js[?]v=(\d+)/)?.[1])
   if(build>=170)return response
  }
 }catch{}finally{clearTimeout(timer)}
 const cache=await caches.open(version)
 return await cache.match(url('index.html'))||fetch(req)
}
