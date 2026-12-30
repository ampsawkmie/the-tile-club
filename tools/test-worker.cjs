const {parentPort,workerData}=require('node:worker_threads'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=workerData.root;
global.self=globalThis;
global.location={href:'file://'+root+'/bot.js'};
global.onmessage=null;
global.importScripts=(...files)=>files.forEach(f=>vm.runInThisContext(fs.readFileSync(path.join(root,f.split('?')[0]),'utf8'),{filename:f}));
global.fetch=async f=>{
 if(workerData.failEngine)throw Error('simulated asset failure')
 return {ok:true,arrayBuffer:async()=>{const b=fs.readFileSync(path.join(root,f.split('?')[0]));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}}
}
global.postMessage=x=>parentPort.postMessage(x);
global.console.warn=(...args)=>parentPort.postMessage({warning:String(args[0])});
importScripts('bot.js');
parentPort.on('message',data=>global.onmessage({data}));
