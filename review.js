let reviewed=new WeakMap(),reviewWords
function positions(r,all=turns(r)){
 const grid=[...r.board].map(l=>l==='.'?'':l),out=[]
 for(let j=r.moves.length-1;j>=0;j--){
  const i=all.length-r.moves.length+j,tiles={}
  for(const k of r.moves[j]){tiles[k]=grid[k];grid[k]=''}
  if(!all[i].seat&&r.racks?.[i])out.push({i,grid:grid.slice(),tiles,hand:r.racks[i],move:all[i]})
 }
 return out.reverse()
}
function lessonWords(all,rows){
 return [...new Set([...rows.map(x=>x.best?.name),...all.filter(m=>m.points).map(m=>m.text)]
 .filter(Boolean).flatMap(s=>s.split(' · ')).filter(w=>/^[A-Z]{2,15}$/.test(w)&&dictionary.has(w)))]
}
function review(r,back){
 if(reviewWords!==dictionary){reviewed=new WeakMap();reviewWords=dictionary}
 const all=turns(r),mine=all.filter(m=>!m.seat),rows=reviewed.get(r)||positions(r,all)
 reviewed.set(r,rows)
 const points=mine.reduce((sum,m)=>sum+m.points,0)
 show('Match review','<p class=fine>Reviewed with '+clean(listName())+'. Original scores are retained.</p><div class=reviewMetrics>'+[[mine.length,'Turns'],[(points/(mine.length||1)).toFixed(1),'Pts / turn'],[mine.filter(m=>m.bingo).length,'Bingos']].map(([v,l])=>'<div><strong>'+v+'</strong>'+l+'</div>').join('')+'</div><p class=fine>'+mine.filter(m=>m.text.includes('rejected')).length+' rejected · '+mine.filter(m=>m.text==='passed').length+' passed · '+mine.filter(m=>m.text.startsWith('exchanged')).length+' exchanged</p><button id=drill class="wide primary"></button><h3>Scoring opportunities</h3><p id=progress aria-live=polite></p><div id=choices></div><p class=fine>Each turn uses the actual board and rack. Higher scores can leave weaker letters or open up the board. Gaps are independent and cannot be added to your final score.</p>')
 bookButton('Back to scorecard',back)
 const status=$('progress'),list=$('choices'),drill=$('drill')
 function paint(){
  const words=lessonWords(all,rows)
  drill.hidden=!words.length
  drill.textContent='Word practice · '+Math.min(10,words.length)+(words.length===1?' question':' questions')
  drill.onclick=()=>quiz(words,()=>review(r,back))
  const done=rows.filter(x=>x.best).sort((a,b)=>b.gap-a.gap)
  status.textContent=!rows.length?'This match has no saved racks. New turns will record your letters.':
   (done.length<rows.length?'Checking '+(done.length+1)+' of '+rows.length+'…': 'Higher score available on '+done.filter(x=>x.gap>0).length+' of '+rows.length+' recorded turns.')+
   (rows.length<mine.length?' Earlier racks unavailable.':'')
  list.innerHTML=''
  for(const x of done){
   const b=document.createElement('button')
   b.className='wide opportunity'
   b.innerHTML='<small>#'+(x.i+1)+'</small><span>'+clean(x.move.text)+' · '+x.move.points+'</span><b>'+(x.gap?'+'+x.gap+' pts':x.best.name?'Top score':'No play')+'</b>'
   b.onclick=()=>compareTurn(x,()=>review(r,back))
   list.append(b)
  }
 }
 paint()
 if(rows.every(x=>x.best))return
 const worker=newSearchWorker()
 function stop(){worker.terminate();modal.removeEventListener('close',closed)}
 function closed(){if(!modal.open||!status.isConnected)stop()}
 modal.addEventListener('close',closed)
 function next(){
  const x=rows.find(x=>!x.best)
  if(!x||!status.isConnected)return stop()
  worker.onmessage=({data})=>{
   if(!status.isConnected)return stop()
   x.alt=data
   x.best=Object.keys(data).length?assess(x.grid,data):{points:0}
   x.gap=Math.max(0,x.best.points-x.move.points)
   paint();next()
  }
  worker.postMessage({grid:x.grid,hand:[...x.hand],options:{review:true}})
 }
 worker.onerror=()=>{status.textContent='Search interrupted. Reopen this review to retry.';stop()}
 next()
}
function compareTurn(x,back){
 show('Turn '+(x.i+1),'<div class=letters>'+x.hand+'</div><div class=row><button id=actual>You · '+x.move.points+'</button><button id=alt>Highest · '+x.best.points+'</button></div><div id=mini></div><p id=explain></p>')
 function draw(alt){
  const tiles=alt?x.alt:x.tiles
  $('actual').classList.toggle('on',!alt);$('alt').classList.toggle('on',alt)
  $('mini').innerHTML=x.grid.map((l,i)=>'<span class="'+(l?'placed':tiles[i]?'recent':'')+'" style="--m:'+(colors[bonus[i]]||'var(--felt)')+'">'+(l||tiles[i]||'')+'</span>').join('')
  const used=Object.keys(tiles),extras=used.filter(i=>i in bonus).map(i=>tiles[i].toUpperCase()+' on '+codes[bonus[i]])
  if(used.length===7)extras.push('50-point bingo')
  $('explain').textContent=(alt?x.best.name||'No legal play':x.move.text)+(extras.length?' — '+extras.join(', '):'')+'. Gold marks new tiles. Lowercase letters are blanks.'
 }
 $('actual').onclick=()=>draw(false);$('alt').onclick=()=>draw(true);draw(!!x.gap)
 bookButton('Back to review',back)
}
function question(word){
 for(const i of mix([...Array(word.length).keys()])){
  const fill=l=>word.slice(0,i)+l+word.slice(i+1)
  const wrong=mix([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].filter(l=>!dictionary.has(fill(l))))
  if(wrong.length>=3)return {prompt:fill('＿'),answer:word[i],options:mix([word[i],...wrong.slice(0,3)])}
 }
}
function quiz(words,back){
 const deck=mix(words.slice()).map(word=>({word,q:question(word)})).filter(x=>x.q).slice(0,10),missed=[]
 let index=0
 function ask(){
  if(index===deck.length){
   show('Practice complete','<p>'+ (index-missed.length)+' of '+index+' correct</p><h3>'+(missed.length?'Revisit these words':'Every word correct')+'</h3>'+missed.join(' · '))
   if(missed.length)action('Retry missed words',()=>quiz(missed,back))
  }else{
   const {word,q}=deck[index]
   show('Word practice','<p>Fill the gap · '+(index+1)+' of '+deck.length+'</p><div class=letters>'+q.prompt+'</div><div class=row id=options></div><p id=feedback aria-live=polite></p>')
   for(const l of q.options){
    const b=document.createElement('button');b.textContent=l
    b.onclick=()=>{
     for(const btn of $('options').children){btn.disabled=true;btn.classList.toggle('on',btn.textContent===q.answer)}
     if(l!==q.answer)missed.push(word)
     $('feedback').textContent=(l===q.answer?'Correct! ':'The word was ')+word+' · '+[...word].reduce((s,c)=>s+val(c),0)+' base points'
     index++;action(index===deck.length?'See results':'Next word',ask)
    }
    $('options').append(b)
   }
  }
  bookButton('Back to review',back)
 }
 ask()
}
