const $=id=>document.getElementById(id), board=$('board'), rack=$('rack'), modal=$('modal'),win=$('window')
const read=k=>{try{return localStorage.getItem(k)}catch{}}, save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}}
let mode=read('walnutTheme')||'System', media=matchMedia('(prefers-color-scheme: light)')
function theme(){document.body.classList.toggle('light',mode==='Light'||mode==='System'&&media.matches)}
theme();media.onchange=theme
function fresh(){
 let grid=Array(225).fill('')
 function word(w,i,d){for(let l of w){grid[i]=l;i+=d}}
 word('GARDEN',109,1);word('BRIDGE',49,15);word('RIVER',64,1);word('DEN',112,15);word('SUN',84,15)
 return {grid,hand:[...'STAINER'],pile:[...'ONELATIBUCRSEADOMLPYGTIEVFKWHARQ'],score:142,last:'Clara played RIVER   +18',draft:{}}
}

member=memberSettings()
applyMember()
let slot=read('clubSlot')||'walnut2',sel=null,bot=null,timer,busy=false
if(!tables.includes(slot))slot='walnut2'
function decodeGame(text,key){
 try{
  const s=expandTable(JSON.parse(text||'null'))
  const letters=a=>Array.isArray(a)&&a.every(l=>typeof l==='string'&&/^[a-zA-Z?]?$/.test(l))
  if(!s||!letters(s.grid)||s.grid.length!==225||!letters(s.hand)||s.hand.length!==7||!letters(s.pile)||!s.draft)return null
  if(s.conceded!==undefined&&(!s.end||!s.finished||!s.scores||!Number.isInteger(s.conceded)||s.conceded<0||s.conceded>=(s.shared?s.scores.length:1)))return null
  if(key==='shared'?!validShared(s):s.shared!==undefined)return null
  if(key==='grand'?!validGrandGame(s):s.grand!==undefined||s.stage!==undefined)return null
  if(key!=='walnut2'){
   const n=s.grand?2:s.shared?.length||Number(key.slice(-1))
   if(s.scores?.length!==n||!s.scores.every(Number.isFinite)||!Array.isArray(s.log)||s.others?.length!==n-1||!s.others.every(letters)||!Number.isInteger(s.turn)||s.turn<0||s.turn>=n)return null
  }
  return s
 }catch{return null}
}
function loadGame(key){
 const raw=read(key),current=decodeGame(raw,key)
 if(current)return current
 const spare=decodeGame(read(key+'.recovery'),key)
 if(raw||spare)$('saveAlert').textContent=spare?'Recovered the last saved position.':'Could not read a saved table. Other tables are available.'
 return spare
}
function persist(){
 const text=JSON.stringify(g)
 try{
  if(localStorage.getItem(slot)!==text)localStorage.setItem(slot,text)
  if(localStorage.getItem(slot+'.recovery')!==text)localStorage.setItem(slot+'.recovery',text)
 }catch{$('saveAlert').textContent='Storage unavailable. Keep this tab open to retain your progress.'}
}
for(const key of tables.slice(1)){
 const previous=loadGame(key)
 if(previous?.scores){identify(previous);save(key,JSON.stringify(previous));archive(previous)}
}
$('saveAlert').onclick=()=>{$('saveAlert').textContent=''}
let g=loadGame(slot)
if(!g){slot='walnut2';g=loadGame(slot)||fresh()}
const hand=()=>g.shared&&g.turn?g.others[g.turn-1]:g.hand
const keys=()=>Object.keys(g.draft).map(Number)
const at=i=>g.grid[i]||hand()[g.draft[i]]
const pending=()=>Object.fromEntries(keys().map(i=>[i,at(i)]))
const check=()=>assess(g.grid,pending(),true)
const blocked=()=>g.end||(!g.shared&&g.turn>0)||!$('handover').hidden
function tile(l,id){return '<span class="tile '+(id===sel?'selected ':'')+(id!=null?'new':'')+'" '+(id!=null?'data-id="'+id+'"':'')+'>'+l.toUpperCase()+'<small>'+val(l)+'</small></span>'}
function render(msg){
 if(drag)clear()
 identify(g);persist();archive(g)
 if(g.shared&&(!$('handover').hidden||!$('home').hidden))return
 $('players').innerHTML=(g.names||people).slice(0,g.scores?.length||4).map((n,i)=>'<div class="player '+(i===(g.turn||0)?'active':'')+'">'+portrait(n)+'<div class=name>'+clean(displayName(n,g))+'<b class=score>'+(g.scores||[g.score,128,156,134])[i]+'</b></div></div>').join('')
 $('bag').textContent=g.pile.length+' tiles left'
 board.innerHTML=g.grid.map((l,i)=>'<button data-cell="'+i+'" aria-label="'+String.fromCharCode(65+i%15)+(1+Math.floor(i/15))+' '+(at(i)||((i===112?'Centre star, ':'')+(labels[bonus[i]]||'empty')))+'" class="square '+(g.mark?.includes(i)?'mark ':'')+(i in bonus?'bonus m'+(bonus[i]%2?3:2):'')+'" style="--c:'+colors[bonus[i]]+'">'+(at(i)?tile(at(i),g.draft[i]):i in bonus?'<span class="premium p'+bonus[i]+'">'+(i===112?'★':codes[bonus[i]])+'</span>':'')+'</button>').join('')
 rack.innerHTML=(g.shared&&g.end?[]:hand()).map((l,i)=>'<button class=slot data-slot="'+i+'" aria-label="'+(l||'Empty')+'">'+(l&&!Object.values(g.draft).includes(i)?tile(l,i).replace('new',''): '')+'</button>').join('')
 let v=check()
 $('note').textContent=msg||(sel!=null?'Tap a square for '+hand()[sel]:keys().length?v.error||v.name+'   +'+v.points:logText(g.last,g))
 $('play').textContent=g.end?'Game options':v.points?'Play +'+v.points:'Play'
 $('turn').textContent=g.end?'Finished':g.shared?'Your turn':g.turn?(g.names||people)[g.turn]+'…':g.scores?'Your turn':'Practice'
 $('table').textContent=g.shared?'Shared ▾':g.grand?'Grand ▾':g.scores?formatName[g.scores.length]+' ▾':'Games ▾'
 for(let id of ['shuffle','recall','swap','pass','play'])$(id).disabled=!!blocked()&&!(g.end&&id==='play')
 if(v.bingo)$('note').textContent='Seven tiles · '+v.name+' +'+v.points

}
function back(id){if(hand()[id]&&hand()[id]!==hand()[id].toUpperCase())hand()[id]="?";for(let i of keys())if(g.draft[i]===id)delete g.draft[i]}
function exchange(i,j){
 ;[hand()[i],hand()[j]]=[hand()[j],hand()[i]]
 for(let k of keys())g.draft[k]=g.draft[k]===i?j:g.draft[k]===j?i:g.draft[k]
}
function move(id,t,drag){
 if(g.end)return;let c=t?.closest('[data-cell]'),s=t?.closest('[data-slot]')
 if(c){
 if(blocked())return
 let i=+c.dataset.cell
 focusCell=i
 if(g.grid[i])return render('That tile is already in play')
 if(id==null){if(i in g.draft)back(g.draft[i]);else return render('Select a rack tile first')}
 else{
 if(hand()[id]==='?'){
 show('Choose a blank','<div id=alphabet></div>')
 for(let l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'){let b=document.createElement('button');b.textContent=l;b.onclick=()=>{modal.close();hand()[id]=l.toLowerCase();move(id,c)};$('alphabet').append(b)}
 return
 }
 let prev=g.draft[i],old=keys().find(k=>g.draft[k]===id);if(old!=null)delete g.draft[old];if(prev!=null&&old==null)back(prev);if(old!=null&&prev!=null)g.draft[old]=prev;g.draft[i]=id;sound('tile');quiet()}
 }else if(s){
 let j=+s.dataset.slot
 if(id==null){if(s.firstChild)sel=j;return render()}
 if(id===j&&!drag&&!Object.values(g.draft).includes(j)){sel=null;return render()}
 if(Object.values(g.draft).includes(id))back(id)
 if(id!==j)slide(g,id,j)
 }else return
 sel=null;render()
 if(c&&id!=null)board.children[+c.dataset.cell].classList.add('landed')
}
let drag,ghost,target,focusCell=112,panFrame=0
document.addEventListener('pointerdown',e=>{
 if(e.isPrimary)suppress=0
 if(e.target.closest('#rack,#window'))quiet()
 const el=e.target.closest('[data-id]')||e.target.closest('[data-slot]')?.firstElementChild
 if(g.end||!el||!e.isPrimary||drag||e.button!==0)return
 el.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:+el.dataset.id,p:e.pointerId,el,threshold:e.pointerType==='touch'?10:5}
})
function previewSlot(slot){
 if(!slot||!drag||Object.values(g.draft).includes(drag.id))return
 const a=drag.id,b=+slot.dataset.slot
 if(a===b)return
 const step=Math.sign(b-a)
 for(let i=a+step;i!==b+step;i+=step){
   let tile=rack.children[i].firstChild
   if(tile)tile.style.transform='translateX('+(-step*(rack.children[1].offsetLeft-rack.children[0].offsetLeft))+'px)'
 }
}
function clear(){
 if(panFrame){cancelAnimationFrame(panFrame);panFrame=0}
 for(const el of rack.querySelectorAll('.tile'))el.style.transform=''
 drag?.el.classList.remove('lifted');ghost?.remove();target?.classList.remove('target');ghost=target=drag=null}
document.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.p)return
 if(!ghost&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<drag.threshold)return
 if(!ghost){ghost=drag.el.cloneNode(true);drag.el.classList.add('lifted');ghost.id='ghost';document.body.append(ghost)}
 drag.xNow=e.clientX;drag.yNow=e.clientY
 aim(e.clientX,e.clientY)
 if(!panFrame&&board.classList.contains('big'))panFrame=requestAnimationFrame(edgePan)
})
function edgePan(){
 panFrame=0
 if(!ghost||!drag)return
 const box=win.getBoundingClientRect(),x=drag.xNow,y=drag.yNow
 if(x<box.left||x>box.right||y<box.top||y>box.bottom)return
 const speed=(p,a,b)=>p<a+28?-6:p>b-28?6:0
 const dx=speed(x,box.left,box.right),dy=speed(y,box.top,box.bottom)
 if(!dx&&!dy)return
 const before=win.scrollLeft+','+win.scrollTop
 win.scrollBy(dx,dy)
 if(before!==win.scrollLeft+','+win.scrollTop){aim(x,y);panFrame=requestAnimationFrame(edgePan)}
}
// Map grid gutters to the nearest cell. Never redirect a drop on a
// committed letter to a different square. Account for scrolling and zoom.
function boardTarget(x,y){
 const view=win.getBoundingClientRect(),grid=board.getBoundingClientRect()
 if(!grid.width||!grid.height||x<view.left-4||x>view.right+4||y<view.top-4||y>view.bottom+4)return null
 const index=(p,start,size)=>Math.max(0,Math.min(14,Math.floor(15*(p-start+.5)/(size+1))))
 const visible=(p,start,end)=>Math.max(start+3,Math.min(end-3,p))
 const col=index(visible(x,view.left,view.right),grid.left,grid.width)
 const row=index(visible(y,view.top,view.bottom),grid.top,grid.height)
 return board.children[15*row+col]
}
function aim(clientX,clientY){
 const e={clientX,clientY}
 ghost.style.left=clientX+'px';ghost.style.top=clientY+'px'
 target?.classList.remove('target');target=boardTarget(clientX,clientY)
 const rect=rack.getBoundingClientRect()
 if(e.clientY>=rect.top&&e.clientY<=rect.bottom&&e.clientX>=rect.left&&e.clientX<=rect.right)
   target=rack.children[Math.min(6,Math.floor(7*(e.clientX-rect.left)/rect.width))]
 for(const el of rack.querySelectorAll('.tile'))el.style.transform=''
 const i=target?.dataset.cell
 ghost.dataset.dest=i==null?'':String.fromCharCode(65+i%15)+(1+Math.floor(i/15))+(g.grid[i]?' · Taken':i in bonus?' · '+codes[bonus[i]]:'')
 if(i!=null&&g.grid[i])target=null
 previewSlot(target?.closest('.slot'));target?.classList.add('target')
}
let suppress=0
document.addEventListener('pointerup',e=>{
 if(!drag||drag.p!==e.pointerId)return
 if(ghost){
  // Small shifts as the finger lifts should keep the highlighted square.
  const drift=Math.hypot(e.clientX-drag.xNow,e.clientY-drag.yNow)
  if(!target?.dataset.cell||drift>5)aim(e.clientX,e.clientY)
  suppress=Date.now()+350
  const id=drag.id,dest=target
  clear()
  if(!dest&&!blocked()&&!Object.values(g.draft).includes(id)){
   sel=id;render('Tap an empty square for '+hand()[id]);return
  }
  move(id,dest,true);return
 }
 clear()
})
document.addEventListener('pointercancel',clear)
document.addEventListener('lostpointercapture',e=>{if(drag?.p===e.pointerId)clear()})
document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.open&&!$('game').hidden){clear();sel=null;render()}})
$('players').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();$('players').onclick()}}
rack.onclick=board.onclick=e=>{
 if(drag||e.detail!==0&&Date.now()<=suppress)return
 const cell=e.detail&&e.currentTarget===board?boardTarget(e.clientX,e.clientY):null
 move(sel,cell||e.target)
}
$('zoom').onclick=()=>{let b=board.classList.toggle('big');$('zoom').textContent=b?'2×':'1×';$('zoom').setAttribute('aria-label',b?'Show whole board':'Zoom board')
 win.scrollLeft=b?(focusCell%15+.5)*board.offsetWidth/15-win.clientWidth/2:0
 win.scrollTop=b?(Math.floor(focusCell/15)+.5)*board.offsetHeight/15-win.clientHeight/2:0}
$('shuffle').onclick=shuffleRack
$('recall').onclick=()=>{sel=null;for(let j of Object.values(g.draft))back(j);render()}
function show(title,content){modal.innerHTML='<button class=close aria-label="Close">×</button><h2>'+title+'</h2>'+content;modal.scrollTop=0;modal.firstChild.onclick=()=>modal.close();if(!modal.open)modal.showModal()}
function action(text,fn){let b=document.createElement('button');b.className='primary wide';b.textContent=text;b.onclick=()=>{modal.close();fn()};modal.append(b)}
function recall(){for(let j of Object.values(g.draft))back(j);sel=null}
function stopOpponent(){
 quiet();$('cheer').hidden=true;$('handoffNote').textContent=''
 clearTimeout(timer);bot?.terminate();bot=null;busy=false
}
function openGame(k,data){
 stopOpponent()
 $('home').hidden=true;$('game').hidden=false;$('handover').hidden=true
 sel=null;slot=k;save('clubSlot',k);g=data
 if(g.shared&&!g.end)handover()
 focusCell=g.mark?.[0]??112;board.classList.remove('big');$('zoom').setAttribute?.('aria-label','Zoom board');$('zoom').textContent='1×';render();welcome();think()
}
const skillOptions=[[-2,'Beginner'],[-1,'Casual'],[-0.5,'Balanced'],[0,'Competitive'],[1,'Advanced'],[2,'Expert']]
const tendencies=['',
 'Plays long words to cycle through the bag.',
 'Protects open bonus squares, especially when ahead.',
 'Builds several crosswords in one turn.',
 'Saves blanks and flexible letters for a future bingo.',
 'Targets premium squares, especially triple bonuses.',
 'Plays short words to score with as few tiles as possible.',
 'Prefers measured four-tile plays with a crossing word.']
function portrait(name){
 if(name==='Lin')return laurel(0)
 if(name==='AS')return memberFace(member.face)
 if(/^P[1-4]$/.test(name))return memberFace((member.face+Number(name[1])-1)%5)
 const i=people.indexOf(name)
 if(i>=1&&i<=3)return '<span class="portrait face" style="--x:'+ [0,22.96,32.5,42][i]+'%"></span>'
 const pos={0:'left top',4:'right top',5:'left bottom',6:'right bottom'}
 return '<span class="portrait cameo" aria-hidden="true" style="--pos:'+pos[i]+'"></span>'
}
let levels
try{levels=JSON.parse(read('clubLevels11'))}catch{}
if(!Array.isArray(levels))levels=[]
levels=people.map((_,i)=>i===0?0:skillOptions.some(([k])=>levels[i]===k)?levels[i]:-.5)
function opponents(n=0){
 const count=n-1
 const label=['Opponent settings','','Choose a rival','Choose two rivals','Choose three rivals'][n]
 show(label,'<p>'+(n?'Choose who plays and set each difficulty.':'Difficulty changes apply across all tables from the next computer turn.')+'</p>'+
 people.slice(1).map((name,i)=>{
 const id=i+1
 const pick=n?'<input type="'+(n===2?'radio':'checkbox')+'" name="seat" value="'+id+'" '+(id<n?'checked':'')+'>':''
 const options=skillOptions.map(([k,text])=>'<option value="'+k+'" '+(levels[id]===k?'selected':'')+'>'+text+'</option>').join('')
 return '<section class="rival">'+portrait(name)+'<label><strong>'+pick+name+'</strong><small>'+tendencies[id]+'</small></label><select aria-label="'+name+' difficulty">'+options+'</select></section>'
 }).join('')+'<small>Beginner and Casual play simpler words. Balanced aims for about three quarters of the best score. Competitive targets points, Advanced plans ahead and Expert tests replies.</small>')
 const picked=()=>[...modal.querySelectorAll('input:checked')].map(el=>+el.value)
 action(n?'Start game':'Save settings',()=>{
 levels=[0,...Array.from(modal.querySelectorAll('select'),el=>+el.value)]
 save('clubLevels11',JSON.stringify(levels))
 if(n){
 const data=start(n);data.names=['AS',...picked().map(i=>people[i])]
 openGame('match'+n,data)
 }
 })
 const button=modal.lastChild
 button.classList.add('rivalAction')
 if(n)modal.querySelectorAll('input').forEach(el=>el.onchange=()=>{
 const remaining=count-picked().length
 button.disabled=remaining!==0
 button.textContent=remaining>0?'Choose '+remaining+' more':remaining<0?'Deselect '+(-remaining):'Start game'
 })
}
function again(){const data=start(g.scores.length);data.names=g.names;if(g.shared)data.shared=g.shared.slice();return data}
function home(){
 stopOpponent()
 $('game').hidden=true;$('home').hidden=false;$('handover').hidden=true
 if(g.shared){rack.innerHTML=board.innerHTML='';$('note').textContent=''}
 const rows=collect(),scores=rows.map(r=>r.scores[0])
 clubSummary(rows);grandHome()
 const total=scores.reduce((sum,v)=>sum+v,0)
 const best=scores.reduce((v,x)=>Math.max(v,x),-Infinity)
 $('summary').innerHTML=[[scores.length,'Games'],[total,'Your points'],[scores.length?best:'–','Best score']]
  .map(([v,label])=>'<div><strong>'+v.toLocaleString()+'</strong><small>'+label+'</small></div>').join('')
 const active=tables.slice(1).map(loadGame).filter(s=>s&&!s.end)
 const current=active.find(s=>(s.shared?'shared':s.grand?'grand':'match'+s.scores.length)===slot)||active[0]
 const resume=$('resume')
 resume.hidden=!current
 $('newGame').classList.toggle('primary',!current)
 if(current){
  const n=current.scores.length,names=current.names||people
  const turn=current.shared?clean(current.shared[current.turn])+' to play':current.turn?clean(names[current.turn])+' to play':'Your turn'
  resume.innerHTML='Resume '+(current.shared?'Pass & Play':current.grand?rounds[current.stage]:formatName[n])+'<small>'+turn+'</small><span class="lineup">'+
   current.scores.map((score,i)=>'<span>'+portrait(names[i])+clean(displayName(names[i],current))+'<b>'+score+'</b></span>').join('')+'</span>'
  resume.onclick=()=>{
   const key=current.shared?'shared':current.grand?'grand':'match'+n,saved=loadGame(key)
   if(!saved||saved.end)return home()
   openGame(key,saved)
  }
 }
 $('tables').textContent=active.length?'Tables · '+active.length+' in progress':'Tables'
 $('points').onclick=()=>book(0,'Players')
 $('league').onclick=()=>book(rows[0]?.names.length||4,'League')
 $('history').onclick=()=>book(0)
}
function chooseGame(){
 show('New game','<p>Choose a game type, then pick your rivals and their difficulty.</p>')
 for(const n of [2,3,4]){
  const k='match'+n,old=loadGame(k),name=formatName[n]
  action(name+' · '+n+' players',()=>{
   if(!old||old.end)return opponents(n)
   show('Unfinished '+name,'<p>'+old.scores.map((score,i)=>clean(displayName((old.names||people)[i]))+' '+score).join(' · ')+'</p><p>Starting a new '+name+' will replace this game. Other tables will be kept.</p>')
   action('Resume '+name,()=>openGame(k,old))
   bookButton('Set up a replacement',()=>opponents(n))
   bookButton('Other game types',chooseGame)
  })
 }
 bookButton('Grand Championship',grandPanel)
 action('Pass & Play',()=>sharedSetup())
 bookButton('Practice board',practice)
}
function practice(){openGame('walnut2',loadGame('walnut2')||fresh())}
function menu(){
 show('Tables','<p>Each table saves its own game on this device.</p>')
 for(const n of [2,3,4]){
  const k='match'+n,old=loadGame(k),title=formatName[n]+' · '+n+' players'
  action((old?old.end?'Results · ':'Resume ':'')+title,()=>{
   if(!old)return opponents(n)
   openGame(k,old)
   if(old.end)results()
  })
  if(old){
   const scores=document.createElement('small')
   scores.textContent=old.scores.map((v,i)=>displayName((old.names||people)[i])+' '+v).join(' · ')
   modal.lastChild.append(scores)
  }
 }
 bookButton('Grand Championship',grandPanel)
 sharedButton()
 bookButton('New game',chooseGame)
 bookButton('Practice board',practice)
 if($('home').hidden&&g.scores){
  bookButton('Scorecard',results)
  if(!blocked()){bookButton('Pass turn',pass);bookButton('Give up',giveUp)}
 }
 bookButton('Home',home)
}
$('grand').onclick=grandPanel
$('identity').onclick=editMember
$('finishes').onclick=boardCollection
$('gazette').onclick=()=>gazette()
$('records').onclick=()=>records()
$('sharedGame').onclick=()=>sharedSetup()
$('daily').onclick=dailyChallenge
$('awards').onclick=achievements
$('cup').onclick=championship
$('goHome').onclick=home
$('newGame').onclick=chooseGame
$('tables').onclick=menu
$('practice').onclick=practice
$('preferences').onclick=()=>$('settings').onclick()
$('book').onclick=()=>g.shared?sharedHistory():book()
$('table').onclick=menu
$('players').onclick=()=>g.scores?results():menu()
$('settings').onclick=function settings(){
 show('Game settings','Appearance<div class=row>'+['System','Light','Dark'].map(m=>'<button class="'+(m===mode?'on':'')+'">'+m+'</button>').join('')+'</div><p>'+member.finish+' · '+(g.scores?g.scores.length+' players':'Practice')+'</p><p>All tables use the same active dictionary and 50-point bingo bonus.</p>')
 modal.querySelectorAll('.row button').forEach(b=>b.onclick=()=>{mode=b.textContent;theme();save('walnutTheme',mode);settings()})
 bookButton('Table atmosphere · '+delaySeconds()+'s',loungeSettings)
 soundSettings()
 bookButton('Board collection',boardCollection)
 bookButton('Install, offline & backup',appPanel)
 bookButton('Dictionary · '+listName(),()=>listPanel())
 bookButton('Club rules',rulesHelp)
 action('Opponent settings',()=>opponents())
 action('Choose a table',menu)
 if($('home').hidden&&!g.grand){
  action(g.scores?'Restart this match':'Reset practice board',()=>{show('Start again?','<p>The current table will be reset. Other tables will be kept.</p>');action('Start again',()=>g.shared?sharedSetup(g.scores.length):g.scores?opponents(g.scores.length):openGame(slot,fresh()))})
  modal.lastChild.className='wide'
 }
}
const rulesHelp=()=>show('Club rules','<p>Tap the table name to switch games. Pass ends your turn without changing your rack. On your turn, tap the scores and choose Give up to end the match. The highest-scoring remaining player wins. Equal leaders share first place. Board scores stay unchanged. Tap the scores for the move history. Practice lets you play successive turns alone.</p><p>Drag a tile or tap it and then a square. Drag within your rack to slide a letter into place, even during computer turns. You can also tap a letter and then its destination. Tap a draft tile to return it. Tap 1× to zoom around your last square. Swipe to pan or hold a dragged tile near an edge to scroll. Tap 2× for the full board. A blank scores zero.</p><p>The centre star doubles the opening word. Cover it on your first play on an empty board. Later words must connect. The preview shows potential points. Only confirmation checks the club list. If any new word fails, all tiles return, the turn ends and you score zero. Your existing points stay intact.</p>'+labels.map((l,i)=>'<p><span class=diamond style="--c:'+colors[i]+'"></span> '+codes[i]+' · '+l+'</p>').join('')+'<p>Bonuses apply to fresh tiles only. Playing seven tiles adds 50 points after all words and multipliers.</p><p>Play ends when a rack empties with no tiles left to draw, or after two rounds of passes or exchanges. Rack values are deducted. A player who goes out receives the deductions.</p><p>'+clean(listName())+' · '+dictionary.size.toLocaleString()+' entries. '+(usingEnable?'ENABLE is an older North American word list.':privateList?.active?'Your imported list is active.':'Club English is based on SCOWL with British and Indian English additions. Tournament lists may differ.')+'  <a href="credits.txt" target="_blank">Word list credits</a></p>')
function results(){
 let top=winnersOf(g).map(id=>clean(displayName(id,g)))
 show(g.end?(top.length>1?'Tie · '+top.join(' & '):top[0]+' wins'):'Scorecard',(g.end?(concession(g)||ceremony()):'')+'<p>'+g.scores.map((s,i)=>clean(displayName((g.names||people)[i],g))+' '+s).join(' · ')+'</p>'+(g.end&&!g.shared?matchHonours(g):'')+'<div id=log>'+g.log.slice().reverse().map(line=>clean(logText(line,g))).join('<br>')+'</div>')
 if(g.end){
  if(g.grand){
   const next=stages.indexOf(g.grand.results.length)
   if(next>=0)action((g.stage===next?'Replay ':'Play ')+rounds[next],()=>startRound(g.grand))
   action('View bracket',grandPanel)
  }else{
   action('Next game',chooseGame)
   bookButton('Rematch',()=>openGame(slot,again()))
  }
  bookButton('Exit to home',home)
  modal.append($('log'))
 }
 if(g.end&&!g.shared)bookButton("Review & practise",()=>review(record(g),results))
 if(g.end)bookButton('Full scorecard & replay',()=>card(record(g),g.shared?sharedHistory:()=>book(g.scores.length)))
 if(g.shared)bookButton('Pass & Play history',sharedHistory)
 else bookButton('Scorebook',()=>book())
 if(!g.end)action('Choose a table',menu)
 if(!blocked())bookButton('Give up',giveUp)
}
function commitTurn(tiles,swap){
 const previous=g.scores.slice(),seat=g.turn
 advance(g,tiles,swap);sel=null;quiet();settleGrand(g)
 if(g.shared&&!g.end)handover()
 render();flourish(previous,seat)
 if(g.end&&(g.shared||g.scores[0]>Math.max(...g.scores.slice(1))))sound('victory')
}
function done(tiles,swap){
 commitTurn(tiles,swap)
 if(g.end)results();else think()
}
function think(){
 if(g.shared||!$('home').hidden||!g.turn||g.end||busy)return
 busy=true
 timer=setTimeout(()=>{
 function fail(){busy=false;bot?.terminate();bot=null;show('Opponent paused','<p>Your game is saved. Reconnect and try again.</p>');action('Retry',think);action('Other tables',menu)}
 try{
 bot??=newSearchWorker()
 bot.onerror=fail
 bot.onmessage=e=>{
 busy=false
 const tiles=e.data,hand=g.others[g.turn-1]
 let swap=Object.keys(tiles).length?[]:hand.map((l,i)=>i).filter(i=>hand[i]&&hand[i]!=='?').slice(0,g.pile.length)
 done(tiles,swap)
 }
 const style=people.indexOf((g.names||people)[g.turn])
 const lead=g.scores[g.turn]-Math.max(...g.scores.filter((s,i)=>i!==g.turn))
 bot.postMessage({grid:g.grid,hand:g.others[g.turn-1],options:{style,level:levels[style],bag:g.pile.length,players:g.scores.length,lead}})
 }catch{fail()}
 },delaySeconds()*1000)
}
function giveUp(){
 if(!g.scores||blocked())return
 const match=g,seat=g.turn
 const leaders=winnersOf({...g,conceded:seat})
 const names=leaders.map(id=>clean(displayName(id,g))).join(' & ')
 const who=g.shared?clean(displayName(g.names[seat],g)):'You'
 const outcome=leaders.length===1?' wins':' share first place'
 let extra=g.grand?' You will leave the championship.':''
 if(!g.grand&&!g.shared){
  const cup=championships(collect()).find(c=>c.key===seasonKey(new Date()))
  extra=cup?.games.length===cupLength?' This month’s Club Cup is complete.':leaders.length===1?' The winner gets 3 Club Cup points.':' Each leader gets 1 Club Cup point.'
 }
 show('Give up this game?','<p>'+who+' will forfeit. <strong>'+names+outcome+'.</strong>'+extra+'</p><p>Scores stay as played. Unplayed tiles won’t count. This ends the game immediately.</p>')
 action('Keep playing',()=>{})
 bookButton('Give up',()=>{
  if(g!==match||g.turn!==seat||blocked())return
  recall();quiet()
  g.conceded=seat
  g.last=(g.names||people)[seat]+' gave up'
  g.finished=Date.now();g.end=true;g.turn=0
  settleGrand(g);render();results()
 })
}
function pass(){
 if(blocked())return
 show('Pass this turn?','<p>Return any unplayed tiles to your rack and score zero for this turn.</p>')
 action('Pass turn',()=>{recall();if(g.scores)done({});else{g.last='AS passed · 0 points';render()}})
 action('Cancel',()=>{});modal.lastChild.className='wide'
}
$('pass').onclick=pass
$('play').onclick=()=>{
 if(g.end)return results()
 let v=check();sel=null;render(v.error)
 if(v.error)return
 show(v.name,'<p>Potential score · '+(v.bingo?(v.points-50)+' + 50 = ':'')+v.points+'</p><p>Confirm to check all words. An invalid play scores zero and uses this turn.</p>')
 action('Confirm move',()=>{
 const tiles=pending(),result=assess(g.grid,tiles)
 if(result.invalid){
   if(g.scores)commitTurn(tiles)
   else{recall();g.last=result.invalid+' rejected · 0 points';render()}
   show('Turn lost · 0 points','<p><strong>'+result.invalid+'</strong> is outside the active dictionary. Your tiles have returned to the rack. No points were deducted.</p>')
   const current=g
   modal.addEventListener('close',()=>{if(g===current){if(g.end)results();else think()}},{once:true})
   action(g.end?'See results':'Continue',()=>{})
   return
 }
 if(g.scores)return done(tiles)
 for(let i of keys()){let j=g.draft[i];g.grid[i]=hand()[j];hand()[j]=g.pile.shift()||''}
 g.mark=keys();g.draft={};g.score+=v.points;g.last='You played '+v.name+'   +'+v.points;render()
 })
}
$('swap').onclick=()=>{
 if(keys().length)return render('Recall your tiles before swapping')
 sel=null;render()
 let a=new Set()
 show('Exchange tiles','<p>'+(g.pile.length?'Choose tiles to exchange. This uses your turn.':'The bag is empty.')+'</p><div class=row>'+hand().map(l=>'<button>'+l+'</button>').join('')+'</div>')
 let swapButton
 modal.querySelectorAll('.row button').forEach((b,i)=>b.onclick=()=>{if(!hand()[i])return;if(a.has(i))a.delete(i);else if(a.size<g.pile.length)a.add(i);b.classList.toggle('on',a.has(i));swapButton.disabled=!a.size;swapButton.textContent='Swap '+a.size})
 action('Swap 0',()=>{if(g.scores)return done({},[...a]);for(let j of a){g.pile.push(hand()[j]);hand()[j]=g.pile.shift()}g.last='Exchanged '+a.size+' tiles';render()});swapButton=modal.lastChild;swapButton.disabled=true
 if(g.scores){action('Pass turn',pass);modal.lastChild.className='wide'}
}
$('handover').hidden=true
if(!g.shared)render()
home()
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&g.shared&&!g.end&&!$('game').hidden){
  if(modal.open)modal.close()
  handover()
 }
})
