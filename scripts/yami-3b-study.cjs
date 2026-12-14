// Offline Stage 3b controlled comparisons. No experiment flags in the app.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {Worker,workerData,parentPort,isMainThread}=require('node:worker_threads');
const {fast,source,sub,root,digest}=require('./yami-3b-lab.cjs');
const {run}=require('./yami-study.cjs');
const {jobs}=require('./yami-study-batch.cjs');
const historical=()=>require('./yami-batch.cjs').jobs();
const features=['baseline','fetch','reserve','setup','targets','live','quota'];
const margins=[0,20,40,80],settings=margins.flatMap(m=>['open-'+m,'guard-'+m]);
const policies=['baseline','candidate'];
function ablate(html,key){
  assert(features.includes(key));
  const gate="game.yamiDifficulty==='competitor'";
  const insert=(fn,body)=>sub(html,fn,fn+' if('+gate+')'+body);
  if(key==='fetch')return sub(html,"if(!parent && stage==='stage 1' && slots>0 && searches.length)",
    "if(game.yamiDifficulty!=='competitor' && !parent && stage==='stage 1' && slots>0 && searches.length)");
  if(key==='reserve')return insert('function aiResetReserve(hand) {','return 0;');
  if(key==='setup'){
    const k="game.yamiDifficulty!=='casual' && (ionoFan || peter || gen || chien || djinn || skeleridge) && style === 'control'";
    return sub(insert('function aiBeforeHandReset(card) {','return null;'),k,k.replace("!=='casual'","==='master'"));
  }
  if(key==='targets')return sub(html,"return game.yamiDifficulty==='casual' ? eligible : eligible.sort",
    "return game.yamiDifficulty!=='master' ? eligible : eligible.sort");
  if(key==='quota')return sub(html,'const eligible=cards.filter(card=>score(card)>=0);',
    'const eligible=cards.filter(card=>'+gate+' || score(card)>=0);');
  if(key==='live')return insert('function aiLiveHandCount(hand) {','return hand.length;');
  return html;
}
function sweep(html,key){
  assert(settings.includes(key));
  const [gate,minimum]=key.split('-');
  const guard=gate==='guard'?
    "if(pattern==='energy' && (hasIonoFanStrategy() || hasPeterDragoniteStrategy()) && !result.ko)return;":"";
  html=sub(html,'const value=result.value+adjust;',
    'const value=result.value+adjust;'+guard+'if(value-floor<'+minimum+')return;');
  // The usual search target can raise the fallback after another offer.
  html=sub(html,'return best && best.value>floor ? best : null;',
    'return best && best.value>floor && best.value-floor>='+minimum+' ? best : null;');
  return html;
}
function mirrors(start){
  return jobs('original').filter(j=>j.tiers).flatMap(({seed,build,...rest})=>
    [start+seed,start+10+seed].map(seed=>({...rest,seed})));
}
function schedule(group){
  if(group==='tiers')return mirrors(461100).filter(j=>Object.values(j.tiers).includes('competitor'));
  if(group==='final')return mirrors(480800);
  if(group==='sweep'||group==='regression'){
    const fresh=[];
    for(let seed=501201;seed<=501300;seed++)for(const style of ['aggro','balanced','control'])
      for(const pair of ['HI','IH'])fresh.push({pair,style,seed});
    return [...historical().filter(j=>['HI','IH'].includes(j.pair)),...fresh];
  }
  throw Error(group);
}
const variants=group=>group==='tiers'?features:group==='sweep'?settings:group==='regression'?['candidate']:policies;
function make(group,key){
  const html=key==='candidate'?source('index.html'):source();
  const code=group==='tiers'?ablate(html,key):group==='sweep'?sweep(html,key):html;
  const lab={};
  const marker='return aiPlanTurn(a,profile,history) || a;';
  const measured=code.includes(marker)?sub(code,marker,
    'const selectedLine=aiPlanTurn(a,profile,history);if(selectedLine)globalThis.lab.count++;return selectedLine||a;'):sub(code,'return aiAcceptPlan(plan) ? plan : a;',
    'if(aiAcceptPlan(plan)){globalThis.lab.count++;return plan;}return a;');
  return {factory:fast(measured)(lab),lab};
}
async function runJob(config,job){
  const {factory,lab}=config;
  lab.count=0;
  const r=await run(factory,job);
  return {winner:r.winner,turns:r.turns,trace:digest(r.trace),moves:r.actions.filter(a=>a[2]==='Energy Switch').length,
    interventions:lab.count,rollbacks:r.rollbacks};
}
async function batch(group,n){
  const originals=schedule(group),keys=variants(group);
  fs.mkdirSync(root+group,{recursive:true});
  for(const key of keys){
    if(process.argv[4] && key!==process.argv[4])continue;
    const name=root+group+'/'+key+'.json';
    if(fs.existsSync(name))continue;
    const rows=[],queue=originals.map((job,i)=>({i,job}));
    await Promise.all(Array.from({length:n},()=>new Promise((resolve,reject)=>{
      const w=new Worker(__filename,{workerData:{group,key}});
      w.on('error',reject);
      w.on('message',({i,result,error})=>{
        if(error){console.error(key,i,error);process.exit(1);}
        assert.ok(Number.isInteger(i) && result?.winner && !rows[i]);
        rows[i]=result;
        if(queue.length && queue.length%300===0)console.log(key,queue.length,'left');
        next();
      });
      function next(){if(queue.length)w.postMessage(queue.shift());else w.terminate().then(resolve,reject)}
      next();
    })));
    assert.equal(rows.length,originals.length);
    fs.writeFileSync(name,JSON.stringify(rows));
    console.log(group,key,rows.length);
  }
}
if(require.main===module){
  if(isMainThread)batch(process.argv[2],Number(process.argv[3]||4)).catch(e=>{console.error(e);process.exit(1)});
  else{
    const cfg=make(workerData.group,workerData.key);
    parentPort.on('message',async ({job,i})=>{
      try{parentPort.postMessage({i,result:await runJob(cfg,job)});}
      catch(e){parentPort.postMessage({i,error:e.stack});}
    });
  }
}
module.exports={schedule,features,margins,settings,policies,variants,make,runJob,ablate,sweep};
