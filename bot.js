importScripts('words.js?v=170','rules.js?v=170')
let root
function prepareTrie(){
 root=Object.create(null)
for(const word of dictionary){let n=root;for(let k=0;k<word.length;k++){n=n[word[k]]??=Object.create(null);n.depth=Math.max(n.depth||0,word.length-k-1)};n.end=true}
}
// A worker sees the board, its own letters and public game information only.
const faces=Object.fromEntries([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l=>[l,val(l)]))
const worth=l=>faces[l]||0
const sum=r=>r.reduce((a,l)=>a+worth(l),0)
function leave(rack){
 let q=0,vowels=0
 for(let i=0;i<rack.length;i++){
  const l=rack[i]
  if('AEIOU'.includes(l))vowels++
  if(rack.indexOf(l)!==i)q-=l==='E'||l==='S'?1.2:3.4
  q+=l==='?'?23:l==='S'?7:'ER'.includes(l)?1.8:'AINT'.includes(l)?1:l==='Q'?(rack.includes('U')?-3:-10):'VWU'.includes(l)?-3:'JL'.includes(l)?-1:0
 }
 return q-2.3*Math.abs(vowels-.43*rack.length)+(rack.includes('I')&&rack.includes('N')&&rack.includes('G')?2:0)
}
function unseenTiles(grid,hand){
 const pool=bagTiles()
 for(const l of [...grid,...hand])if(l){
  const j=pool.indexOf(l===l.toLowerCase()?'?':l)
  if(j>=0)pool.splice(j,1)
 }
 return pool
}
function exposure(grid,tiles){
 let risk=0
 const seen=new Set()
 for(let key of Object.keys(tiles)){
   const i=+key
   for(let d of [-15,15,-1,1]){
     let j=i
     for(let n=1;n<=3;n++){
       j=step(j,d)
       if(j<0||grid[j]||tiles[j])break
       if(j in bonus&&!seen.has(j)){
         seen.add(j);risk+=[3,2,0.6,8][bonus[j]]/n
       }
     }
   }
 }
 return risk
}
// Both engines rank the same board features. Keep the effect bounded so
// opponents still respect their difficulty and don't sacrifice huge scores.
function styleBonus(style,grid,tiles,used,hooks,rack){
 switch(style){
  case 1:return used*1.35
  case 2:return -Math.min(10,exposure(grid,tiles)*.9)
  case 3:return Math.min(10,hooks*3)
  case 4:return Math.max(-8,Math.min(10,leave(rack)*.8))
  case 5:{
   let premium=0
   for(const i in tiles)premium+=[3,5,2,6][bonus[i]]||0
   return Math.min(10,premium)
  }
  case 6:return 1.65*(4-used)
  case 7:return 5-2*Math.abs(used-4)+Math.min(3,hooks)
  default:return 0
 }
}
function strategicValue(style,level,grid,tiles,used,hooks,rack,bag,defend){
 const bias=styleBonus(style,grid,tiles,used,hooks,rack)
 if(level===0)return .12*leave(rack)+bias
 const weight=[0,1.04,.82,.53,1.3,.55,.7,.95][style]
 let value=leave(rack)*weight*Math.min(1,bag/6)
 if(style!==2)value+=bias
 value-=exposure(grid,tiles)*defend
 if(bag<=7&&used===bag&&rack.length)value-=3
 return value
}
function search(grid,hand,opts={}){
 if(!root)prepareTrie()
 let {level=0,style=1,bag=60,lead=0,players=2,reply=false,deadline=Infinity}=opts
 const shortlist=[],raw=opts.review||reply
 const relaxed=!raw&&level<0
 const beginner=level===-2
 const late=!bag&&players===2&&!raw&&!relaxed
 // Weighted sampling keeps the choice varied and favours simpler plays.
 // Only the worker's own letters and board enter the search.
 const aim=opts.aim??(beginner?9:15)
 const temperature=opts.temperature??(beginner?3:4)
 const pool=late?unseenTiles(grid,hand):null
 const limit=late?9:3
 // Competitive searches short blank combinations, but can still play natural bingos.
 const simple=!raw&&level===0&&bag>0&&!opts.full&&hand.includes('?')
 const pressure=lead>20?1.35:lead< -25?.48:1
 let calls=0,aborted=false
 const defend=[0,.36,1.85,.08,.35,.15,.5,.8][style]*pressure*(players>2?1.15:1)

 let best=-Infinity,choice={},tiles={},empty=!grid.some(Boolean)
 for(let d of [1,15]){
 const side=16-d
 const cross=new Int16Array(225)
 let allowed=grid.map((v,i)=>{
 if(v)return null
 let pre='',post=''
 for(let j=step(i,-side);grid[j];j=step(j,-side))pre=grid[j]+pre
 for(let j=step(i,side);grid[j];j=step(j,side))post+=grid[j]
 if(!pre&&!post)return null
 cross[i]=sum([...(pre+post)])
 return new Set([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].filter(l=>dictionary.has((pre+l+post).toUpperCase())))
 })
 let distance=0
 function visit(i,node,mask,count,joined,total=0,mult=1,extra=0,hooks=0){
 if(aborted)return
 if(deadline!==Infinity&&(++calls&255)===0&&Date.now()>deadline){aborted=true;return}
 if(node.end&&!grid[i]&&joined&&count>0){
 // Prefix traversal validates the main word. Perpendicular checks above
 // validate hooks. Premiums apply to new tiles in both directions.
 const used=count
 const points=total*mult+extra+(used===7?50:0)
 let value=points
 if(relaxed){
  const distance=Math.abs(points-aim)
  const complexity=Math.max(0,used-(beginner?3:4))*2+hooks*(beginner?3:1)
  const rack=style===4?hand.filter((_,k)=>!(mask&(1<<k))):null
  const preference=bag?styleBonus(style,grid,tiles,used,hooks,rack)*(level===BALANCED?.65:.8):0
  const noise=-Math.log(-Math.log(Math.max(1e-12,Math.random())))
  value=temperature*noise-distance-complexity+preference
 }else if(!raw){
  const rack=hand.filter((_,k)=>!(mask&(1<<k)))
  if(!bag){
   value+=rack.length?-sum(rack)*(level?1.4:.6):late?2*sum(pool):30
  }else value+=strategicValue(style,level,grid,tiles,used,hooks,rack,bag,defend)
 }
 if(value>best){best=value;if(!reply)choice={...tiles}}
 if(!raw&&level===2&&(shortlist.length<limit||value>shortlist[limit-1].value)){
  const id=Object.entries(tiles).join()
  if(!shortlist.some(m=>m.id===id)){
   shortlist.push({id,value,points,tiles:{...tiles},rest:sum(hand.filter((_,k)=>!(mask&(1<<k)))),out:!bag&&used===hand.length})
   shortlist.sort((a,b)=>b.value-a.value);shortlist.length=Math.min(limit,shortlist.length)
  }
 }
 }
 if(i<0||simple&&count>=4&&!grid[i])return
 let j=step(i,d)
 if(grid[i]){let next=node[grid[i].toUpperCase()];if(next)visit(j,next,mask,count,true,total+worth(grid[i]),mult,extra,hooks);return}
 let linked=joined||!!allowed[i]||empty&&i===112
 let tried=0
 for(let k=0;k<hand.length;k++){
 if(mask&(1<<k))continue
 let l=hand[k],bit=1<<(l.charCodeAt(0)-63)
 if(tried&bit)continue
 tried|=bit
 if(l!=='?'&&!node[l])continue

 for(let a of l==='?'?Object.keys(node):l){
 if(a.length!==1||(!linked&&node[a].depth<distance-count)||allowed[i]&&!allowed[i].has(a))continue
 const b=bonus[i],wm=b===0?2:b===3?3:1,score=worth(l)*(b===1?3:b===2?2:1)
 tiles[i]=l==='?'?a.toLowerCase():a
 visit(j,node[a],mask|(1<<k),count+1,linked,total+score,mult*wm,extra+(allowed[i]?(cross[i]+score)*wm:0),hooks+(allowed[i]?1:0))
 delete tiles[i]
 }
 }
 }
 for(let i=0;i<225;i++){
 if(grid[step(i,-d)])continue
 let possible=false,left=hand.length;distance=0
 for(let j=i;j>=0;j=step(j,d)){
 if(grid[j]){possible=true;break}
 if(--left<0)break
 if(allowed[j]||empty&&j===112){possible=true;break}
 distance++
 }
 if(possible)visit(i,root,0,0,false)
 }
 }
 if(simple&&best===-Infinity)return search(grid,hand,{...opts,full:true})
 if(reply)return aborted?null:Math.max(0,best)
 if(shortlist.length>1){
 // Compare possible replies using the same hypothetical rack for each candidate.
 const unseen=pool||unseenTiles(grid,hand)
 const until=Date.now()+(late?330:210)
 const trials=unseen.length<=7?1:2
 for(let trial=0;trial<trials;trial++){
  const sample=mix(unseen).slice(0,7)
  const responses=shortlist.map(m=>{
   if(m.out)return 0
   const board=Object.assign(grid.slice(),m.tiles)
   if(late){
    // With an empty bag in a duel the unseen tiles are exactly the rival rack.
    const answer=search(board,sample,{review:true,deadline:until})
    if(Date.now()>=until)return null
    const v=assess(board,answer)
    const ends=Object.keys(answer).length===sample.length
    return (v.points||0)+(ends?2*m.rest:0)
   }
   return search(board,sample,{reply:true,deadline:until})
  })
  if(responses.includes(null))break
  shortlist.forEach((m,i)=>{
   if(late&&!m.out)m.value=m.points-responses[i]-.55*m.rest
   else m.value-=responses[i]*(style===2?.57:style===3?.24:.39)*pressure/trials
  })
  if(Date.now()>=until)break
 }
 choice=shortlist.sort((a,b)=>b.value-a.value)[0].tiles
 }
 return choice
}
// Wolges is a move generator only. The Club remains the authority on turns,
// placement, scoring, hidden racks, tile draws, and game records.
// Beginner and Casual retain their established broad, relaxed search.
// Imported lexicons stay private and use the original local trie.
const BALANCED=-0.5
let customWords=false, engineReady
async function prepareWolges(){
 if(!engineReady)engineReady=(async()=>{
  try{
   if(typeof WebAssembly==='undefined')return false
   importScripts('engine/wolges_wasm.js?v=170')
   const controller=new AbortController()
   const timeout=setTimeout(()=>controller.abort(),8000)
   try{
    const get=async f=>{const r=await fetch(f+'?v=170',{signal:controller.signal});if(!r.ok)throw Error(f);return r.arrayBuffer()}
    const [wasm,graph]=await Promise.all([get('engine/wolges_wasm_bg.wasm'),get('engine/club.kwg')])
    TileWolges.initSync({module:wasm})
    TileWolges.precache_kwg('club',new Uint8Array(graph))
    return true
   }finally{clearTimeout(timeout)}
  }catch(e){console.warn('Using the club trie instead of Wolges.',e);return false}
 })()
 return engineReady
}
const tileNumber=l=>!l||l==='?'?0:l===l.toUpperCase()?l.charCodeAt(0)-64:64-l.toUpperCase().charCodeAt(0)
function generated(grid,hand,count=250){
 const request={rack:hand.map(tileNumber),board:Array.from({length:15},(_,r)=>grid.slice(r*15,r*15+15).map(tileNumber)),
 count,lexicon:'club',leave:'noleave',rules:'CrosswordGame',exchanges:0,pass_as_candidate:false}
 const entries=JSON.parse(TileWolges.analyze(JSON.stringify(request)))
 if(!Array.isArray(entries))throw Error('Unexpected move list')
 const plays=[],seen=new Set()
 for(const p of entries){
  if(p.action!=='play')continue
  const tiles={},remaining=hand.slice(),side=p.down?1:15
  let hooks=0
  for(let j=0;j<p.word.length;j++){
   const x=p.word[j];if(!x)continue
   const i=p.down?(p.idx+j)*15+p.lane:p.lane*15+p.idx+j
   if(i<0||i>=225||grid[i]||Math.abs(x)>26)throw Error('Unexpected tile')
   const l=String.fromCharCode(x<0?96-x:64+x)
   const k=remaining.indexOf(x<0?'?':l)
   if(k<0)throw Error('Unexpected rack')
   remaining.splice(k,1)
   tiles[i]=l
   if(grid[step(i,-side)]||grid[step(i,side)])hooks++
  }
  const id=Object.entries(tiles).join()
  if(seen.has(id)||!Object.keys(tiles).length)continue
  seen.add(id)
  plays.push({tiles,points:p.score,rack:remaining,used:hand.length-remaining.length,hooks})
 }
 return plays
}
function confirmed(grid,m){
 if(!m)return {}
 const v=assess(grid,m.tiles)
 if(v.error||v.points!==m.points)throw Error('Move did not pass the Club rules')
 return m.tiles
}
const maxPoints=moves=>moves.reduce((n,m)=>Math.max(n,m.points),0)
function fastSearch(grid,hand,opts={}){
 const {level=0,style=1,bag=60,players=2,lead=0}=opts
 let moves=generated(grid,hand)
 if(!moves.length)return search(grid,hand,opts)
 const max=maxPoints(moves)
 if(opts.review)return confirmed(grid,moves.find(m=>m.points===max))
 if(level===BALANCED){
  const target=max*.75
  // On a very open board the first 250 results can all be too strong.
  if(moves.length>=240&&Math.min(...moves.map(m=>m.points))>target+3)moves=generated(grid,hand,1000)
  if(Math.min(...moves.map(m=>m.points))>target+5)return balancedTrie(grid,hand,opts)
  let best,high=-Infinity
  for(const m of moves){
   const bias=bag?styleBonus(style,grid,m.tiles,m.used,m.hooks,m.rack):0
   const value=-Math.abs(m.points-target)+.65*bias+.001*leave(m.rack)
   if(value>high){best=m;high=value}
  }
  return confirmed(grid,best)
 }
 const late=!bag&&players===2
 const pressure=lead>20?1.35:lead< -25?.48:1
 const defend=[0,.36,1.85,.08,.35,.15,.5,.8][style]*pressure*(players>2?1.15:1)
 const pool=late?unseenTiles(grid,hand):null
 if(level===0&&bag>0&&hand.includes('?')){
  const easy=moves.filter(m=>m.used<=4);if(easy.length)moves=easy
 }
 for(const m of moves){
  let value=m.points
  if(!bag)value+=m.rack.length?-sum(m.rack)*(level?1.4:.6):late?2*sum(pool):30
  else value+=strategicValue(style,level,grid,m.tiles,m.used,m.hooks,m.rack,bag,defend)
  m.value=value;m.out=!bag&&!m.rack.length;m.rest=sum(m.rack)
 }
 moves.sort((a,b)=>b.value-a.value)
 if(level===2&&moves.length>1){
  const shortlist=moves.slice(0,late?9:3),unseen=pool||unseenTiles(grid,hand)
  const trials=unseen.length<=7?1:2,until=Date.now()+(late?330:210)
  for(let trial=0;trial<trials;trial++){
   const sample=mix(unseen).slice(0,7)
   const responses=[]
   for(const m of shortlist){
    if(Date.now()>=until)break
    if(m.out){responses.push(0);continue}
    const board=Object.assign(grid.slice(),m.tiles)
    const replies=generated(board,sample,100),top=replies.reduce((a,b)=>!a||b.points>a.points?b:a,null)
    if(top)confirmed(board,top)
    responses.push((top?.points||0)+(late&&top&&top.used===sample.length?2*m.rest:0))
   }
   if(responses.length!==shortlist.length)break
   shortlist.forEach((m,i)=>{
    if(late&&!m.out)m.value=m.points-responses[i]-.55*m.rest
    else m.value-=responses[i]*(style===2?.57:style===3?.24:.39)*pressure/trials
   })
   if(Date.now()>=until)break
  }
  moves=shortlist.sort((a,b)=>b.value-a.value)
 }
 return confirmed(grid,moves[0])
}
function balancedTrie(grid,hand,opts){
 const top=search(grid,hand,{...opts,review:true})
 const max=Object.keys(top).length?assess(grid,top).points:0
 if(!max)return top
 return search(grid,hand,{...opts,aim:max*.75,temperature:1.5})
}
async function pickMove(grid,hand,opts={}){
 const level=opts.level??0
 if(!customWords&&(opts.review||level>=BALANCED)&&await prepareWolges()){
  try{return fastSearch(grid,hand,opts)}
  catch(e){console.warn('Using the club trie for this move.',e)}
 }
 return !opts.review&&level===BALANCED?balancedTrie(grid,hand,opts):search(grid,hand,opts)
}
onmessage=async ({data})=>{
 if(data.wordList){dictionary=new Set(data.wordList.split(' '));root=null;customWords=true;return}
 postMessage(await pickMove(data.grid,data.hand.filter(Boolean),data.options))
}
