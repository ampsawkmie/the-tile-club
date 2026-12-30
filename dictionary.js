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
function selectWords(data){
 const next=data?.active?new Set(data.words.split(' ')):clubWords
 if(data?.active&&(!data.count||next.size!==data.count))throw Error('Incomplete dictionary')
 dictionary=next
 privateList=data||null
}
function listName(){return privateList?.active?'Imported · '+privateList.name:'Club English'}
function listPanel(message=''){
 const local=privateList,custom=local?.active
 show('Dictionary','<small>ACTIVE LIST</small><h3>'+clean(listName())+'</h3><p>'+dictionary.size.toLocaleString()+' words · All tables</p>'+
 (!custom?'<p class=fine>Club English uses stricter short-word rules. CH and common abbreviations such as MPH are excluded.</p>':'')+
 '<p>Changes apply to future turns, practice and match reviews. Existing scores and tiles stay in place.</p>'+
 '<p class=fine>Use a list you have permission to use. Choose a UTF-8 text file with one word per line, 2–15 letters A–Z. The app cannot verify an official edition.</p>'+
 '<input id=wordFile type=file accept=".txt,text/plain" hidden><button class="primary wide" id=pickWords>Choose word list</button>'+
 '<p id=wordStatus role=status>'+clean(message||listWarning)+'</p>'+
 '<p class=fine>Saved only in this browser, separately from backups. Keep your original file for other devices or if browser data is cleared.</p>')
 const picker=$('wordFile'),status=$('wordStatus')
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
    '<p>This list will replace '+(local?'your saved import':'Club English as the active dictionary')+'. You can switch back to Club English at any time.</p>')
   bookButton('Import and use',()=>changeList({...parsed,name,active:true}))
   bookButton('Cancel',()=>listPanel())
  }catch(e){status.textContent=e.message}
 }
 if(local){
  bookButton(custom?'Use Club English':'Use '+local.name,()=>changeList({...local,active:!custom}))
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
  await dictionaryStorage(data)
  selectWords(data)
  listWarning=''
  clearTimeout(timer);bot?.terminate();bot=null;busy=false
  if(modal.open&&status.isConnected)listPanel('Dictionary updated.')
  think()
 }catch(e){
  if(modal.open&&status.isConnected)listPanel('Could not update the dictionary. Check browser storage and try again.')
 }
}
function newSearchWorker(){
 const worker=new Worker('bot.js?v=121')
 if(privateList?.active)worker.postMessage({wordList:privateList.words})
 return worker
}
async function bootClub(){
 try{selectWords(await dictionaryStorage())}
 catch{listWarning='Could not load local words. Club English is active.'}
 const script=document.createElement('script')
 script.src='game.js?v=121'
 script.onload=()=>{document.getElementById('launch')?.remove();if(listWarning)listPanel();else autoUpdate()}
 script.onerror=()=>{document.body.textContent='Could not load The Tile Club. Reload to retry.'}
 document.body.append(script)
}
if(typeof window!=="undefined")bootClub()
