// Offline counterfactual. Never imported by the Hub. A change applies only if
// Lillie wins the generic ranking and the best positive non-Lillie is Perrin or Arezu.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const {compile,run}=require('./yami-study.cjs');
const {jobs,file,read}=require('./yami-batch.cjs');
const schedule=jobs().filter(j=>j.pair.includes('H'));
function experiment(source){
  const start="const supporter = hand.filter(card => card.meta?.trainerType?.toLowerCase() === 'supporter'";
  const end='}).filter(item=>item.score>0).sort((a,b)=>b.score-a.score)[0];';
  const i=source.indexOf(start,source.indexOf('function chooseLocalAiAction()'));
  const j=source.indexOf(end,i);
  assert.ok(i>=0&&j>i&&j-i<1800);
  return source.slice(0,i)+source.slice(i,j).replace('const supporter =','const rankedSupporters =')+
    end.slice(0,-4)+`;
        let supporter=rankedSupporters[0];
        if(stageTwo==='free_hisui' && supporter?.card.name==="Lillie's Determination"){
          const second=rankedSupporters.find(x=>x.card.name!==supporter.card.name);
          if(['Arezu','Perrin'].includes(second?.card.name))supporter=second;
        }`+source.slice(j+end.length);
}
async function worker(){
  const results=[];
  for(const [build,path] of [['before','study/stage1b.html'],['final','index.html']]){
    const source=fs.readFileSync(path,'utf8').replace(/\r/g,'');
    const normal=compile(null,source),alt=compile(null,experiment(source));
    for(const [index,job] of schedule.entries()){
      if(index%workerData.n!==workerData.i)continue;
      const g=read(file('stage2/'+build,job)),base=await run(normal,job),swap=await run(alt,job);
      assert.equal(base.winner,g.winner);
      assert.equal(base.turns,g.turns.length);
      if(job.seed===1)assert.deepEqual(swap.trace,(await run(alt,job,false)).trace);
      const seat=job.pair[0]==='H'?'human':'ai';
      const metrics=x=>({win:Number(x.winner===(seat==='human'?'you':'codex')),turns:x.turns,
        counts:["Lillie's Determination",'Perrin','Arezu'].map(card=>x.actions.filter(([s,,c])=>s===seat&&c===card).length)});
      results.push({build,index,...job,base:metrics(base),swap:metrics(swap)});
    }
  }
  parentPort.postMessage(results);
  parentPort.close();
}
if(!isMainThread)worker().catch(err=>{throw err});
else if(require.main===module){
  const n=Number(process.argv[2]||4);
  Promise.all(Array.from({length:n},(_,i)=>new Promise((resolve,reject)=>{
    const w=new Worker(__filename,{workerData:{i,n}});
    w.on('error',reject);
    w.on('message',resolve);
  }))).then(parts=>{
    const rows=parts.flat().sort((a,b)=>a.build.localeCompare(b.build)||a.index-b.index);
    assert.equal(rows.length,216);
    fs.writeFileSync('stage2/slots.json',JSON.stringify(rows));
  }).catch(e=>{console.error(e);process.exit(1)});
}
