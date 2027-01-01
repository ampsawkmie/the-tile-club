// Results are stored in bracket order. The member occupies the first seed.
const rounds=['Quarter-final','Semi-final','Final']
const stages=[0,4,6]
function bracket(t){
 let seeds=t.draw
 return stages.map((offset,round)=>{
  const pairs=[]
  for(let i=0;i<seeds.length;i+=2){
   const names=seeds.slice(i,i+2),index=offset+i/2,result=t.results[index]
   const winner=result?names[Number(result.conceded===0||result.scores[1]>result.scores[0])]:null
   pairs.push({round,index,names,result,winner})
  }
  seeds=pairs.map(p=>p.winner)
  return pairs
 })
}
function validDraw(t){
 if(!Array.isArray(t?.draw)||t.draw.length!==8||t.draw[0]!=='AS'||new Set(t.draw).size!==8||
  !t.draw.every(n=>people.includes(n))||!Array.isArray(t.results)||![0,4,6,7].includes(t.results.length))return false
 if(!t.results.every(r=>Array.isArray(r?.scores)&&r.scores.length===2&&r.scores.every(Number.isSafeInteger)&&(r.conceded===0&&r.id||r.conceded===undefined&&r.scores[0]!==r.scores[1])))return false
 const tree=bracket(t),next=stages.indexOf(t.results.length)
 if(next>=0&&tree[next][0].names[0]!=='AS')return false
 return tree.flat().every(p=>!p.result||(p.names.includes('AS')?typeof p.result.id==='string'&&/^[a-zA-Z0-9-]{1,90}$/.test(p.result.id):!p.result.id))
}
function validGrandGame(s){
 if(!validDraw(s.grand)||!Number.isInteger(s.stage)||!rounds[s.stage]||s.names?.length!==2)return false
 const pair=bracket(s.grand)[s.stage][0]
 if(pair.names[0]!=='AS'||s.names[0]!=='AS'||pair.names[1]!==s.names[1])return false
 if(!s.end||(s.conceded==null&&s.scores[0]===s.scores[1]))return s.grand.results.length===pair.index
 return pair.result?.id===s.matchId&&pair.result.conceded===s.conceded&&pair.result.scores.every((v,i)=>s.scores[i]===v)&&
  s.grand.results.length===(pair.winner==='AS'&&s.stage<2?stages[s.stage+1]:7)
}
function simulatePair(names){
 // Twelve scoring opportunities per rival, weighted by their configured level.
 const scores=names.map(n=>{
  const level=levels[people.indexOf(n)]
  let total=0
  for(let i=0;i<12;i++){
   total+=Math.round((11+Math.random()*20)*(1+level*.13))
   if(Math.random()<.045+.015*level)total+=50
  }
  return total
 })
 if(scores[0]===scores[1])scores[Math.floor(Math.random()*2)]++
 return {scores}
}
function settleGrand(s){
 const t=s.grand
 if(!t||!s.end||(s.conceded==null&&s.scores[0]===s.scores[1])||t.results.length!==stages[s.stage])return
 for(let round=s.stage;round<3;round++){
  const pairs=bracket(t)[round]
  for(const pair of pairs)t.results.push(pair.names.includes('AS')?{scores:s.scores.slice(),id:s.matchId,conceded:s.conceded}:simulatePair(pair.names))
  if(s.conceded==null&&s.scores[0]>s.scores[1])break
 }
}
function startRound(t){
 const stage=stages.indexOf(t.results.length)
 if(stage<0)return
 const s=start(2)
 s.grand=t;s.stage=stage;s.names=bracket(t)[stage][0].names
 openGame('grand',s)
}
function titlesWon(){
 return collect().filter(r=>r.stage===2&&r.conceded==null&&r.scores[0]>r.scores[1])
}
function grandHome(){
 const s=loadGame('grand')
 $('grandStatus').textContent=!s?'Eight players · Knockout':s.grand.results.length===7?'Results & trophies':
  (s.end?'Next · ':'Resume · ')+rounds[stages.indexOf(s.grand.results.length)]
}
function grandPanel(){
 const s=loadGame('grand')
 if(s)return showDraw(s.grand)
 grandIntro()
}
function grandIntro(){
 show('Grand Championship','<div class=crest>♛</div><p>Eight players. Three knockout rounds. Win the final to earn a trophy, three laurel portraits and two exclusive board finishes.</p>'+
  '<p>Play your matches against computer rivals at their selected difficulty. The other fixtures are simulated. Ties in your matches go to a replay.</p>'+
  '<p>Your matches count toward personal records, separately from the monthly cup. Your other tables stay saved.</p>')
 action('Enter championship',()=>startRound({draw:['AS',...mix(people.slice(1))],results:[]}))
 bookButton('Opponent settings',()=>opponents())
 bookButton('Trophy cabinet',trophyRoom)
}
function showDraw(t,round=t.results.length===7?2:stages.indexOf(t.results.length),past=false){
 const tree=bracket(t),champion=tree[2][0].winner,s=loadGame('grand')
 const stage=stages.indexOf(t.results.length)
 const live=!champion&&!past
 let html=champion?'<div class=podium>'+portrait(champion)+'<strong>♛ '+clean(displayName(champion))+'</strong><small>Grand Champion</small></div>':''
 html+='<div class="row switch">'+rounds.map((r,i)=>'<button data-stage="'+i+'" class="'+(round===i?'on':'')+'">'+r+'</button>').join('')+'</div>'
 html+='<div class=bracket>'+tree[round].map(pair=>{
  const waiting=pair.names.includes(null),human=pair.names.includes('AS')
  const status=waiting?'Awaiting results':pair.result?human?'Scorecard ›':'Simulated ›':human?s?.end?'Play next ›':'Resume ›':'Simulated after your match'
  return '<button data-pair="'+pair.index+'" '+(!pair.result&&(!live||waiting||!human)?'disabled':'')+'>'+
   pair.names.map((n,i)=>'<span class="'+(n&&n===pair.winner?'won':'')+'">'+(n?portrait(n)+clean(displayName(n)):'Winner '+(2*(pair.index-stages[round])+i+1))+'<b>'+(pair.result?.scores[i]??'–')+'</b></span>').join('')+
   '<small>'+status+'</small></button>'
 }).join('')+'</div>'
 if(champion==='AS')html+='<p>Champion rewards · Laurel portraits, Midnight and Imperial boards.</p>'
 show('Grand Championship',html)
 const back=()=>showDraw(t,round,past)
 function play(){
  const current=loadGame('grand')
  if(!current||current.grand.results.length===7)return grandPanel()
  if(current.end)startRound(current.grand)
  else openGame('grand',current)
 }
 modal.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>showDraw(t,+b.dataset.stage,past))
 modal.querySelectorAll('[data-pair]').forEach(b=>b.onclick=()=>{
  const p=tree.flat()[+b.dataset.pair]
  if(!p.result){modal.close();return play()}
  const entry=p.result.id&&collect().find(r=>r.id===p.result.id)
  if(entry)return card(entry,back)
  show(rounds[round],'<h3>'+clean(displayName(p.winner))+' wins</h3><p>'+p.names.map((n,i)=>clean(displayName(n))+' '+p.result.scores[i]).join(' · ')+'</p><p>'+(p.result.id?'This scorecard is unavailable.':'Simulated using the two rivals’ difficulty levels. This result stays in the bracket.')+'</p>')
  bookButton('Back to bracket',back)
 })
 if(live)action((!s.end?'Resume ':s.stage===stage?'Replay ':'Play ')+rounds[stage],play)
 if(champion&&!past)action('New championship',grandIntro)
 bookButton('Trophy cabinet',trophyRoom)
 if(champion==='AS'){bookButton('Champion portraits',editMember);bookButton('Board collection',boardCollection)}
}
function trophyRoom(){
 const finals=collect().filter(r=>r.draw),count=titlesWon().length
 show('Trophy cabinet','<div class=crest>♛</div><h3>'+count+' Grand Championship title'+(count===1?'':'s')+'</h3><p>'+(finals.length?'Choose a tournament to revisit its bracket.':'Complete your first tournament to see its results here.')+'</p>')
 for(const r of finals){
  const winner=bracket(r.draw)[2][0].winner
  bookButton((winner==='AS'?'🏆 ':'')+stamp(r)+' · '+displayName(winner),()=>showDraw(r.draw,2,true))
 }
 bookButton('Grand Championship',grandPanel)
}
