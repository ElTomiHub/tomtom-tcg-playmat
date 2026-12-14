// Run from the repo root. Controls use the exact archived Stage 2.5 engine.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const {createHash}=require('node:crypto');
const {compile,run}=require('./yami-study.cjs');
const {jobs}=require('./yami-study-batch.cjs');
const variants=['before','full','no-energy','no-search','no-gust'];
const mirrors=jobs('original').filter(j=>j.tiers).flatMap(({build,seed,...j})=>
  [371900,371910].map(start=>({...j,seed:start+seed})));
function prepare(group){
  assert(variants.includes(group));
  const raw=fs.readFileSync(group==='before'?'stage3/stage25.html':'index.html','utf8').replace(/\r?\n/g,'\r\n');
  const blob=createHash('sha1').update('blob '+Buffer.byteLength(raw)+'\0').update(raw).digest('hex');
  if(group==='before')assert.equal(blob,'844ba956705e05e8dc381036b5ca8da303fd5995');
  let html=raw.replace(/\r/g,'');
  if(group!=='before'){
    const marker='function aiPlanTurn(';
    assert.equal(html.split(marker).length,2);
    html=html.replace(marker,'function aiPlanTurn(...args){const t=performance.now();const r=timedPlan(...args);'+
      'const m=globalThis.measure;if(m)m.push([game.yamiDifficulty,performance.now()-t,r?.pattern]);return r;}function timedPlan(');
    if(group!=='full'){
      const key="enabled('"+group.slice(3)+"')";
      assert.equal(html.split(key).length,2);
      html=html.replace(key,'false');
    }
  }
  const make=compile(null,html),times=[];
  return {blob,times,factory(...args){args.at(-1).measure=times;return make(...args)}};
}
async function game(config,job){
  const {factory,times}=config;
  times.length=0;
  const {winner,turns,actions,rollbacks,trace}=await run(factory,job);
  const digest=createHash('sha256').update(JSON.stringify(trace)).digest('hex');
  const timing={};
  for(const [tier,ms,selected] of times){
    const t=timing[tier]??={count:0,sum:0,max:0,energy:0,search:0,gust:0};
    t.count++;t.sum+=ms;t.max=Math.max(t.max,ms);
    if(selected)t[selected]++;
  }
  const moves=actions.filter(x=>x[2]==='Energy Switch').map(x=>job.tiers[x[0]]);
  return {...job,winner,turns,rollbacks,moves,timing,digest};
}
async function batch(group,n){
  assert(Number.isInteger(n) && n>=1 && n<=32);
  fs.mkdirSync('stage3/results',{recursive:true});
  const {blob}=prepare(group),queue=mirrors.map((job,i)=>({job,i})),games=[];
  // Independent pattern limits. Removing an unchosen pattern cannot affect
  // any step of a deterministic game. Re-run a cross-check sample anyway.
  let reference;
  if(group.startsWith('no-')){
    reference=JSON.parse(fs.readFileSync('stage3/results/full.json','utf8'));
    assert.equal(reference.blob,blob);
    for(let i=queue.length-1;i>=0;i--){
      const full=reference.games[i];
      const selected=Object.values(full.timing).some(s=>s[group.slice(3)]);
      if(!selected && i%17!==0){
        games[i]={...full,timing:{},reused:true};
        queue.splice(i,1);
      }
    }
  }
  console.log(group,queue.length,'scheduled');
  await Promise.all(Array.from({length:n},()=>new Promise((resolve,reject)=>{
    const w=new Worker(__filename,{workerData:group});
    w.on('error',reject);
    w.on('message',({i,result})=>{
      if(reference && !Object.values(reference.games[i].timing).some(s=>s[group.slice(3)])){
        assert.equal(result.digest,reference.games[i].digest);
        assert.equal(result.winner,reference.games[i].winner);
        result.rechecked=true;
      }
      games[i]=result;
      if(queue.length%150===0)console.log(group,queue.length);
      next();
    });
    function next(){if(queue.length)w.postMessage(queue.shift());else w.terminate().then(resolve,reject)}
    next();
  })));
  assert.equal(games.length,1800);
  fs.writeFileSync('stage3/results/'+group+'.json',JSON.stringify({blob,games}));
}
if(!isMainThread){
  const config=prepare(workerData);
  parentPort.on('message',async ({job,i})=>parentPort.postMessage({i,result:await game(config,job)}));
}else if(require.main===module)(async()=>{
  for(const g of process.argv[2]==='all'?variants.slice(1):[process.argv[2]])await batch(g,Number(process.argv[3]||6));
})();
module.exports={variants,mirrors,prepare,game};
