// Rival comments use only the public score, moves and completed scorecards.
const voices={
 Arthur:['A fine day for a long word.','All seven! I take my hat off to you.','A splendid play. I shall need a moment.','A finish worthy of a rematch.','My compliments on a fine game.','Thank you for a most enjoyable contest.'],
 Clara:['I’ve got my eye on the corners.','Seven letters? There goes my plan.','I was hoping you’d miss that.','A single tile could have changed that.','You found a way through my defence.','I kept just enough in reserve.'],
 Felix:['Let’s see how many words we can weave together.','A whole rack in one stroke!','That fits together beautifully.','We were neck and neck!','You stitched that win together nicely.','Everything clicked into place.'],
 Mira:['I’m saving room for a surprise.','That’s the bingo I was waiting for!','Worth every tile you spent.','What a last rack!','You made those letters count.','A little patience paid off.'],
 Hugo:['Those red squares look inviting.','Now that’s a grand entrance!','A score fit for the honours board.','What a finish! Shall we go again?','Bravo. The table is yours.','A very satisfying score indeed.'],
 Nell:['Small words. Big plans.','Seven. Nicely done.','That one counts.','Too close!','Your game. Well played.','Just enough. Good game.'],
 Lin:['A quiet opening leaves many paths.','Seven letters in perfect balance.','An elegant choice.','The smallest move tipped the balance.','There’s a lesson in that finish.','I enjoyed the way that unfolded.']
}
function welcomeLine(name,rows){
 const games=rows.filter(r=>r.names.includes(name))
 if(!games.length)return voices[name][0]
 const margins=games.map(r=>r.conceded===0?-Infinity:r.scores[0]-r.scores[r.names.indexOf(name)])
 let run=0
 while(margins[run]>0)run++
 if(run>=2)return run+' wins against me in a row. '+['','May I try to break the spell?','I’ve been taking notes.','Time for a new angle!','Let’s see what the bag holds.','Quite a run!','My turn?','A new game begins.'][people.indexOf(name)]
 if(!margins[0])return 'We tied last time. Shall we settle it?'
 if(Math.abs(margins[0])<=10)return 'Just '+Math.abs(margins[0])+' between us last time. '+voices[name][3]
 return (margins[0]>0?'You got the better of me last time. ':'Welcome back. ')+voices[name][0]
}
let remarkTimer
function quiet(){
 clearTimeout(remarkTimer)
 $('remark').hidden=true
}
function remark(name,line){
 if(read('clubTalk')==='off'||g.shared||g.end||!voices[name]||$('game').hidden)return
 quiet()
 $('remark').innerHTML=portrait(name)+'<span><b>'+name+'</b> “'+clean(line)+'”</span>'
 $('remark').hidden=false
 remarkTimer=setTimeout(quiet,4800)
}
function welcome(){
 if(!g.scores||g.shared||g.end||g.log.length||read('clubTalk')==='off')return
 const name=(g.names||people)[g.turn||1]
 remark(name,welcomeLine(name,collect()))
}
function ceremony(){
 const high=Math.max(...g.scores),seat=g.scores.indexOf(high),tie=g.scores.filter(v=>v===high).length>1
 const crown=g.stage===2&&!seat&&!tie
 const name=(g.names||people)[seat]
 let body='<div class="podium ceremony">'+(tie?'':portrait(name))+'<strong>'+(crown?'♛ Grand Champion':tie?'Shared first place':g.grand&&seat===0?'Round won':seat===0&&!g.shared?'Victory':'Best score')+' · '+high+'</strong></div>'
 if(g.last.includes('(Bingo!)'))body+='<p class=winner>★ Bingo · 50 bonus points</p>'
 if(!g.shared&&read('clubTalk')!=='off'){
  const rival=seat||g.scores.indexOf(Math.max(...g.scores.slice(1)),1),id=(g.names||people)[rival],margin=g.scores[0]-g.scores[rival]
  const line=voices[id]?.[Math.abs(margin)<=10?3:margin>0?4:5]
  if(line)body+='<p class=parting>'+clean(id)+' · “'+clean(line)+'”</p>'
 }
 return body
}
function flourish(previous,seat){
 if(g.shared&&!g.end){
  $('handoffNote').textContent=g.last.includes('(Bingo!)')?'★ Bingo · 50 bonus points':''
  return
 }
 if(!g.end&&g.scores[seat]>previous[seat]){
  const bingo=g.last.includes('(Bingo!)')
  if(bingo){
   const banner=$('cheer')
   banner.hidden=false
   const cells=Array.from(board.querySelectorAll('.mark'),el=>el.getBoundingClientRect())
   const below=Math.max(...cells.map(r=>r.bottom))+10
   const above=Math.min(...cells.map(r=>r.top))-banner.offsetHeight-10
   const limit=window.innerHeight-banner.offsetHeight-8
   banner.style.top=Math.max(8,Math.min(limit,below<=limit?below:above))+'px'
   clearTimeout(cheerTimer);cheerTimer=setTimeout(()=>{$('cheer').hidden=true},2600)
  }
  if(!seat&&!g.shared&&(bingo||g.scores[0]-previous[0]>=35)){
   const rival=(g.names||people)[g.turn]
   remark(rival,voices[rival][bingo?1:2])
   if(bingo&&$('remark').getBoundingClientRect().bottom>parseFloat($('cheer').style.top))quiet()
  }
 }
 if(typeof requestAnimationFrame!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const start=performance.now()
 const scores=$('players').querySelectorAll('.score'),final=g.scores.slice()
 function frame(now){
  const t=Math.min(1,Math.max(0,(now-start)/550))
  scores.forEach((el,i)=>{if(el.isConnected)el.textContent=Math.round(previous[i]+(final[i]-previous[i])*(1-(1-t)**3))})
  if(t<1)requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
let cheerTimer
function shuffleRack(){
 sel=null
 const slots=hand().map((l,i)=>i).filter(i=>hand()[i]&&!Object.values(g.draft).includes(i))
 const order=hand().map((_,i)=>i)
 for(let j=slots.length-1;j>0;j--){
  const a=slots[j],b=slots[Math.floor(Math.random()*(j+1))]
  exchange(a,b);[order[a],order[b]]=[order[b],order[a]]
 }
 render()
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 for(const i of slots){
  const el=rack.children[i]
  el.firstChild?.animate?.([{transform:'translateX('+(rack.children[order[i]].offsetLeft-el.offsetLeft)+'px)'},{transform:'translateX(0)'}],{duration:300,easing:'ease-out'})
 }
}
const delays=[1,5,10,15,30]
function delaySeconds(){
 const n=Number(read('clubDelay'))
 return delays.includes(n)?n:15
}
function loungeSettings(){
 const talk=read('clubTalk')!=='off'
 show('Table atmosphere','<p>Pause before each computer move</p><div class="row switch">'+delays.map(n=>'<button data-wait="'+n+'" class="'+(n===delaySeconds()?'on':'')+'">'+n+'s</button>').join('')+'</div><p>Changes apply from the next turn. The search itself can take longer.</p>')
 modal.querySelectorAll('[data-wait]').forEach(b=>b.onclick=()=>{save('clubDelay',b.dataset.wait);loungeSettings()})
 bookButton('Rival comments · '+(talk?'On':'Off'),()=>{save('clubTalk',talk?'off':'on');quiet();loungeSettings()})
 for(const [key,label] of [['piano','Piano'],['fire','Fireplace']]){
  const on=read(key)==='on'
  bookButton(label+' · '+(on?'On':'Off'),()=>{save(key,on?'off':'on');prepareAudio();syncLounge();loungeSettings()})
 }
 bookButton('Back to settings',()=>$('settings').onclick())
}
const loops=new Map()
function syncLounge(){
 for(const key of ['piano','fire']){
  const playing=loops.get(key)
  if(document.hidden||read(key)!=='on'){
   playing?.stop?.();loops.delete(key);continue
  }
  if(!clubAudio||playing)continue
  const pending={}
  loops.set(key,pending)
  effects[key]??=fetch(key+'.m4a').then(r=>r.arrayBuffer()).then(b=>clubAudio.decodeAudioData(b))
  effects[key].then(buffer=>{
   if(loops.get(key)!==pending)return
   const source=clubAudio.createBufferSource(),gain=clubAudio.createGain()
   source.buffer=buffer;source.loop=true;gain.gain.value=key==='piano'?0.36:1.65
   source.connect(gain).connect(clubAudio.destination)
   source.start();loops.set(key,source)
  }).catch(()=>{
   loops.delete(key);delete effects[key];save(key,'off')
   $('saveAlert').textContent='Could not play '+key+' on this device.'
  })
 }
}
document.addEventListener('visibilitychange',syncLounge)
