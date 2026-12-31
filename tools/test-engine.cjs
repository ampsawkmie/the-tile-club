const {Worker}=require('node:worker_threads'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');const root=path.resolve(__dirname,'..');
for(const f of ['words.js','rules.js'])vm.runInThisContext(fs.readFileSync(path.join(root,f),'utf8'),{filename:f});
let warnings=[];function getWorker(failEngine=false){return new Worker(path.join(__dirname,'test-worker.cjs'),{workerData:{root,failEngine}})}
const play=(w,grid,hand,opts)=>new Promise((resolve,reject)=>{
 const error=e=>{w.off('message',listener);reject(e)};
 const listener=x=>{if(x?.warning){warnings.push(x.warning);return}w.off('message',listener);w.off('error',error);resolve(x)};
 w.on('message',listener);w.once('error',error);w.postMessage({grid,hand,options:opts})
})
function rng(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
;(async()=>{
 const w=getWorker();let moves=0,games=[];
 for(const [n,level,reps] of [[4,-.5,8],[4,0,3],[4,1,3],[4,2,3],[3,-.5,3],[2,-.5,3],[2,2,2],[4,-1,2],[2,-2,2]]){
  for(let k=0;k<reps;k++){
   Math.random=rng(3122+k*55);const s=start(n);let count=0;while(!s.end&&count<120){
    const rack=s.turn?s.others[s.turn-1]:s.hand,hand=rack.filter(Boolean),options={level,style:(s.turn||1)+(k%2?3:0),bag:s.pile.length,players:n,lead:s.scores[s.turn]-Math.max(...s.scores.filter((_,i)=>i!==s.turn))};
    const m=await play(w,s.grid,hand,options),keys=Object.keys(m);if(keys.length){const p=assess(s.grid,m);if(p.error)throw Error(JSON.stringify(p));moves++}
    const swap=keys.length?[]:rack.map((l,i)=>i).filter(i=>rack[i]&&rack[i]!=='?').slice(0,s.pile.length);
    advance(s,m,swap);count++;
   }
   if(!s.end)throw Error('not finished');
   games.push({n,level,count,scores:s.scores});console.log(JSON.stringify(games.at(-1)))
  }
 }
 const grid=Array(225).fill(''),rack=['A','E','R','S','T','I','?'];const best=await play(w,grid,rack,{review:true});console.log('review',assess(grid,best));await w.terminate()
 const c=getWorker();c.postMessage({wordList:'AT TA'});const custom=await play(c,grid,['A','T','E','R','S','I','N'],{level:-.5});console.log('custom',custom);if(!['AT','TA'].includes(Object.values(custom).join('')))throw Error('custom failed');await c.terminate()
 const f=getWorker(true);const fallback=await play(f,grid,rack,{level:-.5});console.log('fallback',assess(grid,fallback));if(assess(grid,fallback).error)throw Error('fallback failed');await f.terminate()
 console.log('total',games.length,moves,'warnings',JSON.stringify(warnings));
 if(warnings.filter(x=>x.includes('Using the club trie')).length!==1)throw Error('unexpected fallback '+JSON.stringify(warnings));
})().catch(e=>{console.error(e);process.exit(1)})
