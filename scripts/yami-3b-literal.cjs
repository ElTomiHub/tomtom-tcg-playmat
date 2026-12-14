// Literal-line sensitivity. The production A/B in yami-3b-lab lets strategy
// overrides run after the first action. Also measure following the proposed
// steps straight through, provided each is legal on the actual resulting board.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {isMainThread,parentPort,workerData}=require('node:worker_threads');
const {fast,source,sub,originals,instance,continuation,unpack,read,save,id,root,pool}=require('./yami-3b-lab.cjs');
function follow(){
  const lab=globalThis.lab;
  const legacy=chooseLocalAiAction;
  chooseLocalAiAction=()=>{
    if(lab.mode==='B'){
      lab.pending=[];
      const a=legacy();
      lab.turn=game.turnNumber;
      if(a.pattern==='energy'){
        lab.pending=a.studySteps.slice(1);
        lab.pending.push({type:'attack',name:a.line.at(-1)});
      }else if(a.pattern==='search'){
        const fetched=a.targetId.searchId;
        for(const label of a.line.slice(1))lab.pending.push(label.startsWith('Bench ')?
          {type:'bench',id:fetched}:{type:'evolve',id:a.line[1]===label?fetched:null,name:label.slice(7)});
      }else throw Error('Review new pattern');
      return a;
    }
    if(lab.turn!==game.turnNumber || !lab.pending?.length)return legacy();
    const p=player('codex');
    while(lab.pending.length){
      const a=lab.pending.shift();
      if(a.type==='attack'){
        const hit=playableAttacks('codex').find(x=>x.attack.name===a.name);
        if(hit){
          const n=attackEffectChoiceCount(p.active,hit.attack);
          const discard=aiAttackDiscardPayment(p.active,n,hit.attack);
          if(discard?.length===n)return {type:'attack',attackerId:p.active.id,index:hit.index,
            name:hit.attack.name,discardEnergyIds:discard.map(e=>e.id)};
        }
      }else if(a.type==='trainer'){
        const card=p.hand.find(c=>c.id===a.card.id);
        if(card && canPlayTrainerEffect(card,'codex')){
          const t=a.targetId,team=[p.active,...p.bench];
          if(typeof t==='object' ? team.some(c=>c.id===t.sourceId && c.energy.some(e=>e.id===t.energyId)) &&
            team.some(c=>c.id===t.destinationId && c.id!==t.sourceId) : p.bench.some(c=>c.id===t))
            return {...a,card};
        }
      }else if(a.type==='retreat'){
        const target=p.bench.find(c=>c.id===a.target.id);
        if(target && canRetreatPokemon(p.active,'codex'))return {type:'retreat',target};
      }else if(a.type==='bench'){
        if(p.bench.some(c=>c.id===a.id))continue;
        const card=p.hand.find(c=>c.id===a.id);
        if(card && basicPokemon(card) && p.bench.length<5)return {type:'bench',card};
      }else if(a.type==='evolve'){
        const card=p.hand.find(c=>a.id?c.id===a.id:c.name===a.name);
        const target=card && [p.active,...p.bench].find(c=>canEvolveNormally('codex',card,c));
        if(target)return {type:'evolve',card,target};
      }
      lab.invalid++;
      lab.pending=[];
    }
    return legacy();
  };
}
function build(){
  let html=sub(source(),'function offer(pattern,first,line,result,adjust=0){',
    'function offer(pattern,first,line,result,adjust=0,steps=[]){');
  html=sub(html,"reason:'I can follow this with ", "studySteps:steps,reason:'I can follow this with ");
  html=sub(html,'result.name],result,-cost);','result.name],result,-cost,actions);');
  const stop=html.indexOf('</script>',html.indexOf('<script>'));
  return fast(html.slice(0,stop)+'\n;('+follow.toString()+')();'+html.slice(stop),true);
}
async function evaluate(make,job,i){
  const snaps=unpack(read(id('snap',i)));
  if(!snaps.length)return [];
  const h=instance(make,job),rows=[];
  for(const [j,p] of snaps.entries()){
    // Reuse the paired B arm only for a two-step Energy line when it already
    // executed the specified attack right after the identical first action.
    if(p.pattern==='energy' && p.line.length===2 && fs.existsSync(id('ab',i))){
      const raw=read(id('ab',i))[j];
      if(raw.followed===20){rows.push({i,j,c:raw.b,invalid:0,reused:true});continue;}
    }
    h.lab.invalid=0;
    let c=0;
    for(let n=0;n<20;n++)c+=(await continuation(h,p,job,100000000+i*20000+j*20+n,'B')).won;
    rows.push({i,j,c,invalid:h.lab.invalid});
  }
  return rows;
}
if(require.main===module){
  if(isMainThread){
    fs.mkdirSync(root+'lines',{recursive:true});
    const list=originals().map((_,i)=>i).slice(0,Number(process.argv[3]||1800)).filter(i=>!fs.existsSync(id('lines',i)));
    pool('lines',list,Number(process.argv[2]||4),{script:__filename}).catch(e=>{console.error(e);process.exit(1)});
  }else{
    const make=build(),jobs=originals();
    parentPort.on('message',async i=>{
      try{const rows=await evaluate(make,jobs[i],i);save(id('lines',i),rows);parentPort.postMessage(rows.length);}
      catch(e){parentPort.postMessage({error:e.stack,i});}
    });
  }
}
module.exports={build,evaluate};
