// One browser-local list. The raw file, path and words never enter match records.
const clubWords=dictionary
let privateList=null, listWarning=''
function parseWords(text){
 const unique=new Set()
 let duplicates=0,lines=0
 for(const raw of text.split(/\r\n?|\n/)){
  lines++
  const word=raw.trim()
  if(!word)continue
  if(!/^[a-zA-Z]{2,15}$/.test(word))throw Error('Check line '+lines+'. Use one word per line, with 2–15 letters A–Z and no definitions.')
  const w=word.toUpperCase()
  if(unique.has(w))duplicates++
  unique.add(w)
  if(unique.size>400000)throw Error('This list exceeds 400,000 words.')
 }
 if(!unique.size)throw Error('No words found. Choose a plain-text word list.')
 return {words:[...unique].join(' '),count:unique.size,duplicates}
}
function dictionaryStorage(value){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('walnut-dictionaries',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('lists')
  request.onerror=request.onblocked=()=>reject(Error('Dictionary storage unavailable'))
  request.onsuccess=()=>{
   const db=request.result,reading=value===undefined
   const tx=db.transaction('lists',reading?'readonly':'readwrite'),store=tx.objectStore('lists')
   const op=reading?store.get('local'):value===null?store.delete('local'):store.put(value,'local')
   tx.oncomplete=()=>{db.close();resolve(op.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
let usingEnable=false,enableText
async function loadWords(data){
 if(data?.enable){
  if(!enableText){
   const response=await fetch('enable.txt?v=140')
   if(!response.ok)throw Error('ENABLE unavailable')
   const parsed=parseWords(await response.text())
   if(parsed.count!==168551)throw Error('Incomplete ENABLE list')
   enableText=parsed.words
  }
  return new Set(enableText.split(' '))
 }
 const next=data?.active?new Set(data.words.split(' ')):clubWords
 if(data?.active&&(!data.count||next.size!==data.count))throw Error('Incomplete dictionary')
 return next
}
function selectWords(data,next){
 dictionary=next
 usingEnable=!!data?.enable
 privateList=data?.words?data:null
}
function listName(){return usingEnable?'ENABLE':privateList?.active?'Imported · '+privateList.name:'Club English'}
function listPanel(message=''){
 const local=privateList,custom=local?.active
 show('Dictionary','<small>ACTIVE LIST</small><h3>'+clean(listName())+'</h3><p>'+dictionary.size.toLocaleString()+' words · All tables</p>'+
 '<p id=wordStatus role=status>'+clean(message||listWarning)+'</p>'+
 '<p>Switching lists affects future turns and reviews. Existing tiles and scores stay in place.</p>'+
 '<h3>Built-in dictionaries</h3>'+
 '<button class="wide '+(!usingEnable&&!custom?'on':'')+'" id=clubList>Club English'+(!usingEnable&&!custom?' · Active':'')+'</button>'+
 '<p class=fine>Includes British and Indian English. Uses the fast Wolges engine for stronger rivals.</p>'+
 '<button class="wide '+(usingEnable?'on':'')+'" id=enableList>ENABLE'+(usingEnable?' · Active':'')+'</button>'+
 '<p class=fine>168,551 North American word-game entries. Works offline. This older list can miss newer words and includes some offensive terms. Searches may take longer.</p>'+
 '<h3>Check a disputed word</h3><p class=fine>Open <a href="https://wordjudge.me/?logo=nassc" target="_blank" rel="noopener noreferrer">Word Judge</a> online and choose NASSC. It uses OSPD7 plus seven extra words. This check does not change your game.</p>'+
 '<h3>Private list</h3>'+
 '<p class=fine>Use a list you have permission to use. Choose a UTF-8 text file with one word per line, 2–15 letters A–Z. The app cannot verify an official edition.</p>'+
 '<input id=wordFile type=file accept=".txt,text/plain" hidden><button class="primary wide" id=pickWords>Choose word list</button>'+
 '<p class=fine>Saved only in this browser, separately from backups. Keep your original file for other devices or if browser data is cleared.</p>')
 const picker=$('wordFile'),status=$('wordStatus')
 $('clubList').disabled=!usingEnable&&!custom
 $('clubList').onclick=()=>changeList(local?{...local,active:false,enable:false}:null)
 $('enableList').disabled=usingEnable
 $('enableList').onclick=()=>changeList({...local,active:false,enable:true})
 $('pickWords').onclick=()=>picker.click()
 picker.onchange=async()=>{
  const file=picker.files[0]
  if(!file)return
  try{
   if(file.size>8000000)throw Error('Choose a file no larger than 8 MB.')
   status.textContent='Checking words…'
   const parsed=parseWords(await file.text())
   if(!status.isConnected||!modal.open)return
   const name=file.name.replace(/\.txt$/i,'').slice(0,60)||'My words'
   show('Review import','<h3>'+clean(name)+'</h3><p>'+parsed.count.toLocaleString()+' unique words · '+parsed.duplicates.toLocaleString()+' duplicates removed</p>'+
    '<p>Sample words · '+parsed.words.split(' ',5).join(' · ')+'</p>'+
    (parsed.count<10000?'<p>This is a small list. Players may run out of legal moves quickly.</p>':'')+
    '<p>This list will replace '+(local?'your saved import':'the active dictionary')+'. You can switch back to Club English at any time.</p>')
   bookButton('Import and use',()=>changeList({...parsed,name,active:true}))
   bookButton('Cancel',()=>listPanel())
  }catch(e){status.textContent=e.message}
 }
 if(local){
  if(!custom)bookButton('Use '+local.name,()=>changeList({...local,active:true,enable:false}))
  bookButton('Remove imported list',()=>{
   show('Remove list?','<p>Remove '+clean(local.name)+' from this browser and use Club English? You will need the file to import it again.</p>')
   bookButton('Remove list',()=>changeList(null))
   bookButton('Cancel',()=>listPanel())
  })
 }
 bookButton('Back to settings',()=>$('settings').onclick())
}
async function changeList(data){
 show('Saving dictionary','<p id=savingList>Updating this browser…</p>')
 const status=$('savingList')
 try{
  const next=await loadWords(data)
  await dictionaryStorage(data)
  selectWords(data,next)
  listWarning=''
  clearTimeout(timer);bot?.terminate();bot=null;busy=false
  if(modal.open&&status.isConnected)listPanel('Dictionary updated.')
  think()
 }catch(e){
  if(modal.open&&status.isConnected)listPanel('Could not load or save this list. Check your connection and device storage.')
 }
}
function newSearchWorker(){
 const worker=new Worker('bot.js?v=140')
 if(usingEnable||privateList?.active)worker.postMessage({wordList:usingEnable?enableText:privateList.words})
 return worker
}
async function bootClub(){
 try{const data=await dictionaryStorage();selectWords(data,await loadWords(data))}
 catch{listWarning='Could not load local words. Club English is active.'}
 const script=document.createElement('script')
 script.src='game.js?v=140'
 script.onload=()=>{document.getElementById('launch')?.remove();if(listWarning)listPanel();else autoUpdate()}
 script.onerror=()=>{document.body.textContent='Could not load The Tile Club. Reload to retry.'}
 document.body.append(script)
}
if(typeof window!=="undefined")bootClub()
