// One record per completed match. Keep the in-progress table saves separate.
const bookPrefix='walnut.archive.', bookMemory=new Map()
let bookError=false
function identify(s){
 if(!s?.scores)return
 s.matchId??=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
}
// A concession changes placement without changing points earned on the board.
function standings(r){
 return r.scores.map((score,i)=>i===r.conceded?-Infinity:score)
}
function winnersOf(r){
 const scores=standings(r),best=Math.max(...scores)
 return (r.names||people).filter((_,i)=>scores[i]===best)
}
function concession(r){
 return r.conceded==null?'':'<p>'+clean(displayName((r.names||people)[r.conceded],r))+' gave up. Scores shown are as played.</p>'
}
function record(s){
 return {conceded:s.conceded,stage:s.stage,draw:s.grand?.results.length===7?s.grand:undefined,shared:s.shared,id:s.matchId,finished:s.finished||null,names:(s.names||people).slice(0,s.scores.length),scores:s.scores.slice(),log:s.log.slice(),board:s.grid.map(l=>l||'.').join(''),moves:s.moves||[],racks:s.racks||{}}
}
function storeRecord(r){
 const key=bookPrefix+r.id
 bookMemory.set(r.id,r)
 try{localStorage.setItem(key,JSON.stringify(r));return true}catch{bookError=true;return false}
}
function archive(s){
 if(!s?.scores||!s.end)return
 identify(s)
 if(!bookMemory.has(s.matchId)&&!read(bookPrefix+s.matchId))storeRecord(record(s))
}
function collect(shared=false){
 const rows=new Map()
 try{for(let i=0;i<localStorage.length;i++){
 const k=localStorage.key(i)
 if(k?.startsWith(bookPrefix)){const r=JSON.parse(read(k));rows.set(r.id,r)}
 }}catch{bookError=true}
 for(const [id,r] of bookMemory)rows.set(id,r)
 return [...rows.values()].filter(r=>!!r.shared===shared).sort((a,b)=>b.finished-a.finished)
}
function turns(r){
 const totals=r.names.map(()=>0)
 return r.log.filter(line=>!line.startsWith('Rack deductions')).map(line=>{
 const seat=r.names.indexOf(line.split(' ')[0]),points=Number(line.match(/\+(\d+)/)?.[1]||0)
 const text=line.slice(r.names[seat].length).replace(/^ · /,'').replace(/ \+\d+.*$/,'').trim()
 totals[seat]+=points
 return {seat,points,text,bingo:line.includes('(Bingo!)'),total:totals[seat]}
 })
}
function stats(rows){
 const table=people.map(name=>({name,games:0,wins:0,ties:0,best:-Infinity,sum:0,rank:0,bingos:0,count:0,raw:0,high:0,word:'',points:0,versus:{}}))
 for(const r of rows){
 const moves=turns(r),ranked=standings(r),best=Math.max(...ranked)
 r.names.forEach((name,i)=>{
 const p=table[people.indexOf(name)],score=r.scores[i]
 p.games++;p.sum+=score;p.best=Math.max(p.best,score);p.rank+=1+ranked.filter(v=>v>ranked[i]).length
 if(ranked[i]===best){if(ranked.filter(v=>v===best).length===1)p.wins++;else p.ties++}
 r.names.forEach((other,j)=>{
 if(i===j)return
 const cmp=Math.sign(ranked[i]-ranked[j])
 p.points+=(1+cmp)/2
 const pair=p.versus[other]??=[0,0,0];pair[1-cmp]++
 })
 for(const m of moves)if(m.seat===i){
 p.count++;p.raw+=m.points;if(m.bingo)p.bingos++
 if(m.points>p.high){p.high=m.points;p.word=m.text}
 }
 })
 }
 return table.filter(p=>p.games).sort((a,b)=>b.points-a.points||b.wins-a.wins||b.sum/b.games-a.sum/a.games)
}
const clean=v=>String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const formatName=['','','Duel','Trio','Classic']
function stamp(r){return r.finished?new Date(r.finished).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}):'Earlier match · date unknown'}
const signed=n=>n>0?'+'+n:n===0?'–':String(n)
function tally(r){
 const moves=turns(r),n=r.names.length
 const columns=r.names.map((_,i)=>moves.filter(m=>m.seat===i))
 let lines=''
 for(let k=0;k<Math.max(...columns.map(c=>c.length));k++){
 lines+='<tr><th>'+(k+1)+'</th>'+columns.map(c=>'<td>'+(c[k]?'<small>'+(c[k].bingo?'★ ':'')+'+'+c[k].points+'</small>'+c[k].total:'–')+'</td>').join('')+'</tr>'
 }
 const adjustments=columns.map((c,i)=>signed(r.scores[i]-(c.at(-1)?.total||0)))
 return '<table class=ledger><thead><tr><th>#</th>'+r.names.map(x=>'<th>'+clean(displayName(x,r))+'</th>').join('')+'</tr></thead><tbody>'+lines+'</tbody><tfoot><tr><th>Adj.</th>'+adjustments.map(x=>'<td>'+x+'</td>').join('')+'</tr><tr><th>Final</th>'+r.scores.map(x=>'<td>'+x+'</td>').join('')+'</tr></tfoot></table>'
}
function bookButton(label,fn){action(label,fn);modal.lastChild.className='wide'}
function card(r,back){
 const winning=winnersOf(r)
 const moves=turns(r)
 show(winning.map(n=>clean(displayName(n,r))).join(' & ')+(winning.length>1?' tied':' wins'),'<p>'+(r.shared?'Pass & Play':r.stage!==undefined?'Grand Championship · '+rounds[r.stage]:formatName[r.names.length])+' · '+stamp(r)+'</p>'+concession(r)+'<button class=wide id=revisit>View board</button>'+tally(r)+'<p class=fine>Each column shows points earned and the running total. ★ marks a bingo. Adjustments include rack deductions.</p><h3>Turn by turn</h3>'+moves.map((m,i)=>'<div class=entry><small>'+(i+1)+'</small><b>'+clean(displayName(r.names[m.seat],r))+'</b><span>'+clean(m.text)+(m.bingo?' ★':'')+'</span><strong>+'+m.points+'</strong></div>').join(''))
 $('revisit').onclick=()=>replay(r,back)
 if(!r.shared)bookButton("Review & practise",()=>review(r,()=>card(r,back)))
 bookButton('Back',back)
}
function replay(r,back){
 let moves=turns(r),offset=moves.length-r.moves.length
 show('Match board','<div id=mini></div><p id=caption></p>'+(r.moves.length?'<input type=range id=scrub aria-label="Turn" min="'+offset+'" max="'+moves.length+'" value="'+moves.length+'"><div class=row><button id=prev>Previous</button><button id=next>Next</button></div>':'')+(offset?'<small>Only saved positions are available for this earlier game.</small>':''))
 function draw(k){
 const cells=[...r.board]
 for(const move of r.moves.slice(k-offset))for(const i of move)cells[i]='.'
 const mark=r.moves[k-offset-1]||[]
 $('mini').innerHTML=cells.map((l,i)=>'<span class="'+(l==='.'?'':mark.includes(i)?'recent':'placed')+'" style="--m:'+(colors[bonus[i]]||'var(--felt)')+'">'+(l==='.'?'':l.toUpperCase())+'</span>').join('')
 $('caption').textContent=k?'Turn '+k+' · '+logText(r.log[k-1],r):'Opening board'
 if(r.moves.length){$('scrub').value=k;$('prev').disabled=k<=offset;$('next').disabled=k>=moves.length}
 }
 draw(moves.length)
 if(r.moves.length){$('scrub').oninput=e=>draw(+e.target.value);$('prev').onclick=()=>draw(+$('scrub').value-1);$('next').onclick=()=>draw(+$('scrub').value+1)}
 bookButton('Back to scorecard',()=>card(r,back))
}
function profile(p){
 const items=[['Points scored',p.sum.toLocaleString()],['Games',p.games],['Outright wins',p.wins],['Shared firsts',p.ties],['Win rate',(100*p.wins/p.games).toFixed(1)+'%'],['Average score',(p.sum/p.games).toFixed(1)],['Best score',p.best],['Mean finish',(p.rank/p.games).toFixed(2)],['Bingos',p.bingos],['Points per turn',(p.raw/Math.max(1,p.count)).toFixed(1)]]
 return '<div class=metrics>'+items.map(([k,v])=>'<div><strong>'+v+'</strong><small>'+k+'</small></div>').join('')+'</div>'+(p.high?'<p>Best turn · <b>'+clean(p.word)+' +'+p.high+'</b></p>':'')+'<h3>Head to head</h3><table class=ledger><tr><th>Rival</th><th>Won</th><th>Tied</th><th>Lost</th></tr>'+Object.entries(p.versus).map(([n,a])=>'<tr><td>'+clean(displayName(n))+'</td>'+a.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</table>'
}
function book(n=g.scores?.length||4,tab='History',period=0,player='AS',page=0){
 const all=collect(),now=new Date()
 const rows=all.filter(r=>{
 if(n&&r.names.length!==n)return false
 if(!period)return true
 const d=new Date(r.finished)
 return !!r.finished&&d.getFullYear()===now.getFullYear()&&(period===1||d.getMonth()===now.getMonth())
 })
 const list=stats(rows),selected=list.find(p=>p.name===player)||list[0]
 const buttons=(attr,arr,current)=>'<div class="row switch">'+arr.map(([k,v])=>'<button data-'+attr+'="'+k+'" class="'+(current===k?'on':'')+'">'+v+'</button>').join('')+'</div>'
 let html=buttons('format',[[0,'All'],[4,'Classic'],[3,'Trio'],[2,'Duel']],n)+buttons('section',['History','Players','League'].map(v=>[v,v]),tab)
 html+='<div class="row filter"><b>'+rows.length+' match'+(rows.length===1?'':'es')+'</b><select id=period aria-label="Period">'+['All time','This year','This month'].map((v,i)=>'<option value="'+i+'" '+(i===period?'selected':'')+'>'+v+'</option>').join('')+'</select></div>'
 if(!rows.length)html+='<p class=emptybook>No completed '+(n?formatName[n]+' ':'')+'matches here yet. Finish a game to add its scorecard.</p>'
 else if(tab==='History'){
 html+=rows.slice(page*10,page*10+10).map((r,j)=>'<button class=match data-match="'+(page*10+j)+'"><small>'+(r.stage!==undefined?'♛ '+rounds[r.stage]+' · ':'')+stamp(r)+(r.conceded==null?'':' · Forfeit')+' ›</small><span>'+r.names.map((name,i)=>'<b class="'+(winnersOf(r).includes(name)?'winner':'')+'">'+clean(displayName(name))+'<strong>'+r.scores[i]+'</strong></b>').join('')+'</span></button>').join('')
 if(rows.length>10)html+='<div class=row><button id=newer '+(!page?'disabled':'')+'>Newer</button><button id=older '+((page+1)*10>=rows.length?'disabled':'')+'>Older</button></div>'
 }else if(tab==='League'){
 html+='<table class=ledger><tr><th>Player</th><th>Games</th><th>Wins</th><th>Avg.</th><th>Pts</th></tr>'+list.map(p=>'<tr><td><button class=link data-player="'+p.name+'">'+clean(displayName(p.name))+'</button></td><td>'+p.games+'</td><td>'+p.wins+'</td><td>'+(p.sum/p.games).toFixed(1)+'</td><td><b>'+p.points+'</b></td></tr>').join('')+'</table><p class=fine>Earn 1 point per rival you outscore and ½ per tie. Outright wins break ties, followed by average score. Tap a player for details.</p>'
 }else html+=buttons('player',list.map(p=>[p.name,clean(displayName(p.name))]),selected.name)+profile(selected)
 html+='<p class=fine>'+(bookError?'Storage is unavailable or full. Export now to keep your results.':'Saved in this browser. Back up all tables before clearing site data.')+'</p><div class=row><button id=exportBook>Export scores</button><button id=importBook>Import</button></div><input type=file accept=".json,application/json" hidden id=bookFile><p role=status id=backupStatus></p>'
 show('Scorebook',html)
 const bind=(key,fn)=>modal.querySelectorAll('[data-'+key+']').forEach(b=>b.onclick=()=>fn(b.dataset[key]))
 bind('format',x=>book(+x,tab,period,player));bind('section',x=>book(n,x,period,player));bind('player',x=>book(n,'Players',period,x))
 bind('match',x=>card(rows[x],()=>book(n,tab,period,player,page)))
 $('period').onchange=e=>book(n,tab,+e.target.value,player)
 if($('older')){$('older').onclick=()=>book(n,tab,period,player,page+1);$('newer').onclick=()=>book(n,tab,period,player,page-1)}
 $('exportBook').disabled=!all.length
 $('exportBook').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,matches:all})],{type:'application/json'}))
 a.download='Tile-Club-Scorebook-'+Date.now()+'.json';modal.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 $('importBook').onclick=()=>$('bookFile').click()
 $('bookFile').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 try{
 const rows=validateBackup(JSON.parse(await f.text()))
 const known=new Set(collect().map(r=>r.id));let added=0
 for(const r of rows)if(!known.has(r.id)){storeRecord(r);added++;known.add(r.id)}
 book(n);$('backupStatus').textContent=added+' added. Existing records kept.'
 }catch{$('backupStatus').textContent='Could not read this scorebook. Choose an exported JSON backup.'}
 }
}
function validateBackup(data){
 if(data.version!==1||!Array.isArray(data.matches))throw Error()
 for(const r of data.matches){
 if(r.stage!==undefined&&(!Number.isInteger(r.stage)||!rounds[r.stage]||r.names?.length!==2||r.shared)||r.draw!==undefined&&(!validDraw(r.draw)||r.draw.results.length!==7||!r.draw.results.some(x=>x.id===r.id)))throw Error()
 if(typeof r.id!=='string'||!/^[a-zA-Z0-9-]{1,90}$/.test(r.id)||!(r.finished===null||Number.isSafeInteger(r.finished))||
 (r.shared!==undefined?!validShared(r):!Array.isArray(r.names)||r.names[0]!=='AS'||r.names.length<2||r.names.length>4||new Set(r.names).size!==r.names.length||!r.names.every(n=>people.includes(n)))||
 !Array.isArray(r.scores)||r.scores.length!==r.names.length||!r.scores.every(Number.isSafeInteger)||
 r.conceded!==undefined&&(!r.finished||!Number.isInteger(r.conceded)||r.conceded<0||r.conceded>=(r.shared?r.names.length:1))||
 r.racks!=null&&(typeof r.racks!=="object"||Array.isArray(r.racks)||!Object.entries(r.racks).every(([k,v])=>/^\d+$/.test(k)&&turns(r)[k]?.seat===0&&typeof v==="string"&&/^[A-Z?]{1,7}$/.test(v)&&v.split("?").length<=3))||
 typeof r.board!=='string'||!/^[A-Za-z.]{225}$/.test(r.board)||!Array.isArray(r.log)||!r.log.every(line=>typeof line==='string'&&(line.startsWith('Rack deductions')||r.names.includes(line.split(' ')[0])))||
 !Array.isArray(r.moves)||r.moves.length>turns(r).length||!r.moves.every(a=>Array.isArray(a)&&a.every(i=>Number.isInteger(i)&&i>=0&&i<225)))throw Error()
 }
 return data.matches
}
