// Offline only. Compare deployed decisions, not fictional forced moves.
const fs=require('node:fs'),assert=require('node:assert/strict'),z=require('node:zlib');
const {createHash}=require('node:crypto');
const {Worker,workerData,parentPort,isMainThread}=require('node:worker_threads');
const {compile,run}=require('./yami-study.cjs');
const {fixture}=require('./yami-profiles.cjs');
const {createBrowserStub,seededRandom}=require('../tests/integration-harness.cjs');
const {describe}=require('./yami-playtest.cjs');
const root='stage3b/',historical='069828419b5653a6309cdbb3e455f1d5738d1aec';
function source(path=root+'original/index.html'){
  const raw=fs.readFileSync(path,'utf8').replace(/\r?\n/g,'\r\n');
  const hash=createHash('sha1').update('blob '+Buffer.byteLength(raw)+'\0').update(raw).digest('hex');
  if(path!=='index.html')assert.equal(hash,historical);
  return raw.replace(/\r/g,'');
}
const digest=trace=>createHash('sha256').update(JSON.stringify(trace)).digest('hex');
function sub(text,key,value){
  assert.equal(text.split(key).length,2,key);
  return text.replace(key,()=>value);
}
// In the fast harness abort on a rollback instead of copying the whole game
// for the UI. Verify the action/hand/damage digest against all original games.
function speed(){
  const noop=()=>{};
  render=queueMatchAutosave=captureUndoSnapshot=queueCommittedCardMovements=noop;
  recordDiagnostic=persistDeckStats=syncFinishedMatchHistory=noop;
  snapshotResolutionState=()=>({game});
  restoreResolutionState=(_,label)=>{throw Error('Rollback in fast runner: '+label)};
  // These fixtures use immutable print data. Never memoize a projection,
  // a copied attack, a legal-action check, suppression or a board score.
  function once(fn){
    const cache=new Map();
    return key=>{
      if(!cache.has(key))cache.set(key,fn(key));
      return cache.get(key);
    };
  }
  normalizedEnergyType=once(normalizedEnergyType);
  isBasicEnergy=once(isBasicEnergy);
  const cached=fn=>{
    const cache=new WeakMap();
    return c=>{
      if(!c?.meta)return fn(c);
      if(!cache.has(c.meta))cache.set(c.meta,fn(c));
      return cache.get(c.meta);
    };
  };
  itemEffectRuleFor=cached(itemEffectRuleFor);
  supporterEffectRuleFor=cached(supporterEffectRuleFor);
  stadiumEffectRuleFor=cached(stadiumEffectRuleFor);
  toolEffectRuleFor=cached(toolEffectRuleFor);
  isLuminousEnergyCard=cached(isLuminousEnergyCard);
  registeredEnergyType=cached(registeredEnergyType);
  const printed=(fn,key)=>{
    const cache=new WeakMap();
    return (c,a)=>{
      if(!a||!c?.meta?.[key]?.includes(a))return fn(c,a);
      const hit=cache.get(a);
      if(hit?.meta===c.meta)return hit.value;
      const value=fn(c,a);cache.set(a,{meta:c.meta,value});return value;
    };
  };
  attackEffectRuleFor=printed(attackEffectRuleFor,'attacks');
  abilityEffectRuleFor=printed(abilityEffectRuleFor,'abilities');
  const live=livePokemonAbilities,implemented=effectHandlerIsImplemented,checks=new WeakMap();
  livePokemonAbilities=c=>c?.meta?.abilities?.length?live(c):[];
  effectHandlerIsImplemented=(k,e)=>{
    if(!e || typeof e!=='object')return implemented(k,e);
    const hit=checks.get(e);
    if(hit?.kind===k)return hit.value;
    const value=implemented(k,e);checks.set(e,{kind:k,value});return value;
  };
  const lab=globalThis.lab;
  lab.budget=n=>{localAiActionCount=n};
  lab.reset=(snap,random,mode)=>{
    game=snap.game;
    if(snap.history)aiDepartures.set(game,snap.history);
    localAiActionCount=snap.count-1;controlSide='codex';selected=null;
    localAiEnabled=true;pendingEvolutionId=null;lastUndoSnapshot=null;
    attackResolutionPending=false;coinPresentationPending=false;
    engineTestHooks={...engineTestHooks,random};
    lab.mode=mode;
  };
  lab.capture=(base,move)=>{
    if(move && lab.mode==='collect'){
      lab.list.push(structuredClone({game,history:aiDepartures.get(game),count:localAiActionCount,
        base:lab.describe(base),plan:lab.describe(move),pattern:move.pattern,line:move.line,
        margin:move.value-lab.floor,ko:!!move.studyKO,special:hasIonoFanStrategy()||hasPeterDragoniteStrategy()}));
    }
    if(lab.mode==='A'||lab.mode==='B'){
      if(!move)throw Error('Cannot reconstruct intervention');
      const a=lab.mode==='A'?base:move;
      lab.mode='continue';
      return a;
    }
    return move||base;
  };
}
function fast(html,record=false){
  if(record){
    html=sub(html,'return aiPlanTurn(a,profile,history) || a;',
      'const move=aiPlanTurn(a,profile,history);return globalThis.lab.capture(a,move);');
    html=sub(html,'let floor=baseline.value;','let floor=baseline.value;globalThis.lab.floor=floor;');
    html=sub(html,'return best && best.value>floor ? best : null;',
      'globalThis.lab.floor=floor;return best && best.value>floor ? best : null;');
    html=sub(html,'best={...first,pattern,line,value,', 'best={...first,pattern,line,value,studyKO:result.ko,');
  }
  // The Stage 2.5 control predates planner-local caches.
  if(html.includes('function aiPlanTurn('))html=sub(html,'aiPlanLookups=new WeakMap();','aiPlanLookups=null;');
  const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const factory=compile(null,'<script>'+script+'\n;('+speed.toString()+')();</script>');
  return (lab={})=>(...args)=>{args.at(-1).lab=lab;return factory(...args)};
}
function originals(){
  const {games,blob}=JSON.parse(fs.readFileSync('stage3/results/full.json','utf8'));
  assert.equal(blob,historical);assert.equal(games.length,1800);return games;
}
const id=(dir,i)=>root+dir+'/'+i+'.gz';
function save(path,data){fs.writeFileSync(path,z.gzipSync(JSON.stringify(data),{level:1}));}
function read(path){return JSON.parse(z.gunzipSync(fs.readFileSync(path)));}
function pack(snaps){
  return snaps.map(s=>({...s,history:s.history?{turn:s.history.turn,values:[...s.history.values]}:null}));
}
function unpack(snaps){
  for(const s of snaps)if(s.history)s.history.values=new Map(s.history.values);
  return snaps;
}
async function collect(make,job,i,check=false){
  const lab={mode:'collect',list:[],describe};
  const r=await run(make(lab),job);
  assert.equal(digest(r.trace),job.digest,'Trace '+i);
  assert.equal(r.winner,job.winner);
  const n=Object.values(job.timing).reduce((n,t)=>n+t.energy+t.search+t.gust,0);
  assert.equal(lab.list.length,n);
  for(const snap of lab.list)assert.ok(snap.margin>0 && Number.isFinite(snap.margin));
  if(check){
    const signature=s=>[s.count,s.base,s.plan,s.line,s.margin,s.ko,s.game.turnNumber];
    assert.equal(digest(lab.list.map(signature)),digest(read(id('snap',i)).map(signature)));
  }else save(id('snap',i),pack(lab.list));
  return n;
}
async function pool(mode,list,n,extra={}){
  assert.ok(Number.isInteger(n)&&n>0&&n<=24);
  let done=0,total=0;
  const queue=list.slice();
  await Promise.all(Array.from({length:n},()=>new Promise((resolve,reject)=>{
    const w=new Worker(extra.script||__filename,{workerData:{mode}});
    w.on('error',reject);
    w.on('message',x=>{
      if(x.error){console.error(x);process.exit(1);}
      total+=x;
      if(++done%100===0)console.log(mode,done,'/',list.length,total);
      next();
    });
    function next(){if(queue.length)w.postMessage(queue.shift());else w.terminate().then(resolve,reject);}
    next();
  })));
  console.log('Done',mode,done,total);
}
// Pair by decision ID and future RNG seed. The original draw pile, Prizes,
// seat, pivot history and turn budget are held fixed. After the intervention
// both arms go back through the normal Stage 3 dispatcher, including replans.
const preset=request=>{
  const c=request.candidates||[];
  if(request.kind==='cards')return c.slice(0,Math.max(1,Number(request.minCount||0)));
  if(request.kind==='prompt')return request.defaultValue;
  if(request.kind==='confirm')return true;
  return c[0]||null;
};
function instance(make,job){
  const lab={describe};
  const {context}=createBrowserStub();
  const h=make(lab)(context,fixture(job.pair),seededRandom(job.seed),preset,
    {yamiStyle:job.style,yamiDifficulty:'master'},context);
  return {...h,lab};
}
const label=a=>a?.card?.name||a?.name||(a?.type==='retreat'?'Retreat':a?.type);
function lineType(p){
  if(p.pattern==='search')return p.line.slice(1).map(x=>x.split(' ')[0].toLowerCase()).join('+');
  if(p.pattern==='gust')return 'gust+attack';
  return [...p.line.slice(0,-1).map(x=>x==='Energy Switch'?'transfer':x==='Switch'?'switch':
    x==='Retreat'?'retreat':'attach'),'attack'].join('+');
}
async function continuation({lab,ai,promote,get},snap,job,seed,arm){
  const next=seededRandom(seed);
  let calls=0;
  lab.reset(structuredClone(snap),()=>{calls++;return next()},arm);
  const first=ai.prepare();
  lab.budget(snap.count-1);
  const me=snap.game.yamiDifficulty,other=Object.values(job.tiers).find(t=>t!==me);
  assert(other);
  const trace=[];
  let own=true;
  for(let i=0;i<150 && get().phase!=='finished';i++){
    if(i)own=ai.prepare()===first;
    const turn=get().turnNumber;
    get().yamiDifficulty=own?me:other;
    assert.equal(get().phase,'play');
    for(let j=0;j<26;j++){
      const a=await ai.step(),g=get();
      if(!i && !j){
        assert.equal(lab.mode,'continue');
        assert.equal(JSON.stringify(describe(a)),JSON.stringify(arm==='A'?snap.base:snap.plan));
      }
      if(!i && trace.length<snap.line.length)trace.push(label(a));
      if(g.pendingPromotion==='you')await promote();
      if(get().phase!=='play'||get().turn!=='codex'||get().turnNumber!==turn)break;
      if(j===25)throw Error('Turn stalled');
    }
  }
  const g=get();
  assert.equal(g.phase,'finished');assert(!g.matchCancelled);
  return {won:Number(g.winner===(own?'codex':'you')),draw:Number(!['codex','you'].includes(g.winner)),
    random:calls,followed:trace.join('|')===snap.line.join('|')};
}
async function compare(make,job,i,n=20,snaps=unpack(read(id('snap',i))),seedBase=100000000){
  const rows=[];
  if(!snaps.length)return rows;
  const h=instance(make,job);
  for(const [j,p] of snaps.entries()){
    assert(j<1000);
    const firstSeed=seedBase+i*20000+j*20;
    const row={i,j,firstSeed,tier:p.game.yamiDifficulty,turn:p.game.turnNumber,step:p.count,
      pattern:p.pattern,type:lineType(p),margin:p.margin,ko:p.ko,special:p.special,line:p.line,
      same:JSON.stringify(p.base)===JSON.stringify(p.plan),a:0,b:0,draws:0,better:0,worse:0,followed:0,random:0};
    for(let rep=0;rep<n;rep++){
      const a=await continuation(h,p,job,firstSeed+rep,'A');
      const b=await continuation(h,p,job,firstSeed+rep,'B');
      row.a+=a.won;row.b+=b.won;row.draws+=a.draw+b.draw;
      row.better+=Number(b.won>a.won);row.worse+=Number(b.won<a.won);
      row.followed+=Number(b.followed);row.random+=Number(a.random+b.random>0);
      if(row.same)assert.equal(a.won,b.won);
    }
    rows.push(row);
  }
  return rows;
}
function launch(mode){
  const jobs=originals(),make=fast(source(),true);
  parentPort.on('message',async i=>{
    try{
      if(mode==='snap')return parentPort.postMessage(await collect(make,jobs[i],i));
      await collect(make,jobs[i],i,true);
      const rows=await compare(make,jobs[i],i);
      save(id(mode,i),rows);parentPort.postMessage(rows.length);
    }
    catch(e){parentPort.postMessage({error:e.stack,i})}
  });
}
if(require.main===module){
  if(!isMainThread)launch(workerData.mode);
  else{
    const [mode='snap',n='6',limit='1800']=process.argv.slice(2);
    assert(['snap','ab'].includes(mode));
    fs.mkdirSync(root+mode,{recursive:true});
    const list=originals().map((_,i)=>i).slice(0,+limit).filter(i=>!fs.existsSync(id(mode,i)));
    pool(mode,list,+n).catch(e=>{console.error(e);process.exit(1)});
  }
}
module.exports={compare,instance,continuation,unpack,fast,source,sub,originals,root,id,read,save,digest,pool};
