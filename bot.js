importScripts('words.js?v=110','rules.js?v=110')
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
function search(grid,hand,opts={}){
 if(!root)prepareTrie()
 let {level=0,style=1,bag=60,lead=0,players=2,reply=false,deadline=Infinity}=opts
 const shortlist=[],raw=opts.review||reply
 const relaxed=!raw&&level<0
 const beginner=level===-2
 const late=!bag&&players===2&&!raw&&!relaxed
 // Weighted sampling keeps the choice varied and favours simpler plays.
 // Only the worker's own letters and board enter the search.
 const aim=beginner?9:15
 const temperature=beginner?3:4
 const pool=late?unseenTiles(grid,hand):null
 const limit=late?9:3
 const weights=[0,1.04,.82,.53]
 // Competitive searches short blank combinations, but can still play natural bingos.
 const simple=!raw&&level===0&&bag>0&&!opts.full&&hand.includes('?')
 const pressure=lead>20?1.35:lead< -25?.48:1
 let calls=0,aborted=false
 const defend=[0,.36,1.85,.08][style]*pressure*(players>2?1.15:1)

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
  const preference=style===1?used*.6:style===3?hooks*.7:0
  const noise=-Math.log(-Math.log(Math.max(1e-12,Math.random())))
  value=temperature*noise-distance-complexity+preference
 }else if(!raw){
  const rack=hand.filter((_,k)=>!(mask&(1<<k)))
  if(!bag){
   value+=rack.length?-sum(rack)*(level?1.4:.6):late?2*sum(pool):30
  }else if(level===0){
   // A shorter planning horizon, without deliberately choosing a random move.
   value+=.12*leave(rack)+(style===1?used:style===2?-.6*exposure(grid,tiles):2*hooks)

  }else{
   value+=leave(rack)*weights[style]*Math.min(1,bag/6)
   value+=style===1?used*1.9:style===3?hooks*3.25+(points>=35?2:0):0
   value-=exposure(grid,tiles)*defend
   if(bag<=7&&used===bag&&rack.length)value-=3
  }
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
onmessage=({data})=>{
 if(data.wordList){dictionary=new Set(data.wordList.split(' '));root=null;return}
 postMessage(search(data.grid,data.hand.filter(Boolean),data.options))
}
