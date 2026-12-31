// Exercise the actual service worker and backup-level contract without network access.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),scope='https://example.test/the-tile-club/',prefix='tile-club:'+scope+':'
const cachesMap=new Map([[prefix+'1.1.0',new Map()],['unrelated',new Map()]])
const caches={open:async name=>{if(!cachesMap.has(name))cachesMap.set(name,new Map());const c=cachesMap.get(name);return {put:async(k,v)=>c.set(k,v),match:async k=>c.get(k)}},keys:async()=>[...cachesMap.keys()],delete:async n=>cachesMap.delete(n)}
const handlers={}, self={registration:{scope},addEventListener:(k,fn)=>handlers[k]=fn,clients:{claim:async()=>{}},skipWaiting:async()=>{}}
let online=true,activated=false
self.skipWaiting=async()=>{activated=true}
const ctx=vm.createContext({self,caches,URL,AbortController,setTimeout,clearTimeout,fetch:async (url)=>{assert(online,'unexpected network request while offline');if(url.mode==='navigate')return new Response('install.js?v=999');const f=path.join(root,new URL(url).pathname.slice('/the-tile-club/'.length));const b=fs.readFileSync(f);return {ok:true,redirected:false,headers:{get:()=>f.endsWith('.html')?'text/html':'application/octet-stream'},clone:()=>new Response(b),bytes:b}},console})
vm.runInContext(fs.readFileSync(path.join(root,'sw.js'),'utf8'),ctx)
const fire=async (name,event={})=>{let promise;handlers[name]({...event,waitUntil:p=>promise=p,respondWith:p=>promise=p});return await promise}
;(async()=>{
 await fire('install')
 assert(activated)
 assert(cachesMap.has(prefix+'1.1.0'),'old cache must survive until activation')
 const current=cachesMap.get(prefix+'1.7.0')
 for(const f of ['enable.txt','engine/wolges_wasm.js','engine/wolges_wasm_bg.wasm','engine/club.kwg','bot.js','words.js','rules.js','dictionary.js','install.js','grand.js','lounge.js','members.js','club.js','game.js'])assert(current.has(scope+f+'?v=170'),f)
 assert(current.has(scope+'index.html'))
 for(const file of ['portraits.jpg','members.jpg','laurels.jpg','fire.m4a','piano.m4a','tile.wav','victory.wav','club.js?v=170'])assert(current.has(scope+file))
 await fire('activate')
 assert.deepEqual([...cachesMap.keys()].sort(),[prefix+'1.7.0','unrelated'].sort())
 assert.equal(await (await fire('fetch',{request:{method:'GET',mode:'navigate',url:scope}})).text(),'install.js?v=999')
 online=false
 for(const f of ['enable.txt','engine/wolges_wasm.js','engine/wolges_wasm_bg.wasm','engine/club.kwg','bot.js','game.js'])assert((await fire('fetch',{request:{method:'GET',mode:'cors',url:scope+f+'?v=170'}})).bytes.length>0)
 assert((await fire('fetch',{request:{method:'GET',mode:'navigate',url:scope}})).bytes.toString().includes('v=170'))
 const context=vm.createContext({validateBackup:()=>{},decodeGame:()=>true,console})
 vm.runInContext(fs.readFileSync(path.join(root,'install.js'),'utf8'),context)
 for(const levels of [[0,-2,-1,2],[0,-.5,0,1],[0,-2,-1,-.5,0,1,2]]){
  context.data={version:2,slot:'walnut2',games:{walnut2:{draft:{},last:'',score:0,grid:[],hand:[]}},mode:'System',levels,matches:[]}
  assert.deepEqual(vm.runInContext('validateTransfer(data).levels',context),levels)
 }
 console.log('Passed: atomic offline asset caching, offline navigation and engine assets, previous and new backup levels.')
})().catch(e=>{console.error(e);process.exit(1)})
