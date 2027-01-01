// Stable seat IDs keep past scores attached to the player after a rename.
const finishes=['Walnut','Mahogany','Rosewood','Ivory','Midnight','Imperial']
const memberDefault={name:'AS',title:'Club member',face:0,finish:'Walnut'}
const shortName=s=>typeof s==='string'&&/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .’'-]{0,11}$/u.test(s)&&s.trim()===s
function validMember(m){
 return !!m&&shortName(m.name)&&!people.slice(1,7).some(n=>n.toLowerCase()===m.name.toLowerCase())&&
  typeof m.title==='string'&&m.title.length<=32&&Number.isInteger(m.face)&&m.face>=0&&m.face<=7&&finishes.includes(m.finish)
}
function memberSettings(){
 try{const m=JSON.parse(read('clubMember'));if(validMember(m))return m}catch{}
 return {...memberDefault}
}
let member
function displayName(id,r){
 if(r?.shared)return r.shared[r.names.indexOf(id)]||id
 return id==='AS'?member.name:id==='Lin'&&member.name.toLowerCase()==='lin'?'Lin (club)':id
}
function logText(text,r){
 return text.replace(/^(AS|P[1-4])(?= )/,id=>displayName(id,r)).replace(/ · (AS|P[1-4]) collects the total$/,(_,id)=>' · '+displayName(id,r)+' collects the total')
}
function laurel(i){
 return '<span class="portrait cameo laurel" style="--pos:'+['left top','right top','left bottom','right bottom'][i]+'" aria-hidden=true></span>'
}
function memberFace(i){
 if(i>=5)return laurel(i-4)
 return '<span aria-hidden="true" class="portrait cameo '+(i?'memberFace':'')+'" style="--pos:'+['left top','left top','right top','left bottom','right bottom'][i]+'"></span>'
}
function applyMember(){
 $('game').setAttribute?.('data-finish',member.finish)
 $('identity').innerHTML=memberFace(member.face)+'<span><b>'+clean(member.name)+'</b><small>'+clean(member.title)+'</small></span><span>Edit profile ›</span>'
 $('finishes').textContent=member.finish+' board'
}
function editMember(){
 let face=member.face
 const champion=titlesWon().length>0
 show('Your profile','<label>Display name<input class=field id=memberName maxlength=12 value="'+clean(member.name)+'"></label>'+
  '<label>Personal title<input class=field id=memberTitle maxlength=32 value="'+clean(member.title)+'"></label>'+
  '<p>Choose a portrait</p><div class=faceChoices>'+(champion?[0,1,2,3,4,5,6,7]:[0,1,2,3,4]).map(i=>'<button aria-label="Portrait '+(i+1)+'" aria-pressed="'+(i===face)+'">'+memberFace(i)+'</button>').join('')+'</div>'+
  '<p id=memberMessage role=status>'+(champion?'Champion portraits unlocked.':'Win the Grand Championship for three laurel portraits.')+'</p><button id=saveMember class="primary wide">Save profile</button>')
 const choices=modal.querySelectorAll('.faceChoices button')
 choices.forEach((b,i)=>b.onclick=()=>{face=i;choices.forEach(x=>x.setAttribute('aria-pressed',x===b))})
 $('saveMember').onclick=()=>{
  const next={...member,face,name:$('memberName').value.trim(),title:$('memberTitle').value.trim()||'Club member'}
  if(!validMember(next)||(next.name.toLowerCase()==='lin'&&member.name.toLowerCase()!=='lin'))return $('memberMessage').textContent='Choose a unique name up to 12 characters, starting with a letter or number. Rival names are reserved.'
  member=next;save('clubMember',JSON.stringify(member));applyMember();modal.close();home()
 }
}
function boardCollection(){
 const games=collect().length,solved=Object.keys(dailyRecord()).length
 const reward=titlesWon().length?'':'Win the Grand Championship'
 const locks=['','',games>=1?'':'Finish one club match',solved>=3?'':'Solve three daily puzzles',reward,reward]
 show('Board collection','<p>Choose a finish for all your tables. Each has a light and a dark version.</p>'+finishes.map((name,i)=>
  '<button class="finish wide" data-finish="'+name+'" aria-pressed="'+(name===member.finish)+'" '+(locks[i]&&member.finish!==name?'disabled':'')+'><span></span><b>'+name+'</b><small>'+(name===member.finish?'Selected':locks[i]||'Select')+'</small></button>').join(''))
 modal.querySelectorAll('.finish').forEach((b,i)=>b.onclick=()=>{
  member.finish=finishes[i];save('clubMember',JSON.stringify(member));applyMember();boardCollection()
 })
}

// Shared matches have independent racks, saves and scorecards.
function validShared(s){
 return Array.isArray(s.shared)&&s.shared.length>=2&&s.shared.length<=4&&s.shared.length===s.scores?.length&&
  s.shared.every(shortName)&&new Set(s.shared.map(x=>x.toLowerCase())).size===s.shared.length&&
  Array.isArray(s.names)&&s.names.length===s.shared.length&&s.names.every((x,i)=>x==='P'+(i+1))
}
function sharedSetup(n=2){
 const old=loadGame('shared')
 show('Pass & Play','<p>Share this device. Each player reveals their rack in turn. These matches have separate scorecards and stay out of club standings.</p>'+
  '<div class=row>'+[2,3,4].map(i=>'<button data-seats="'+i+'" class="'+(n===i?'on':'')+'">'+i+' players</button>').join('')+'</div>'+
  [0,1,2,3].map(i=>'<input class="field guest" maxlength=12 aria-label="Player '+(i+1)+'" value="'+clean(old?.shared[i]||(i?'Player '+(i+1):member.name))+'" '+(i>=n?'hidden':'')+'>').join('')+
  '<p id=guestNote role=status>'+(old&&!old.end?'Starting replaces the unfinished Pass & Play game.':'Choose different names, up to 12 characters.')+'</p><button class="primary wide" id=startShared>'+(old&&!old.end?'Replace shared game':'Start Pass & Play')+'</button>')
 const inputs=[...modal.querySelectorAll('.guest')]
 const buttons=modal.querySelectorAll('[data-seats]')
 buttons.forEach(b=>b.onclick=()=>{
  n=+b.dataset.seats
  buttons.forEach(x=>x.classList.toggle('on',x===b))
  inputs.forEach((x,i)=>x.hidden=i>=n)
 })
 $('startShared').onclick=()=>{
  const data=start(n)
  data.shared=inputs.slice(0,n).map(x=>x.value.trim())
  data.names=data.shared.map((_,i)=>'P'+(i+1))
  if(!validShared(data))return $('guestNote').textContent='Use distinct names starting with a letter or number.'
  modal.close();openGame('shared',data)
 }
 if(old&&!old.end)bookButton('Resume shared game',()=>openGame('shared',old))
 bookButton('Pass & Play history',sharedHistory)
}
function sharedHistory(){
 const rows=collect(true)
 show('Pass & Play history',rows.length?'':'<p>Finish a shared game to see its scorecard here.</p>')
 for(const r of rows)bookButton(stamp(r)+' · '+r.shared.map((name,i)=>name+' '+r.scores[i]).join(' · '),()=>card(r,sharedHistory))
 bookButton('Set up Pass & Play',()=>sharedSetup())
}
function handover(){
 if(drag)clear()
 sel=null
 $('game').hidden=true
 rack.innerHTML=board.innerHTML=''
 $('note').textContent=''
 $('handover').hidden=false
 $('recipient').textContent=g.shared[g.turn]
 $('reveal').onclick=()=>{
  $('handover').hidden=true
  $('game').hidden=false
  render()
 }
 $('leaveShared').onclick=home
}
function sharedButton(){
 const old=loadGame('shared')
 if(old)bookButton((old.end?'Results':'Resume')+' · Pass & Play · '+old.shared.join(', '),()=>{
  openGame('shared',old)
  if(old.end)results()
 })
 bookButton('Pass & Play history',sharedHistory)
}

// The log contains turn totals. Reconstruct individual word values for cross plays.
function highlights(rows){
 const best={}
 function keep(key,value,label,game){
  if(!best[key]||value>best[key].value)best[key]={value,label,game}
 }
 for(const r of rows){
  const scores=r.scores.map(()=>0),moves=turns(r),grid=Array(225).fill('')
  const complete=r.moves.length===moves.length
  let deficit=0
  keep('Best score',r.scores[0],r.scores[0]+' points',r)
  for(const [i,m] of moves.entries()){
   scores[m.seat]+=m.points
   deficit=Math.max(deficit,Math.max(...scores)-scores[0])
   const added=complete?r.moves[i]:[]
   const tiles=Object.fromEntries(added.map(k=>[k,r.board[k]]))
   if(!m.seat&&m.points){
    keep('Best turn',m.points,m.text+' · '+m.points+' points',r)
    const words=m.text.split(' · ').filter(w=>/^[A-Z]{2,15}$/.test(w))
    for(const word of words)keep('Longest word',word.length,word+' · '+word.length+' letters',r)
    const lines=added.length?assess(grid,tiles,true).wordScores:null
    if(lines)for(const [word,value] of lines)keep('Highest scoring word',value,word+' · '+value+' points',r)
    else if(words.length===1){
     const value=m.points-(m.bingo?50:0)
     keep('Highest scoring word',value,words[0]+' · '+value+' points',r)
    }
   }
   for(const k of added)grid[k]=tiles[k]
  }
  const second=Math.max(...r.scores.slice(1)),margin=r.scores[0]-second
  if(r.conceded==null&&margin>0){
   keep('Closest victory',-margin,r.scores[0]+' to '+second,r)
   if(deficit)keep('Biggest comeback',deficit,'Won from '+deficit+' behind',r)
  }
 }
 return best
}
function records(){
 const rows=collect(),best=highlights(rows)
 show('Personal records',rows.length?'<p>Club matches · Tap a record for the scorecard. Word scores exclude the bingo bonus.</p>':'<p>Finish a match against a computer rival to set your first record.</p>')
 for(const [key,item] of Object.entries(best))bookButton(key+' · '+item.label,()=>card(item.game,records))
 bookButton('Head-to-head rivalries',()=>rivalries())
}
function rivalries(id){
 const rows=collect()
 id=id||rows[0]?.names[1]||people[1]
 const games=rows.filter(r=>r.names.includes(id))
 const margins=games.map(r=>r.conceded===0?-Infinity:r.scores[0]-r.scores[r.names.indexOf(id)])
 const won=margins.filter(v=>v>0).length,lost=margins.filter(v=>v<0).length
 show('Rivalries','<div class=rivalGrid>'+people.slice(1).map(n=>'<button data-rival="'+n+'" aria-pressed="'+(n===id)+'">'+portrait(n)+n+'</button>').join('')+'</div>'+
  '<h3>'+clean(member.name)+' vs '+id+'</h3><div class=metrics>'+[[won,'Won'],[games.length-won-lost,'Tied'],[lost,'Lost']].map(([n,l])=>'<div><strong>'+n+'</strong><small>'+l+'</small></div>').join('')+'</div>'+
  (games.length?'<p>Last five, newest first · '+margins.slice(0,5).map(v=>v===-Infinity?'L (forfeit)':v===0?'Tie':v>0?'W +'+v:'L '+v).join(' · ')+'</p><p>Forfeits count as losses. Other results compare final scores, including multiplayer tables.</p>':'<p>You haven’t played '+id+' yet.</p>'))
 modal.querySelectorAll('[data-rival]').forEach(b=>b.onclick=()=>rivalries(b.dataset.rival))
 for(const r of games.slice(0,5))bookButton(stamp(r)+' · '+r.scores[0]+' to '+r.scores[r.names.indexOf(id)],()=>card(r,()=>rivalries(id)))
 bookButton('Personal records',records)
}
function weekStart(date){
 const start=new Date(date)
 start.setHours(0,0,0,0)
 start.setDate(start.getDate()-(start.getDay()+6)%7)
 return start.getTime()
}
function gazette(week=weekStart(new Date())){
 const all=collect().filter(r=>r.finished),weeks=[...new Set([weekStart(new Date()),...all.map(r=>weekStart(r.finished))])].sort((a,b)=>b-a)
 const rows=all.filter(r=>weekStart(r.finished)===week),index=weeks.indexOf(week)
 const date=new Date(week).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})
 const best=highlights(rows),lead=best['Closest victory']?.game||rows[0]
 let story='<p>No results yet this week. Finish a club match to make the front page.</p>'
 if(lead){
  const top=Math.max(...lead.scores),winners=winnersOf(lead)
  const names=winners.map(n=>clean(displayName(n))).join(' and ')
  const margin=top-[...lead.scores].sort((a,b)=>b-a)[1]
  const headline=lead.conceded!=null?names+(winners.length>1?' tie':' wins')+' by forfeit':margin===0?names+' tie at '+top:margin<=10?names+' edges ahead by '+margin: names+' wins with '+top
  const wins=rows.filter(r=>r.conceded==null&&r.scores[0]>Math.max(...r.scores.slice(1))).length
  const bingos=rows.flatMap(turns).filter(m=>!m.seat&&m.bingo).length
  story='<h3>'+headline+'</h3><p>'+lead.names.map((n,i)=>clean(displayName(n))+' '+lead.scores[i]).join(' · ')+'</p>'+
   '<button class=link id=leadStory>Read the scorecard ›</button><h4>This week at the tables</h4><p>'+rows.length+' played · '+wins+' won · '+bingos+' bingos</p>'
  if(best['Best turn'])story+='<p><b>Play of the week</b><br>'+clean(best['Best turn'].label)+'</p>'
  if(best['Longest word'])story+='<p><b>Longest word</b><br>'+clean(best['Longest word'].label)+'</p>'
  if(best['Biggest comeback'])story+='<p><b>Comeback of the week</b><br>'+best['Biggest comeback'].label+'</p>'
  const previous=highlights(all.filter(r=>weekStart(r.finished)<week))
  if(previous['Best score']&&best['Best score'].value>previous['Best score'].value)story+='<p><b>New personal best</b><br>'+best['Best score'].label+'</p>'
  const finals=championships(all).filter(c=>c.winners.length&&weekStart(c.games.at(-1).finished)===week)
  for(const final of finals)story+='<p><b>'+seasonTitle(final.key)+' cup</b><br>'+final.winners.map(id=>clean(displayName(id))).join(' & ')+'</p>'
 }
 show('The Club Gazette','<article class=paper><small>WEEK OF '+date.toUpperCase()+'</small>'+story+'</article>')
 if(lead)$('leadStory').onclick=()=>card(lead,()=>gazette(week))
 if(index>0)bookButton('Newer edition',()=>gazette(weeks[index-1]))
 if(index+1<weeks.length)bookButton('Earlier edition',()=>gazette(weeks[index+1]))
 if(!lead)action('New game',chooseGame)
}
