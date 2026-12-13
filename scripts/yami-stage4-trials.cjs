const fs=require('node:fs'),assert=require('node:assert/strict');
const {isMainThread,parentPort}=require('node:worker_threads');
const {source,fast,read,save,instance,pool,sub}=require('./yami-3b-lab.cjs');
const {root,games,file,unpack}=require('./yami-stage4-collect.cjs');
const {describe}=require('./yami-playtest.cjs');
const {seededRandom}=require('../tests/integration-harness.cjs');
const {adapt}=require('./yami-stage4-action.cjs');
function factory(html=source('index.html')){
  const rod='recycle && hasDjinnStrategy() ? djinnRodChoices(candidates,maximum) :';
  html=sub(html,rod,'recycle && card.id===globalThis.lab.id ? globalThis.lab.rod(candidates,maximum) : '+rod);
  const stop=html.indexOf('</script>',html.indexOf('<script>'));
  return fast(html.slice(0,stop)+'\n;('+adapt.toString()+')();'+html.slice(stop));
}
async function rollout(h,snap,seed,forced){
  const {lab,ai,get,promote}=h;
  const rng=seededRandom(seed);
  let calls=0;
  lab.reset(structuredClone(snap),()=>{calls++;return rng()},'run');
  lab.id=forced?.id;lab.first=true;lab.target=null;
  const start=ai.prepare();lab.budget(snap.count-1);
  let own=true,first,log,after;
  for(let i=0;i<150&&get().phase!=='finished';i++){
    if(i)own=ai.prepare()===start;
    const turn=get().turnNumber;
    assert.equal(get().phase,'play');
    for(let j=0;j<26;j++){
      const action=await ai.step(),g=get();
      if(i===0&&j===0){
        first=describe(action);
        if(forced){
          assert.equal(action.card?.id,forced.id);
          const p=g.players.codex;
          const remaining=p.hand.some(c=>c.id===forced.id);
          assert(!remaining||forced.card==='Lucky Ice Pop','Held after intervention '+forced.card);
        }else if(snap.base)assert.equal(JSON.stringify(first),JSON.stringify(snap.base));
        log=g.log.slice(0,Math.max(0,g.log.length-snap.game.log.length)).map(x=>x.message);
        after=action.card?.name||action.name||action.abilityName||action.type;
      }
      if(g.pendingPromotion==='you')await promote();
      if(get().phase!=='play'||get().turn!=='codex'||get().turnNumber!==turn)break;
      if(j===25)throw Error('Stalled');
    }
  }
  const g=get();
  assert.equal(g.phase,'finished');assert(!g.matchCancelled);
  return {won:Number(g.winner===(own?'codex':'you')),draw:Number(!['codex','you'].includes(g.winner)),calls,
    target:lab.target,action:after,log};
}
async function evaluate(h,snap,seed){
  const outcomes=snap.observations.map(x=>({...x,a:0,b:0,gain:0,loss:0,draw:0,random:0}));
  for(let n=0;n<20;n++){
    // Share the identical A run for all unused cards in this exact decision.
    const a=await rollout(h,snap,seed+n);
    for(const row of outcomes){
      const b=await rollout(h,snap,seed+n,row);
      if(n===0){row.target=b.target;row.action=a.action;}
      row.a+=a.won;row.b+=b.won;row.gain+=+(a.won<b.won);row.loss+=+(a.won>b.won);
      row.draw+=a.draw+b.draw;row.random+=+(a.calls+b.calls>0);
    }
  }
  return outcomes;
}
function queue(){
  const ids=[];
  for(let i=0;i<games.length;i++){
    const batch=read(file('snap',i));
    assert.deepEqual(batch.job,games[i]);assert(batch.snaps.length<1000);
    for(let j=0;j<batch.snaps.length;j++)ids.push(i*1000+j);
  }
  return ids;
}
if(require.main===module){
  if(isMainThread){
    fs.mkdirSync(root+'ab',{recursive:true});
    const list=queue().filter(n=>!fs.existsSync(file('ab',n))||
      read(file('ab',n)).result.some(r=>r.card==='Super Rod'&&r.target==='resolver'));
    pool('cards',list,Number(process.argv[2]||6),{script:__filename}).catch(e=>{console.error(e);process.exit(1)});
  }else{
    const make=factory();
    let prior=-1,h,batch;
    parentPort.on('message',async n=>{
      const i=Math.floor(n/1000),j=n%1000;
      try{
        if(prior!==i){batch=read(file('snap',i));h=instance(make,batch.job);prior=i;}
        const snap=unpack(batch.snaps[j]),seed=400000000+n*20;
        const result=await evaluate(h,snap,seed);
        save(file('ab',n),{i,j,seed,trace:batch.digest,result,turn:snap.game.turnNumber,count:snap.count,
          deck:snap.game.players.codex.deckName});
        parentPort.postMessage(result.length);
      }catch(e){parentPort.postMessage({i,j,error:e.stack})}
    });
  }
}
module.exports={factory,rollout,evaluate,queue};