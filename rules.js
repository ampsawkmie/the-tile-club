// Apply house exclusions before either the UI or the search worker builds
// its word index. A private import replaces this set, preserving that file.
if(typeof dictionary!=='undefined'){
 const excluded='CH DI EA EE FO GU IO JA KO KY NY OB OO OU PO UG UR YU ZO ABB ABL ABR ACC ADJ ADV AGR ALG ALK AMT ANN ARR ATT AUD AUG AUX AVG AVN BBL BDL BDRM BKG BLDG BLK BLVD BPM BTL BXS CHG CHM CHS CML CPD CPL CSC CSCH CTN CTR CWT CYL DBL DEG DEP DIR DKL DLR DOZ DPI DPT DWT ENC ENL ETC EXC EXP EXR EXT FLD FLT FRT FTP FTPS FWD FWY GDS GLT GOV GTD HDQRS HGT HHD HWY IGN III INC IND INT ISL JCT KPH LBW LII LIQ LIX LOQ LTD LVI LXI MFD MFG MFR MFRS MGR MKT MPG MPH MTG OBJ OCT OPP PCT PHR PKG PKT PPD PPM PPR PSF PTG PTS PVT PWT QTO QTY RCD RCPT RPM RPS RPT RTE SCH SCI SCR SEQ SGD SHPT SHR SHTG SLD SOC SPP SQQ SSH STD STG STR SYM SYN TBSP TNPK TSP TWP TYP UHF USU VHF VII VLF WHF WMK WPM XCI XII XIV XIX XVI XXI XXV XXX XXXV'
 for(const word of excluded.split(' '))dictionary.delete(word)
}
const colors=['#f6abb4','#135598','#93d8ec','#aa293d'],labels=['Double word','Triple letter','Double letter','Triple word'],codes=['DW','TL','DL','TW'],bonus={}
// Reflect the upper octant across both axes and the main diagonal.
const seeds=[
 [0,0,3],[0,7,3],
 [1,1,0],[2,2,0],[3,3,0],[4,4,0],[7,7,0],
 [1,5,1],[5,5,1],
 [0,3,2],[2,6,2],[3,7,2],[6,6,2]
]
for(const [r,c,t] of seeds){
 for(const [a,b] of [[r,c],[c,r]])for(let y of [a,14-a])for(let x of [b,14-b])bonus[y*15+x]=t
}
function expandTable(state){
 if(state?.grid?.length!==169)return state
 const index=i=>16+Math.floor(i/13)*15+i%13
 const grid=Array(225).fill('')
 state.grid.forEach((l,i)=>grid[index(i)]=l)
 state.grid=grid
 state.mark=(state.mark||[]).map(index)
 state.draft=Object.fromEntries(Object.entries(state.draft).map(([i,j])=>[index(+i),j]))
 return state
}
const val=l=>!l||l==="?"||l!==l.toUpperCase()?0:['AEILNORSTU','DG','BCMP','FHVWY','K','','','JX','','QZ'].findIndex(s=>s.includes(l))+1
function step(i,d){let n=i+d;return n<0||n>=225||Math.abs(d)===1&&Math.floor(i/15)!==Math.floor(n/15)?-1:n}
function assess(grid,tiles,preview=false){
 const a=Object.keys(tiles).map(Number),get=i=>grid[i]||tiles[i]
 if(!a.length)return {error:'Place a tile first'}
 const first=!grid.some(Boolean)
 if(first&&!tiles[112])return {error:'Cover the centre star'}
 const lines=new Map()
 for(const d of [1,15])for(let i of a){
 while(get(step(i,-d)))i=step(i,-d)
 if(lines.has(i*20+d))continue
 const w=[]
 for(let j=i;get(j);j=step(j,d))w.push(j)
 if(w.length>1)lines.set(i*20+d,w)
 }
 const rows=[...lines.values()]
 if(!rows.some(w=>a.every(j=>w.includes(j))))return {error:'Use one line with no gaps'}
 if(!first&&!rows.some(w=>w.some(i=>grid[i])))return {error:'Connect to an existing word'}
 let points=0,names=[],wordScores=[]
 for(let w of rows){
 let m=1,total=0
 const name=w.map(get).join('').toUpperCase()
 if(!preview&&!dictionary.has(name))return {invalid:name,error:name+' is outside the club list'}
 for(let i of w){let b=grid[i]?undefined:bonus[i];if(b===0)m*=2;if(b===3)m*=3;total+=val(get(i))*(b===1?3:b===2?2:1)}
 points+=m*total;names.push(name);if(preview)wordScores.push([name,m*total])
 }
 const bingo=a.length===7
 return {wordScores,points:points+(bingo?50:0),bingo,name:names.join(' · ')}
}
function mix(a){for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function bagTiles(){return [...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((l,i)=>l.repeat([9,2,2,4,12,2,3,2,9,1,1,4,2,6,8,2,1,6,4,6,4,2,2,1,2,1][i])).join(''),'?','?']}
function start(n){
 let pile=mix(bagTiles())
 let hands=Array.from({length:n},()=>pile.splice(0,7))
 return {grid:Array(225).fill(''),hand:hands.shift(),others:hands,pile,draft:{},scores:Array(n).fill(0),log:[],turn:Math.floor(Math.random()*n),dry:0,last:'First word covers the centre star'}
}
const people=['AS','Arthur','Clara','Felix','Mira','Hugo','Nell','Lin']
function advance(s,tiles,swap=[]){
 const t=s.turn,h=t?s.others[t-1]:s.hand,who=(s.names||people)[t],keys=Object.keys(tiles)
 if(!t&&!s.shared)(s.racks??={})[s.log.length]=h.filter(Boolean).map(l=>l===l.toUpperCase()?l:"?").join("")
 let text=who+' passed'
 if(keys.length){
 let v=assess(s.grid,tiles)
 if(v.invalid){
   for(let j of Object.values(s.draft))if(h[j]!==h[j].toUpperCase())h[j]='?'
   text=who+' · '+v.invalid+' rejected · 0 points'
   keys.length=0
 }else{
 if(v.error)throw Error(v.error)
 let rack=h.slice()
 for(let [i,l] of Object.entries(tiles)){let j=s.draft[i]??rack.indexOf(l===l.toUpperCase()?l:'?');if(j<0)throw Error('Missing tile');rack[j]=''}
 for(let i of keys)s.grid[i]=tiles[i]
 rack.forEach((l,j)=>h[j]=l||s.pile.shift()||'')
 s.scores[t]+=v.points
 text=who+' · '+v.name+' +'+v.points+(v.bingo?' (Bingo!)':'')
 }
 }else if(swap.length){
 let old=swap.map(j=>h[j]);swap.forEach(j=>h[j]=s.pile.shift());s.pile.push(...old);mix(s.pile);text=who+' exchanged '+swap.length
 }
 ;(s.moves??=[]).push(keys.map(Number))
 s.mark=keys.map(Number);s.draft={};s.dry=keys.length?0:s.dry+1
 s.last=text;s.log.push(text)
 let out=!h.some(Boolean)
 if(out||s.dry>=s.scores.length*2){
 let rem=[s.hand,...s.others].map(r=>r.reduce((a,l)=>a+val(l),0))
 s.scores=s.scores.map((v,i)=>v-rem[i]+(out&&t===i?rem.reduce((a,b)=>a+b,0):0))
 s.finished=Date.now();s.end=true;s.log.push('Rack deductions · '+rem.join(' / ')+(out?' · '+who+' collects the total':''))
 s.turn=0
 }else s.turn=(t+1)%s.scores.length
}

// Move a tile by insertion, keeping the board tied to the same letters.
function slide(s,from,to){
 const rack=s.shared&&s.turn?s.others[s.turn-1]:s.hand
 const order=rack.map((_,i)=>i)
 order.splice(to,0,order.splice(from,1)[0])
 rack.splice(0,rack.length,...order.map(i=>rack[i]))
 for(const i of Object.keys(s.draft))s.draft[i]=order.indexOf(s.draft[i])
}
