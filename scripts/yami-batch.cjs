const {fixture}=require('./yami-profiles.cjs');
const {play}=require('./yami-playtest.cjs');
const {instrument}=require('./yami-audit.cjs');
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const {gzipSync,gunzipSync}=require('node:zlib');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const path=require('node:path');

function jobs(count=12){
  const list=[];
  for(let seed=1;seed<=count;seed++)for(const pair of ['ZH','HD','IP','DI','PZ','HI'])
    for(const style of ['aggro','balanced','control'])list.push({pair:seed%2?pair:pair[1]+pair[0],seed,style});
  return list;
}
// Matched opponents play the identical opening twice with the difficulty labels reversed.
function duels(){
  const list=[];
  for(const job of jobs(2))for(const [a,b] of [['master','competitor'],['competitor','casual'],['master','casual']])
    for(const [human,ai] of [[a,b],[b,a]])list.push({...job,tiers:{human,ai}});
  return list;
}
const file=(dir,{pair,style,seed,tiers})=>path.join(dir,[pair,style,seed,...(tiers?[tiers.human,tiers.ai]:[])].join('-')+'.json.gz');
async function match(dir,job){
  const {pair,seed,style}=job;
  const opts={tiers:job.tiers,yamiDifficulty:'master',yamiStyle:style,cache:true};
  const f=fixture(pair,job.legacy);
  const measured=await play(f,seed,true,{...opts,audit:instrument});
  const baseline=await play(f,seed,false,opts);
  assert.deepEqual(structuredClone(measured.trace),structuredClone(baseline.trace));
  assert.equal(measured.winner,baseline.winner);
  assert.equal(!!measured.error,!!baseline.error);
  delete measured.trace;
  fs.writeFileSync(file(dir,job),gzipSync(JSON.stringify({...job,...measured,verified:true}),{level:1}));
  return measured.error||'ok';
}
async function batch(dir,workers,count){
  fs.mkdirSync(dir,{recursive:true});
  const queue=process.argv[5]==='duels'?duels():jobs(count).map(j=>({...j,legacy:process.argv[5]==='legacy'}));
  let issues=0;
  await Promise.all(Array.from({length:workers},()=>new Promise((resolve,reject)=>{
    const w=new Worker(__filename,{workerData:{dir}});
    w.on('error',reject);
    w.on('message',result=>{
      if(result!=='ok'){issues++;console.error(result);}
      if(queue.length%18===0)console.error(queue.length+' left');
      next();
    });
    function next(){
      const job=queue.shift();
      if(job)w.postMessage(job);
      else w.terminate().then(resolve,reject);
    }
    next();
  })));
  if(issues)process.exitCode=1;
}
if(!isMainThread)parentPort.on('message',async job=>{
  try{parentPort.postMessage(await match(workerData.dir,job));}
  catch(e){parentPort.postMessage([job,String(e).slice(0,400)]);}
});
else if(require.main===module)batch(process.argv[2]||'yami-batch',Number(process.argv[3]||4),Number(process.argv[4]||12));
module.exports={jobs,duels,file,read:p=>JSON.parse(gunzipSync(fs.readFileSync(p)))};
