import { parentPort } from 'node:worker_threads';

console.log=(...args)=>{
  if(String(args[0]||'').startsWith('[ERPT_PREVIEW]')) parentPort.postMessage({metric:true,event:String(args[0]),meta:args[1]||{}});
};
console.error=(...args)=>{
  if(String(args[0]||'').startsWith('[ERPT_PREVIEW]')) parentPort.postMessage({metric:true,event:String(args[0]),meta:args[1]||{}});
};

globalThis.self={
  addEventListener(type,handler) {
    if(type==='message') parentPort.on('message',data=>handler({data}));
  },
  postMessage(message,transfer=[]) {
    parentPort.postMessage(message,Array.isArray(transfer)?transfer:[]);
  }
};

await import('../../client/src/workers/rpt-preview.worker.js');
