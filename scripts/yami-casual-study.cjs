// Offline only. Hold the stronger seat at Stage 1b while ablating Casual's draw choices.
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const fs=require('node:fs'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {variant,compile,run}=require('./yami-study.cjs');
const {jobs,id,read}=require('./yami-study-batch.cjs');
function engine(build){
  if(build==='stage2')return compile({quota:true,draw:true,hisui:true,revised:true});
  const text=fs.readFileSync('study/stage1b.html','utf8').replace(/\r?\n/g,'\r\n');
  assert.equal(createHash('sha1').update('blob '+Buffer.byteLength(text)+'\0').update(text).digest('hex'),
    '064e3e4faba81b7d945ca59d529d1d1de57746d0');
  let html=text.replace(/\r/g,'');
  if(build!=='shared'){
    const old=variant({quota:true,hisui:true,draw:build==='live'});
    const start='    function aiSupporterScore(card) {';
    const at=old.indexOf(start),end=old.indexOf('\n    }',at);
    assert.ok(at>0 && end>at && old.slice(at,end).includes('both_shuffle_draw'));
    const alt=old.slice(at,end+6).replace('aiSupporterScore(card)','casualScore(card)');
    html=html.replace(start,()=>alt+'\n'+start+"\n      if(game.yamiDifficulty==='casual')return casualScore(card);")
      .replace('function aiBeforeHandReset(card) {',"$&\n      if(game.yamiDifficulty==='casual')return null;");
  }
  return compile(null,html);
}
const schedule=build=>jobs('original').filter(j=>j.tiers && (['stage2','shared'].includes(build)||Object.values(j.tiers).includes('casual')));
const file='stage2/tiers.jsonl';
async function batch(builds,workers){
  const rows=read(file),completed=new Set(rows.map(id));
  assert.equal(completed.size,rows.length,'Duplicate job results');
  const queue=builds.flatMap(build=>schedule(build).map(j=>({...j,build}))).filter(j=>!completed.has(id(j)));
  await Promise.all(Array.from({length:workers},()=>new Promise((resolve,reject)=>{
    const w=new Worker(__filename);
    function next(){
      if(queue.length)w.postMessage(queue.shift());
      else w.terminate().then(resolve,reject);
    }
    w.on('error',reject);
    w.on('message',g=>{
      assert.ok(!completed.has(id(g)) && Number.isInteger(g.resets));
      completed.add(id(g));
      fs.appendFileSync(file,JSON.stringify(g)+'\n');
      next();
    });
    next();
  })));
}
if(!isMainThread && require.main===module){
  const cache=new Map();
  parentPort.on('message',async job=>{
    if(!cache.has(job.build))cache.set(job.build,engine(job.build));
    const factory=cache.get(job.build);
    const {winner,turns,trace,actions,rollbacks}=await run(factory,job);
    if(job.seed===1)assert.deepEqual((await run(factory,job,false)).trace,trace);
    const casual=job.tiers.human==='casual'?'human':job.tiers.ai==='casual'?'ai':null;
    const resets=actions.filter(([seat,,name])=>seat===casual&&
      ['Iono','Judge','Shauna',"Lillie's Determination",'Youngster','Drasna'].includes(name)).length;
    parentPort.postMessage({...job,winner,turns,rollbacks,resets});
  });
}else if(require.main===module){
  const builds=process.argv[2]==='after'?['stage2']:['raw','live','shared'];
  batch(builds,Number(process.argv[3]||4)).catch(e=>{console.error(e);process.exit(1)});
}
module.exports={schedule,file};
