// The same local calendar day gives everyone the same rack, even offline.
const dayNumber=(now=new Date())=>Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000
// Keep this list and ordering stable so saved puzzles remain verifiable.
const dailyWords=`ACROBAT AIRPORT ALMANAC ANCIENT ANOTHER ANTLERS APRICOT ARCHIVE ARTWORK BALANCE BALLOON BANQUET BARGAIN BATTERY BEARING BEDROOM BICYCLE BISCUIT BLANKET BLOSSOM BOOKLET BRACKET BRIDGES BUILDER CABINET CAMPING CANDLES CAPTAIN CARAVAN CARPETS CATCHER CENTRAL CHAPTER CHARITY CHICKEN CHIMNEY CIRCUIT CLIMATE CLOSING CLOTHES COASTAL COCONUT COLLEGE COMFORT COMPASS CONCERT CONTROL COOKING COUNTRY CRYSTAL CURIOUS CURTAIN DANCING DAYTIME DIAMOND DIGITAL DOLPHIN DRAWING DREAMER DRUMMER DYNAMIC EASTERN ECLIPSE EDITION ELEGANT EMERALD EVENING EXAMPLE FACTORY FARMING FEATHER FICTION FIFTEEN FITNESS FLOWERS FORTUNE FORWARD FREEDOM FRIENDS FURNACE GALLERY GARDENS GARMENT GENERAL GIRAFFE GLASSES GLITTER GRANITE GRAVITY GREATER HAMMOCK HARVEST HEALTHY HISTORY HOLIDAY HORIZON HUNDRED ICEBERG IMAGINE IMPROVE JOURNAL JOURNEY JUSTICE KITCHEN LANTERN LIBRARY LIMITED MACHINE MAGICAL MANAGER MARKETS MEETING MESSAGE MINERAL MINUTES MIRACLE MISSING MORNING MUSICAL NATURAL NEEDLES NETWORK NUMBERS OPENING ORANGES ORCHARD OUTDOOR PAINTER PANCAKE PARENTS PASSAGE PATTERN PEACHES PENGUIN PERFECT PICTURE PILLOWS PLANETS PLAYERS POCKETS POPCORN PRESENT PRINTER PROMISE PUMPKIN QUARTER RAINBOW READING REFLECT REGULAR RELEASE REMAINS RESPECT RESPOND REVERSE ROCKETS ROLLING SAILING SCIENCE SEASONS SECRETS SERVICE SHADOWS SHELTER SILENCE SINGING SKYLINE SOLDIER SPARROW SPECIAL SPINACH SPIRITS STATION STORIES STRANGE STUDENT SUNRISE SUPPORT SURFACE SWALLOW TEACHER THEATRE THUNDER TICKETS TONIGHT TOURIST TRAFFIC TRAVELS TROUBLE UNIFORM VILLAGE VISITOR WAITING WEATHER WEEKEND WESTERN WINDOWS WINNING WITNESS WORKING WRITING`.split(' ')
function puzzle(day){
 const answer=dailyWords[(day*83)%dailyWords.length],letters=[...answer]
 let seed=day
 for(let i=6;i>0;i--){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const j=seed%(i+1)
  ;[letters[i],letters[j]]=[letters[j],letters[i]]
 }
 for(let i=0;i<7&&clubWords.has(letters.join(''));i++)letters.push(letters.shift())
 return {answer,letters}
}
function validSolution(day,word){
 return typeof word==='string'&&word.length===7&&clubWords.has(word)&&
  [...word].sort().join('')===puzzle(day).letters.sort().join('')
}
function validDaily(data){
 return !!data&&typeof data==='object'&&!Array.isArray(data)&&Object.entries(data).every(([d,w])=>/^\d{5}$/.test(d)&&validSolution(+d,w))
}
function dailyRecord(){
 try{const data=JSON.parse(read('clubDaily'));if(validDaily(data))return data}catch{}
 return {}
}
function dailyStreak(data,today){
 let d=data[today]?today:today-1,count=0
 while(data[d--])count++
 return count
}
function dailyChallenge(){
 clubSummary(collect())
 const day=dayNumber(),data=dailyRecord(),{answer,letters}=puzzle(day)
 const date=new Date().toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'long'})
 const streak=dailyStreak(data,day)
 if(data[day]){
  show('Daily challenge','<p>'+date+' · Solved</p><div class="dailyTiles">'+[...data[day]].map(l=>'<span class=tile>'+l+'</span>').join('')+'</div><h3>'+streak+' day streak</h3><p>A new puzzle arrives at local midnight.</p>')
  bookButton('Achievements',achievements)
  return
 }
 show('Daily challenge','<p>'+date+' · '+streak+' day streak</p><p>Use all seven tiles to make one Club English word. Tap letters or type. Any valid anagram counts.</p>'+
  '<div id=guess class=dailyTiles aria-live=polite></div><div id=dailyRack class=dailyTiles></div><p id=clue></p><p id=feedback role=status></p>'+
  '<div class=row><button id=hint>Hint</button><button id=undo>Undo</button><button id=resetWord>Clear</button></div><button class="primary wide" id=checkWord>Check word</button>')
 const order=[]
 let hints=0
 function draw(){
  $('guess').innerHTML=letters.map((_,i)=>i<order.length?'<span class=tile>'+letters[order[i]]+'</span>':'<span></span>').join('')
  $('dailyRack').innerHTML=letters.map((l,i)=>'<button class=tile '+(order.includes(i)?'disabled':'')+'>'+l+'</button>').join('')
  Array.from($('dailyRack').children).forEach((b,i)=>b.onclick=()=>add(i))
  $('undo').disabled=$('resetWord').disabled=!order.length
  $('checkWord').disabled=order.length!==7
 }
 function add(i){if(i<0)return;order.push(i);sound('tile');$('feedback').textContent='';draw()}
 $('hint').onclick=()=>{
  hints++
  $('clue').textContent='One answer starts with '+answer.slice(0,hints)+'…'
  $('hint').disabled=hints===4
 }
 $('undo').onclick=()=>{order.pop();$('feedback').textContent='';draw()}
 $('resetWord').onclick=()=>{order.length=0;$('feedback').textContent='';draw()}
 $('checkWord').onclick=()=>{
  if(day!==dayNumber())return dailyChallenge()
  const word=order.map(i=>letters[i]).join('')
  if(!validSolution(day,word)){$('feedback').textContent=word+' is outside Club English. Try again.';return}
  data[day]=word
  save('clubDaily',JSON.stringify(data))
  if(!dailyRecord()[day]){$('feedback').textContent='Solved! Storage is full. Your streak could not be saved.';return}
  sound('victory');dailyChallenge()
 }
 draw()
}
document.addEventListener('keydown',e=>{
 if(!modal.open||!$('dailyRack')||e.altKey||e.ctrlKey||e.metaKey)return
 const key=e.key.toUpperCase()
 let button
 if(/^[A-Z]$/.test(key))button=Array.from($('dailyRack').children).find(b=>!b.disabled&&b.textContent===key)
 if(key==='BACKSPACE')button=$('undo')
 if(key==='ENTER'&&!$('checkWord').disabled&&(e.target===document.body||e.target===modal||e.target===modal.querySelector('.close')))button=$('checkWord')
 if(button){e.preventDefault();button.click()}
})

// A cup is decided by the first six completed matches of a calendar month.
const cupLength=6
function seasonKey(date){return date.getFullYear()*12+date.getMonth()}
function seasonTitle(key){return new Date(Math.floor(key/12),key%12,1).toLocaleDateString('en-GB',{month:'long',year:'numeric'})}
function championships(rows){
 const seasons=new Map()
 for(const r of [...rows].sort((a,b)=>a.finished-b.finished||a.id.localeCompare(b.id))){
  if(!r.finished||r.stage!==undefined)continue
  const key=seasonKey(new Date(r.finished))
  if(!Number.isFinite(key))continue
  if(!seasons.has(key))seasons.set(key,[])
  const games=seasons.get(key)
  if(games.length<cupLength)games.push(r)
 }
 return [...seasons].reverse().map(([key,games])=>{
  const players=new Map()
  for(const game of games){
   const best=Math.max(...game.scores),shared=game.scores.filter(v=>v===best).length>1
   game.names.forEach((name,i)=>{
    if(!players.has(name))players.set(name,{name,played:0,wins:0,points:0})
    const p=players.get(name)
    p.played++
    if(game.scores[i]===best){p.points+=shared?1:3;if(!shared)p.wins++}
   })
  }
  const ranking=[...players.values()].sort((a,b)=>b.points-a.points||b.wins-a.wins)
  const winners=games.length===cupLength?ranking.filter(p=>p.points===ranking[0].points&&p.wins===ranking[0].wins).map(p=>p.name):[]
  return {key,games,ranking,winners}
 })
}
function championship(){
 const cups=championships(collect()),month=seasonKey(new Date()),cup=cups.find(c=>c.key===month)
 const count=cup?.games.length||0
 let body='<h3>'+seasonTitle(month)+' · '+count+' / '+cupLength+' games</h3>'+
  '<progress value="'+count+'" max="'+cupLength+'"></progress>'
 if(cup?.winners.length)body+='<h3 class=winner>🏆 '+cup.winners.map(id=>clean(displayName(id))).join(' & ')+ (cup.winners.length===1?' · Champion':' · Champions')+'</h3><p>The next cup opens next month.</p>'
 if(cup)body+='<table class=ledger><tr><th>Player</th><th>Games</th><th>Wins</th><th>Pts</th></tr>'+cup.ranking.map(p=>'<tr><td>'+clean(displayName(p.name))+'</td><td>'+p.played+'</td><td>'+p.wins+'</td><td><b>'+p.points+'</b></td></tr>').join('')+'</table>'
 body+='<p>Your first six regular computer matches each month count. Grand Championship games are separate. Earn 3 points for a win or 1 for a shared first. Outright wins break ties. Still tied? Share the trophy.</p>'
 const past=cups.filter(c=>c.key<month&&c.winners.length)
 if(past.length)body+='<h3>Trophy cabinet</h3>'+past.map(c=>'<p>🏆 '+seasonTitle(c.key)+' · '+c.winners.map(id=>clean(displayName(id))).join(' & ')+'</p>').join('')
 show('Club championship',body)
 if(!cup?.winners.length){action('New game',chooseGame);bookButton('Saved tables',menu)}
 bookButton('Match history',()=>book(0,'History',2))
}
function badges(rows,data,cups){
 let best=0,run=0,streak=0,bingos=0,wins=0
 for(const r of rows){
  best=Math.max(best,r.scores[0])
  const won=r.scores[0]>Math.max(...r.scores.slice(1))
  if(won)wins++
  run=won?run+1:0
  streak=Math.max(streak,run)
  bingos+=r.log.filter(l=>l.startsWith('AS ')&&l.includes('(Bingo!)')).length
 }
 return [
  ['First victory','Win a match outright',wins,1],
  ['High scorer','Score 300 in a match',best,300],
  ['Bingo','Play all seven tiles in one turn',bingos,1],
  ['Hat trick','Win three matches in a row',streak,3],
  ['Regular','Finish 25 matches',rows.length,25],
  ['Wordsmith','Solve seven daily challenges',Object.keys(data).length,7],
  ['Cup winner','Win or share a monthly trophy',cups.filter(c=>c.winners.includes('AS')).length,1]
 ]
}
function achievements(){
 const rows=collect(),items=badges(rows,dailyRecord(),championships(rows))
 show('Achievements','<p>Based on completed matches and daily challenges saved on this device.</p>'+items.map(([title,detail,n,goal])=>
  '<div class=badge><b class=winner>'+(n>=goal?'★':'☆')+'</b><div><strong>'+title+'</strong><small>'+detail+'</small><progress max="'+goal+'" value="'+Math.min(n,goal)+'"></progress></div><small>'+(n>=goal?'Earned':n+' / '+goal)+'</small></div>').join(''))
}
let displayedDay
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&displayedDay!==dayNumber()&&!$('home').hidden)clubSummary(collect())
})
function clubSummary(rows){
 displayedDay=dayNumber()
 const data=dailyRecord(),cups=championships(rows),items=badges(rows,data,cups)
 const cup=cups.find(c=>c.key===seasonKey(new Date()))
 $('dailyStatus').textContent=data[dayNumber()]?'Solved ✓':'Play today'
 $('awardStatus').textContent=items.filter(([, ,n,goal])=>n>=goal).length+' / '+items.length+' earned'
 $('cupStatus').textContent=cup?.winners.length?'🏆 Results':(cup?.games.length||0)+' / '+cupLength+' games'
}
function matchHonours(game){
 if(game.grand)return '<p class=winner>Grand Championship · '+rounds[game.stage]+'</p>'
 const rows=collect(),cups=championships(rows),data=dailyRecord(),prior=rows.filter(r=>r.id!==game.matchId)
 const before=badges(prior,data,championships(prior))
 const earned=badges(rows,data,cups).filter(([, ,n,goal],i)=>n>=goal&&before[i][2]<goal)
 const cup=cups.find(c=>c.games.some(r=>r.id===game.matchId))
 const lines=[]
 if(cup){
  const round=cup.games.findIndex(r=>r.id===game.matchId)+1
  lines.push(round===cupLength?'🏆 '+seasonTitle(cup.key)+' · '+cup.winners.map(id=>clean(displayName(id))).join(' & '):'Club cup · Game '+round+' of '+cupLength)
 }
 if(earned.length&&rows[0]?.id===game.matchId)lines.push('★ '+earned.map(([name])=>name).join(' · '))
 return lines.length?'<p class=winner>'+lines.join('<br>')+'</p>':''
}

// Unlock audio on a gesture so a computer's final turn can also trigger a chime.
let clubAudio
const effects={}
function prepareAudio(){
 if(typeof AudioContext==='undefined'||read('clubMuted')==='yes'&&read('fire')!=='on'&&read('piano')!=='on')return
 try{
  if(!clubAudio){
   clubAudio=new AudioContext()
   for(const name of ['tile','victory']){
    effects[name]=fetch(name+'.wav').then(r=>r.arrayBuffer()).then(bytes=>clubAudio.decodeAudioData(bytes)).catch(()=>null)
   }
  }
  syncLounge()
  if(clubAudio.state==='suspended')clubAudio.resume().catch(()=>{})
 }catch{}
}
document.addEventListener('click',prepareAudio,true)
document.addEventListener('keydown',prepareAudio,true)
async function sound(name){
 if(read('clubMuted')==='yes')return
 prepareAudio()
 const buffer=await effects[name]
 if(!buffer||read('clubMuted')==='yes'||clubAudio.state!=='running')return
 const source=clubAudio.createBufferSource(),gain=clubAudio.createGain()
 source.buffer=buffer
 gain.gain.value=name==='tile'?0.55:0.32
 source.connect(gain).connect(clubAudio.destination)
 source.start()
}
function soundSettings(){
 const muted=read('clubMuted')==='yes'
 bookButton('Sound effects · '+(muted?'Off':'On'),()=>{
  save('clubMuted',muted?'no':'yes')
  if(muted)sound('tile')
  $('settings').onclick()
 })
 modal.lastChild.setAttribute?.('aria-pressed',String(!muted))
}
