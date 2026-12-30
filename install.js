const tables=['walnut2','match2','match3','match4']
function fullBackup(){
 const games={}
 for(const key of tables){
  const state=key===slot?g:loadGame(key)
  if(state)games[key]=state
 }
 return {version:2,savedAt:Date.now(),matches:collect(),games,slot,mode,levels}
}
function validateTransfer(data){
 if(data.version===1){validateBackup(data);return data}
 if(data.version!==2||!tables.includes(data.slot)||!data.games?.[data.slot]||
 !['Light','Dark','System'].includes(data.mode)||!Array.isArray(data.levels)||data.levels.length!==4||
 !data.levels.every(n=>[-2,-1,-0.5,0,1,2].includes(n)))throw Error()
 validateBackup({version:1,matches:data.matches})
 for(const [k,s] of Object.entries(data.games)){
  if(!tables.includes(k)||!decodeGame(JSON.stringify(s),k)||typeof s.last!=='string'||typeof s.draft!=='object'||
   Array.isArray(s.draft)||new Set(Object.values(s.draft)).size!==Object.keys(s.draft).length||
   !Object.entries(s.draft).every(([i,j])=>/^(0|[1-9]\d*)$/.test(i)&&+i<225&&!s.grid[i]&&Number.isInteger(j)&&s.hand[j]))throw Error()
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
  (conflicts.length?'<p>Unfinished games will be replaced at these tables: '+conflicts.map(k=>formatName[k.slice(-1)]).join(', ')+'.</p>':'')+'<p id=restoreError role=status></p>')
  bookButton('Cancel',appPanel)
  bookButton('Back up this device first',()=>{modal.showModal();exportAll()})
  bookButton('Restore and reopen',()=>{
   try{restoreTransfer(data)}catch{modal.showModal();$('restoreError').textContent='Could not save the backup. Check available storage.';return}
   clearTimeout(timer);bot?.terminate();location.reload()
  })
 }catch{if($('transferError'))$('transferError').textContent='Choose a valid Tile Club JSON backup. No changes made.'}
}
let registration,installPrompt,reloading=false
function refreshOffline(){
 const status=document.getElementById('offlineState')
 if(!status)return
 const active=registration?.active?.state==='activated'
 status.textContent=registration?.waiting?'An update is ready. Your game is saved between turns.':active?'Ready offline on this device.':registration?.installing?'Downloading the board, dictionary and opponents…':'Offline copy unavailable. Reconnect and check again.'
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
 show('The Tile Club','<p>Walnut · Version 1.2</p><div id=offlineState role=status></div><button class=wide id=updateApp></button>'+
 (installed?'':installPrompt?'<button id=installNow class="primary wide">Install app</button>':'<p>On iPhone or iPad, open this page in Safari, tap Share, then Add to Home Screen. Open the app once while online.</p>')+
 '<h3>Move your games</h3><p>Save your scorebook, boards, racks, draft tiles and settings. Restore the file inside the installed app. Import your private dictionary separately.</p>'+
 '<button class="primary wide" id=fullExport>Save full backup</button><button class=wide id=fullImport>Restore backup</button><input hidden type=file id=transferFile accept=".json,application/json"><p id=transferError role=status></p>')
 refreshOffline()
 $('fullExport').onclick=exportAll
 $('fullImport').onclick=()=>$('transferFile').click()
 $('transferFile').onchange=e=>reviewTransfer(e.target.files[0])
 if($('installNow'))$('installNow').onclick=async()=>{await installPrompt.prompt();installPrompt=null;appPanel()}
 $('updateApp').onclick=async()=>{
  if(registration?.waiting){
   persist();reloading=true;registration.waiting.postMessage('activate');return
  }
  try{
   if(!registration)await prepareOffline()
   await registration.update();refreshOffline()
   if(!registration.installing&&!registration.waiting&&$('offlineState'))$('offlineState').textContent+=' No new version found.'
  }catch{if($('offlineState'))$('offlineState').textContent='Could not check for updates. Try again online.'}
 }
 bookButton('Back to settings',()=>$('settings').onclick())
}
if(typeof window!=='undefined'){
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e})
 navigator.serviceWorker?.addEventListener('controllerchange',()=>{if(reloading)location.reload()})
 window.addEventListener('load',prepareOffline)
 setTimeout(()=>{const el=document.getElementById('launch');if(el){el.innerHTML='<strong>Still loading</strong><button class=wide>Reload The Tile Club</button>';el.lastChild.onclick=()=>location.reload()}},12000)
}
