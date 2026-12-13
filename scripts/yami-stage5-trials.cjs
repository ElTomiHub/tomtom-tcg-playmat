const fs=require('node:fs'),assert=require('node:assert/strict');
const {isMainThread,parentPort}=require('node:worker_threads');
const {source,fast,read,save,instance,pool}=require('./yami-3b-lab.cjs');
const {root,games,file,pin}=require('./yami-stage5-collect.cjs');
const {adapt}=require('./yami-stage4-action.cjs');
const {unpack}=require('./yami-stage4-collect.cjs');
const {rollout}=require('./yami-stage4-trials.cjs');
const {intervene}=require('./yami-stage5-action.cjs');
function factory(){
  const html=source('index.html'),stop=html.indexOf('</script>',html.indexOf('<script>'));
  const extra=[adapt,intervene].map(f=>'\n;('+f.toString()+')();').join('');
  return fast(html.slice(0,stop)+extra+html.slice(stop));
}
function plan(h,s){
  h.lab.reset(structuredClone(s),()=>{throw Error('Random target choice')},'run');
  return h.lab.candy(s.base,s.observations[0].id);
}
async function evaluate(h,s,seed,panel){
  const lab=h.lab,setup=panel==='discovery'||panel==='validation';
  lab.plan=panel==='candy'?plan(h,s):null;
  // Some legacy attacks omit attackerId and dispatch from the Active.
  lab.attacker=s.base.pokemon||s.game.players.codex.active.id;
  lab.repeat=setup?s.base:null;lab.pending=null;
  const rows=s.observations.map(x=>({...x,a:0,b:0,gain:0,loss:0,draw:0,repeated:0}));
  for(let k=0;k<20;k++){
    const a=await rollout(h,s,seed+k);
    for(const row of rows){
      lab.repeated=null;
      // A non-triggering rule leaves the saved decision untouched.
      const noop=lab.plan&&!lab.plan.trigger;
      const b=noop?a:await rollout(h,s,seed+k,row);
      if(setup){
        assert(!lab.pending&&lab.repeated,'Setup failed to reach the locked move');
        assert.equal(JSON.stringify(lab.repeated),JSON.stringify(s.base));
        row.repeated++;
      }
      if(!k){row.target=noop?'Keep Dragonair':b.target;row.action=a.action;}
      row.a+=a.won;row.b+=b.won;row.gain+=+(a.won<b.won);row.loss+=+(a.won>b.won);
      row.draw+=a.draw+b.draw;
    }
  }
  return {rows,plan:lab.plan};
}
function queue(panel){
  const ids=[];
  for(const [i,job] of games.entries()){
    if(panel&&job.panel!==panel)continue;
    const batch=read(file('snap',i));assert.deepEqual(batch.job,job);
    assert(batch.snaps.length<1000);
    for(let j=0;j<batch.snaps.length;j++)ids.push(i*1000+j);
  }
  if(panel)assert(games.some(j=>j.panel===panel));
  return ids;
}
if(require.main===module){
  if(isMainThread){
    pin();fs.mkdirSync(root+'ab',{recursive:true});
    const list=queue(process.argv[3]).filter(n=>!fs.existsSync(file('ab',n)));
    pool('stage5',list,Number(process.argv[2]||6),{script:__filename}).catch(e=>{console.error(e);process.exit(1)});
  }else{
    const make=factory();
    let prior=-1,h,batch;
    parentPort.on('message',async n=>{
      const i=Math.floor(n/1000),j=n%1000;
      try{
        if(prior!==i){batch=read(file('snap',i));h=instance(make,batch.job);prior=i;}
        const snap=unpack(batch.snaps[j]),seed=610000000+n*20;
        const result=await evaluate(h,snap,seed,batch.job.panel);
        save(file('ab',n),{i,j,seed,trace:batch.digest,...result});
        parentPort.postMessage(result.rows.length);
      }catch(e){parentPort.postMessage({i,j,error:e.stack})}
    });
  }
}
module.exports={factory,evaluate,queue,plan};
