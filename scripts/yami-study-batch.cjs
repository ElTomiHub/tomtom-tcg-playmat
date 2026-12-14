const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {compile,run}=require('./yami-study.cjs');
const all={quota:true,draw:true,hisui:true};
const variants={off:{},A:{quota:true},B:{draw:true},C:{hisui:true},ABC:all,
  revised:{...all,revised:true}};
for(const threshold of [50,80,100])variants['t'+threshold]={...variants.revised,threshold};
const styles=['aggro','balanced','control'];
const comparisons=[['master','competitor'],['competitor','casual'],['master','casual']];
function jobs(group){
  const list=[];
  function pairs(build,pairings,n){
    for(const p of pairings)for(let seed=1;seed<=n;seed++)for(const style of styles)
      list.push({build,pair:seed%2?p:p[1]+p[0],seed,style});
  }
  function mirrors(build){
    for(const [a,b] of comparisons)for(const d of 'IHZDP')for(let seed=1;seed<=10;seed++)
      for(const style of styles)for(const [human,ai] of [[a,b],[b,a]])
        list.push({build,pair:d+d,seed,style,tiers:{human,ai}});
  }
  if(group==='original'){
    for(const b of ['off','ABC','B','A','C'])pairs(b,['IP','HI'],72);
    mirrors('off');
  }else if(group==='revised'){
    pairs('revised',['IP','HI'],72);
    mirrors('revised');
    for(const b of ['revised','t50','t80','t100']){
      if(b!=='revised')pairs(b,['HI'],72);
      pairs(b,['ZH','HD'],24);
    }
  }else throw Error('Expected original or revised');
  return list;
}
const id=j=>[j.build,j.pair,j.seed,j.style,j.tiers?.human,j.tiers?.ai].join('-');
const read=file=>fs.existsSync(file)?fs.readFileSync(file,'utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse):[];
async function batch(group,workers,file){
  const done=new Set(read(file).map(id));
  const queue=jobs(group).filter(j=>!done.has(id(j)));
  let completed=0;
  await Promise.all(Array.from({length:workers},()=>new Promise((resolve,reject)=>{
    const w=new Worker(__filename);
    w.on('error',reject);
    w.on('message',result=>{
      fs.appendFileSync(file,JSON.stringify(result)+'\n');
      if(++completed%100===0)console.log(queue.length+' remaining');
      next();
    });
    function next(){
      const job=queue.shift();
      if(job)w.postMessage(job);
      else w.terminate().then(resolve,reject);
    }
    next();
  })));
}
if(!isMainThread && require.main===module){
  const factories=new Map();
  parentPort.on('message',async job=>{
    if(!factories.has(job.build))factories.set(job.build,compile(variants[job.build]));
    const factory=factories.get(job.build);
    const {trace,actions,costs,...result}=await run(factory,job);
    if(job.seed===1){
      const plain=await run(factory,job,false);
      assert.deepEqual(plain.trace,trace);
      assert.equal(plain.winner,result.winner);
    }
    const counters=[{},{}];
    for(const [seat,turn,name] of actions){
      const stats=counters[seat==='human'?0:1];
      if(['Ultra Ball','Iono','Judge',"Lillie's Determination","Professor's Research",'Shauna'].includes(name))
        stats[name]=(stats[name]||0)+1;
      if(name==='Ultra Ball'){
        const c=costs.find(c=>c.turn===turn&&!c.used);
        assert.equal(c?.paid,2);
        c.used=true;
        stats.live=(stats.live||0)+c.live;
      }
    }
    assert.ok(costs.every(c=>c.used));
    parentPort.postMessage({...job,...result,counters});
  });
}else if(require.main===module){
  const group=process.argv[2];
  batch(group,Number(process.argv[3]||6),'study/'+group+'.jsonl').catch(e=>{console.error(e);process.exit(1)});
}
module.exports={variants,jobs,id,read,comparisons};
