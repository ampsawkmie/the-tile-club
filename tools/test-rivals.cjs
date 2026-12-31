const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const {Worker}=require('node:worker_threads')
const root=path.resolve(__dirname,'..')
const readFile=f=>fs.readFileSync(path.join(root,f),'utf8')
const ui={},saved=new Map([['clubLevels11','[0,-2,1,2]']])
const el=()=>({classList:{toggle(){},remove(){},add(){}},firstChild:{},addEventListener(){},
 append(b){this.lastChild=b},showModal(){this.open=true},close(){this.open=false},querySelectorAll(){return []}})
const ctx=vm.createContext({assert,console,clearTimeout,setTimeout:(_,ms)=>assert([15000,4800,2600].includes(ms)),
 localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)},
 document:{body:el(),getElementById:k=>ui[k]??=el(),createElement:el,addEventListener(){}},
 matchMedia:()=>({matches:false}),fetch:async url=>new Response(readFile(url.split('?')[0]))})
for(const f of ['install','words','rules','book','members','lounge','grand','club','dictionary','game'])vm.runInContext(readFile(f+'.js'),ctx)
vm.runInContext(`
 assert.equal($('home').hidden,false)
 const today=dayNumber()
 for(let day=today;day<today+dailyWords.length;day++){
  const {answer,letters}=puzzle(day)
  assert(validSolution(day,answer))
  assert(!clubWords.has(letters.join('')))
  assert(!validSolution(day,answer.slice(1)))
 }
 const daily={[today]:puzzle(today).answer,[today-1]:puzzle(today-1).answer}
 assert.equal(dailyStreak(daily,today),2)
 assert.equal(dailyStreak(daily,today+1),2)
 assert.equal(dailyStreak(daily,today+2),0)
 save('clubDaily',JSON.stringify(daily))
 save('clubMuted','yes')
 const backup=validateTransfer(fullBackup())
 assert(backup.muted)
 assert.equal(backup.daily[today],puzzle(today).answer)
 assert.throws(()=>validateTransfer({...backup,daily:{[today]:'INVALID!'}}))
 save('clubDaily','{}')
 restoreTransfer(backup)
 assert.equal(dailyRecord()[today],daily[today])
 const games=Array.from({length:7},(_,i)=>({id:String(i),finished:new Date(2026,0,i+1).getTime(),names:['AS','Nell'],scores:i<3?[300,50]:[40,80],log:['AS · FLOWERS +90 (Bingo!)']}))
 const [cup]=championships(games.slice().reverse())
 assert.equal(cup.games.length,6)
 assert.equal(cup.winners.join(),'AS,Nell')
 assert.equal(cup.ranking[0].points,9)
 assert.equal(championships(games.slice(0,5))[0].winners.length,0)
 const split=championships([...games,{...games[0],finished:new Date(2026,1,1).getTime(),scores:[90,90]}])
 assert.equal(split.length,2)
 assert.equal(split[0].ranking[0].points,1)
 assert.equal(badges(games,daily,[cup]).filter(([, ,n,goal])=>n>=goal).length,5)
 assert(validMember({...member,name:'Anne Marie',face:4}))
 assert(!validMember({...member,name:'arthur'}))
 assert.equal(weekStart(new Date(2026,1,1)),new Date(2026,0,26).getTime())
 const local=start(3)
 local.names=['P1','P2','P3'];local.shared=['Anne Marie','Ben','Cleo'];local.turn=1
 local.others[0]=[...'CATXQWE']
 openGame('shared',local)
 assert.equal($('handover').hidden,false)
 assert.equal(rack.innerHTML,'')
 assert(!busy)
 $('reveal').onclick()
 assert.equal(hand().join(''),'CATXQWE')
 const host=g.hand.join('')
 slide(g,3,4)
 assert.equal(g.hand.join(''),host)
 assert.equal(hand().join(''),'CATQXWE')
 g.draft={112:0,113:1,114:2}
 done(pending())
 assert.equal(g.scores[1],10)
 assert.equal(g.turn,2)
 assert.equal(rack.innerHTML,'')
 assert.equal($('recipient').textContent,'Cleo')
 assert.equal(again().shared.join(),local.shared.join())
 validateTransfer(fullBackup())
 assert(!decodeGame(JSON.stringify(g),'match3'))
 for(let i=0;i<6;i++){$('reveal').onclick();done({})}
 assert.equal(collect(true).length,1)
 assert.equal(collect().length,0)
 validateTransfer(fullBackup())
 const testGame=start(2)
 testGame.names=['AS','Arthur'];testGame.turn=0;testGame.hand=[...'CATXQWE'];testGame.draft={112:0,113:1,114:2}
 advance(testGame,{112:'C',113:'A',114:'T'})
 const resultsForTest=highlights([record(testGame)])
 assert.equal(resultsForTest['Highest scoring word'].value,10)
 assert.equal(resultsForTest['Longest word'].value,3)
 const cross=Array(225).fill('')
 cross[111]='A';cross[97]='I'
 const words=assess(cross,{112:'T'},true)
 assert.equal(words.wordScores.length,2)
 assert.equal(words.points,words.wordScores.reduce((v,x)=>v+x[1],0))
 home()
 assert.equal(levels.join(), '0,-2,1,2,-0.5,-0.5,-0.5,-0.5')
 const inputs=people.slice(1).map((_,i)=>({value:i+1,checked:false}))
 modal.querySelectorAll=q=>q==='select'?levels.slice(1).map(value=>({value})):q==='input'?inputs:inputs.filter(el=>el.checked)
 for(const count of [2,3,4]){
  opponents(count)
  assert.equal((modal.innerHTML.match(/name="seat"/g)||[]).length,7)
  inputs.forEach((el,i)=>el.checked=i>=3&&i<count+2)
  inputs[3].onchange()
  assert.equal(modal.lastChild.disabled,false)
  modal.lastChild.onclick()
  assert.equal(g.names.join(),['AS','Mira','Hugo','Nell'].slice(0,count).join())
  assert.equal(again().names.join(),g.names.join())
  assert.equal(loadGame(slot).names.join(),g.names.join())
  validateTransfer(fullBackup())
  const entry=record(g)
  validateBackup({version:1,matches:[entry]})
  assert.equal(stats([entry]).length,count)
  home()
  assert.equal($('resume').hidden,false)
  assert($('resume').innerHTML.includes('Resume '+formatName[count]))
  assert.equal(($('resume').innerHTML.match(/portrait /g)||[]).length,count)
  $('resume').onclick()
  assert.equal(g.matchId,entry.id)
  g.turn=0
  g.scores[0]=100
  g.dry=count*2-1
  done({})
  assert(g.end)
  assert.equal($('play').textContent,'Game options')
  home()
  assert.equal($('game').hidden,true)
  assert.equal($('resume').hidden,true)
  assert.equal(collect().length,count-1)
  assert($('summary').innerHTML.includes('Your points'))
  $('points').onclick()
  assert(modal.innerHTML.includes('Points scored'))
  assert(modal.innerHTML.includes('>'+stats(collect()).find(p=>p.name==='AS').sum+'</strong>'))
  menu()
 }
 assert.equal(delaySeconds(),15)
 assert.match(welcomeLine('Arthur',[{names:['AS','Arthur'],scores:[20,10]},{names:['AS','Arthur'],scores:[30,25]}]),/2 wins/)
 const monthly=championships(collect())[0].games.length
 const duel=loadGame('match2').matchId
 function playStage(t,margin){
  startRound(t)
  assert(validGrandGame(g))
  assert.equal(g.names[0],'AS')
  g.turn=0;g.dry=3
  g.scores=[g.hand.reduce((n,l)=>n+val(l),0)+100+margin,g.others[0].reduce((n,l)=>n+val(l),0)+100]
  done({})
  settleGrand(g)
  assert(validGrandGame(g))
  validateTransfer(fullBackup())
  return loadGame('grand').grand
 }
 let draw=playStage({draw:people.slice(),results:[]},0)
 assert.equal(draw.results.length,0)
 for(const n of [4,6,7]){
  draw=playStage(draw,10)
  assert.equal(draw.results.length,n)
 }
 assert.equal(titlesWon().length,1)
 assert.equal(bracket(draw)[2][0].winner,'AS')
 assert.equal(draw.results.filter(r=>r.id).length,3)
 assert.equal(championships(collect())[0].games.length,monthly)
 const lost=playStage({draw:people.slice(),results:[]},-10)
 assert.equal(lost.results.length,7)
 assert.equal(lost.results.filter(r=>r.id).length,1)
 assert.equal(loadGame('match2').matchId,duel)
 assert(!validDraw({...lost,results:lost.results.slice(0,4)}))
 assert(!validDraw({...lost,draw:people.map(()=>'AS')}))
 assert.equal(collect().filter(r=>r.draw).length,2)
`,ctx)
async function test(){
 const words=await vm.runInContext(`(async()=>{
  const data={words:'AT TA',name:'Test',active:false,enable:true,count:2}
  selectWords(data,await loadWords(data))
  assert.equal(dictionary.size,168551)
  assert.equal(listName(),'ENABLE')
  assert(!dictionary.has('QI'))
  assert(dictionary.has('QUIZ'))
  const imported={...privateList,active:true,enable:false}
  selectWords(imported,await loadWords(imported))
  assert.equal(dictionary.size,2)
  selectWords(null,await loadWords(null))
  assert.equal(dictionary,clubWords)
  return enableText
 })()`,ctx)
 const worker=new Worker(path.join(__dirname,'test-worker.cjs'),{workerData:{root}})
 try{
  const grid=Array(225).fill('')
  const play=(style,letters,level)=>new Promise((resolve,reject)=>{
   const error=e=>{worker.off('message',done);reject(e)}
   const done=move=>{worker.off('error',error);resolve(move)}
   worker.once('error',error);worker.once('message',done)
   worker.postMessage({grid,hand:[...letters],options:{level,style}})
  })
  const rivals=async letters=>{
   const moves=[]
   for(let i=1;i<=6;i++)moves.push(await play(i,letters,-.5))
   return moves
  }
  const first=await rivals('ZEBRAXO')
  assert(Object.keys(first[0]).length>Object.keys(first[5]).length)
  assert(Object.keys(first[4]).some(k=>vm.runInContext(k+' in bonus',ctx)&&k!=='112'))
  const second=await rivals('QATMSOE')
  assert(!Object.values(second[3]).includes('S'))
  assert(Object.values(second[3]).includes('Q'))
  worker.postMessage({wordList:words})
  const set=new Set(words.split(' '))
  for(const level of [-2,-1,-.5,0,1,2])for(const style of [4,5,6,7]){
   const m=await play(style,'QARTUIZ',level)
   assert(m[112]&&set.has(Object.values(m).join('')))
  }
  console.log('Passed: knockout progression, rival history, daily puzzles, backups, championship ties, badges, rival choices, rematches, scorebook, saves, dictionary switching and all six ENABLE levels.')
 }finally{await worker.terminate()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
