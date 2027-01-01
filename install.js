const tables=['walnut2','match2','match3','match4','shared','grand']
function fullBackup(){
 const games={}
 for(const key of tables){
  const state=key===slot?g:loadGame(key)
  if(state)games[key]=state
 }
 return {version:2,savedAt:Date.now(),matches:collect().concat(collect(true)),member,games,slot,mode,levels,lounge:{clubDelay:String(delaySeconds()),clubTalk:read("clubTalk")||"on",fire:read("fire")||"off",piano:read("piano")||"off"},daily:dailyRecord(),muted:read("clubMuted")==="yes"}
}
function validateTransfer(data){
 if(data.version===1){validateBackup(data);return data}
 if(data.lounge!==undefined&&(!data.lounge||typeof data.lounge!=='object'||Array.isArray(data.lounge)||!Object.entries(data.lounge).every(([k,v])=>k==='clubDelay'?delays.map(String).includes(v):['clubTalk','fire','piano'].includes(k)&&['on','off'].includes(v))))throw Error()
 if(data.member!==undefined&&!validMember(data.member))throw Error()
 if(data.daily!==undefined&&!validDaily(data.daily)||data.muted!==undefined&&typeof data.muted!=='boolean')throw Error()
 if(data.version!==2||!tables.includes(data.slot)||!data.games?.[data.slot]||
 !['Light','Dark','System'].includes(data.mode)||!Array.isArray(data.levels)||![4,7,8].includes(data.levels.length)||
 !data.levels.every(n=>[-2,-1,-0.5,0,1,2].includes(n)))throw Error()
 validateBackup({version:1,matches:data.matches})
 for(const [k,s] of Object.entries(data.games)){
  if(!tables.includes(k)||!decodeGame(JSON.stringify(s),k)||typeof s.last!=='string'||typeof s.draft!=='object'||
   Array.isArray(s.draft)||new Set(Object.values(s.draft)).size!==Object.keys(s.draft).length||
   !Object.entries(s.draft).every(([i,j])=>/^(0|[1-9]\d*)$/.test(i)&&+i<225&&!s.grid[i]&&Number.isInteger(j)&&(s.shared&&s.turn?s.others[s.turn-1]:s.hand)[j]))throw Error()
  if(k==='walnut2'){
   if(s.scores||s.turn||s.names||!Number.isSafeInteger(s.score))throw Error()
  }else{
   if(s.names&&s.names.length!==s.scores.length||!Number.isSafeInteger(s.dry)||s.others.some(h=>h.length!==7))throw Error()
   validateBackup({version:1,matches:[record(s)]})
   if(s.names&&!Array.isArray(s.names))throw Error()
  }
 }
 return data
}
function restoreTransfer(data){
 validateTransfer(data)
 const changes=new Map()
 for(const r of data.matches){
  const key=bookPrefix+r.id
  if(!read(key))changes.set(key,JSON.stringify(r))
 }
 if(data.version===2){
  for(const [key,state] of Object.entries(data.games)){
   const text=JSON.stringify(state)
   changes.set(key,text);changes.set(key+'.recovery',text)
  }
  for(const [k,v] of Object.entries(data.lounge||{}))changes.set(k,v)
  if(data.member)changes.set('clubMember',JSON.stringify(data.member))
  if(data.daily)changes.set('clubDaily',JSON.stringify({...data.daily,...dailyRecord()}))
  if(data.muted!==undefined)changes.set('clubMuted',data.muted?'yes':'no')
  changes.set('clubSlot',data.slot);changes.set('walnutTheme',data.mode);changes.set('clubLevels11',JSON.stringify(data.levels))
 }
 const original=new Map()
 try{
  for(const [k,v] of changes){
   const old=localStorage.getItem(k)
   localStorage.setItem(k,v);original.set(k,old)
  }
 }catch(e){
  for(const [key,old] of [...original].reverse())old===null?localStorage.removeItem(key):localStorage.setItem(key,old)
  throw e
 }
}
function exportAll(){
 const data=fullBackup()
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
 a.download='Tile-Club-Backup-'+new Date().toISOString().slice(0,10)+'.json'
 modal.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
async function reviewTransfer(file){
 if(!file)return
 try{
  const data=validateTransfer(JSON.parse(await file.text()))
  const keys=Object.keys(data.games||{})
  const conflicts=keys.filter(k=>k!=='walnut2'&&loadGame(k)&&!loadGame(k).end)
  show('Restore backup?', '<p>'+data.matches.length+' completed matches. Existing scorebook entries will be kept.</p>'+
  (data.version===2?'<p>Replace settings and '+keys.length+' saved boards, including any draft tiles.</p>':'<p>This earlier backup contains only the scorebook.</p>')+
  (conflicts.length?'<p>Unfinished games will be replaced at these tables: '+conflicts.map(k=>k==='shared'?'Pass & Play':k==='grand'?'Grand Championship':formatName[k.slice(-1)]).join(', ')+'.</p>':'')+'<p id=restoreError role=status></p>')
  bookButton('Cancel',appPanel)
  bookButton('Back up this device first',()=>{modal.showModal();exportAll()})
  bookButton('Restore and reopen',()=>{
   try{restoreTransfer(data)}catch{modal.showModal();$('restoreError').textContent='Could not save the backup. Check available storage.';return}
   clearTimeout(timer);bot?.terminate();location.reload()
  })
 }catch{if($('transferError'))$('transferError').textContent='Choose a valid Tile Club JSON backup. No changes made.'}
}
const release=171
let registration,installPrompt,reloading=false
async function liveRelease(){
   const response=await fetch('index.html?check='+Date.now(),{cache:'no-store'})
   if(!response.ok)throw Error()
   const build=Number((await response.text()).match(/install[.]js[?]v=(\d+)/)?.[1])
   if(!build)throw Error()
   return build
}
// Only reopen a saved, idle board during launch or a return to the app.
let interaction=0,checking=false
async function autoUpdate(){
 if(checking||document.hidden||navigator.onLine===false)return
 checking=true
 const before=interaction
 try{
  const build=await liveRelease()
  if(build<=release||document.hidden||before!==interaction||document.getElementById('launch'))return
  if(busy||drag||sel!=null||modal.open||Object.keys(g.draft).length)return
  if(localStorage.getItem(slot)!==JSON.stringify(g)||localStorage.getItem('clubSlot')!==slot)return
  // A stale server response must never cause a reload loop.
  if(Number(new URL(location.href).searchParams.get('v'))>=build)return
  location.replace('index.html?v='+build)
 }catch{}finally{checking=false}
}
function refreshOffline(){
 const status=document.getElementById('offlineState')
 if(!status)return
 const active=registration?.active?.state==='activated'
 status.textContent=registration?.waiting?'An update is ready. Your game is saved between turns.':active?'Automatic updates are enabled. Ready offline.':registration?.installing?'Downloading the board, dictionary and opponents…':'Automatic updates are enabled. Offline play is unavailable.'
 $('updateApp').textContent=registration?.waiting?'Apply update and reopen':'Check for updates'
}
async function prepareOffline(){
 if(!('serviceWorker' in navigator)){refreshOffline();return}
 try{
  registration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
  const monitor=()=>{registration.installing?.addEventListener('statechange',refreshOffline);refreshOffline()}
  registration.addEventListener('updatefound',monitor);monitor()
  navigator.serviceWorker.ready.then(refreshOffline)
 }catch{refreshOffline()}
}
function appPanel(){
 const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone
 show('The Tile Club','<p>'+member.finish+' · Version 1.7.1 · '+delaySeconds()+'s per opponent</p><div id=offlineState role=status></div><button class=wide id=updateApp></button>'+
 (installed?'':installPrompt?'<button id=installNow class="primary wide">Install app</button>':'<p>On iPhone or iPad, open this page in Safari, tap Share, then Add to Home Screen. Open the app once while online.</p>')+
 '<h3>Move your games</h3><p>Save your scorebook, boards, racks, draft tiles and settings. Restore the file inside the installed app. Import your private dictionary separately.</p>'+
 '<button class="primary wide" id=fullExport>Save full backup</button><button class=wide id=fullImport>Restore backup</button><input hidden type=file id=transferFile accept=".json,application/json"><p id=transferError role=status></p>')
 refreshOffline()
 $('fullExport').onclick=exportAll
 $('fullImport').onclick=()=>$('transferFile').click()
 $('transferFile').onchange=e=>reviewTransfer(e.target.files[0])
 if($('installNow'))$('installNow').onclick=async()=>{await installPrompt.prompt();installPrompt=null;appPanel()}
 const button=$('updateApp'),status=$('offlineState')
 let available=0
 button.onclick=async()=>{
  if(available||registration?.waiting){
   try{
    persist()
    if(localStorage.getItem(slot)!==JSON.stringify(g))throw Error()
   }catch{status.textContent='Could not save this game. Back up before reopening.';return}
   if(available){location.assign('index.html?v='+available);return}
   reloading=true;registration.waiting.postMessage('activate');return
  }
  button.disabled=true
  status.textContent='Checking the live game…'
  try{
   const build=await liveRelease()
   if(build>release){
    available=build
    status.textContent='A newer version is available.'
    button.textContent='Apply update and reopen'
   }else{
    refreshOffline()
    if(!registration?.waiting)status.textContent='You have the latest version. Computer players wait 15 seconds.'
   }
  }catch{
   try{
    if(registration)await registration.update()
    if(registration?.waiting||registration?.installing){refreshOffline();return}
   }catch{}
   status.textContent='Could not reach the live game. Check your connection or sign in again.'
  }finally{button.disabled=false}
 }
 bookButton('Back to settings',()=>$('settings').onclick())
}
if(typeof window!=='undefined'){
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e})
 navigator.serviceWorker?.addEventListener('controllerchange',()=>{if(reloading)location.reload()})
 for(const type of ['pointerdown','keydown'])window.addEventListener(type,()=>interaction++,true)
 window.addEventListener('load',prepareOffline)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)autoUpdate()})
 window.addEventListener('pageshow',e=>{if(e.persisted)autoUpdate()})
 setTimeout(()=>{const el=document.getElementById('launch');if(el){el.innerHTML='<strong>Still loading</strong><button class=wide>Reload The Tile Club</button>';el.lastChild.onclick=()=>location.reload()}},12000)
}
