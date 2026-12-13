// Stage 4 uses the frozen review HTML. Snapshots are local, never embedded in the app.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {isMainThread,parentPort,workerData}=require('node:worker_threads');
const {play,describe}=require('./yami-playtest.cjs');
const {instrument}=require('./yami-audit.cjs');
const {fixture}=require('./yami-profiles.cjs');
const {read,save,pool,digest}=require('./yami-3b-lab.cjs');
const root='stage4/';
const cards=['Hatterene V','Super Rod','Jacinthe','Rare Candy','Brave Bangle','Lucky Ice Pop','Energy Switch','Switch M6A','Perrin','Mega Dragonite ex','Tatsugiri','Pokémon Catcher'];
function name(c){
  if(c.name==='Switch')return c.setCode==='M6A'?'Switch M6A':null;
  return c.name==='Pokemon Catcher'?'Pokémon Catcher':c.name;
}
const games=[];
for(let i=0;i<20;i++)for(let [k,pair] of ['HI','ZD','P'+'HIZD'[i%4]].entries()){
  games.push({pair:i%2?[...pair].reverse().join(''):pair,seed:751301+i+100*k,style:['aggro','balanced','control'][(i+k)%3]});
}
const file=(dir,i)=>root+dir+'/'+i+'.gz';
function pack(s){
  const h=s.history;
  return {...s,history:h?{...h,values:[...h.values]}:null};
}
function unpack(s){if(s.history)s.history.values=new Map(s.history.values);return s;}
function pending(r,options,wanted=cards){
  const g=r.api.state();
  const byName=new Map();
  for(const c of g.players.codex.hand){
    const card=name(c);
    if(!wanted.includes(card)||byName.has(card))continue;
    const option=options.find(o=>o.id===c.id);
    assert(option,card);
    byName.set(card,{card,id:c.id,legal:option.legal,print:c.setCode+' '+c.cardNumber});
  }
  if(!byName.size)return null;
  const fields=vm.runInContext('({history:aiDepartures.get(game),count:localAiActionCount+1})',r.context);
  return structuredClone({game:g,...fields,observations:[...byName.values()]});
}
function finish(snapshot,classified,a){
  const key=a?.card?name(a.card):null;
  for(const o of snapshot.observations){
    const q=classified.options.find(x=>x.id===o.id);
    o.reason=o.card===key?'SELECTED':q.reason;
    o.detail=q.detail;
  }
  snapshot.base=describe(a);
  snapshot.action=a?.card?.name||a?.name||a?.abilityName||a?.type;
  return snapshot;
}
async function collect(i){
  const job=games[i],snaps=[],observations=[];
  const settings={cache:true,yamiDifficulty:'master',yamiStyle:job.style};
  const r=await play(fixture(job.pair),job.seed,true,{...settings,audit:h=>{
    const audit=instrument(h);let snap;
    return {before(s){const q=audit.before(s);snap=pending(h,q.options);return q;},
      after(q,a,step){
        const classified=audit.after(q,a,step);
        if(snap){
          finish(snap,classified,a);
          observations.push(...snap.observations);
          snap.observations=snap.observations.filter(o=>o.legal&&o.reason!=='SELECTED');
          if(snap.observations.length)snaps.push(pack(snap));
        }
        return classified;
      }};
  }});
  assert(!r.error,r.error);
  const control=await play(fixture(job.pair),job.seed,false,settings);
  assert.equal(digest(control.trace),digest(r.trace));
  assert.equal(control.winner,r.winner);
  save(file('snap',i),{job,observations,snaps,digest:digest(r.trace)});
  return snaps.length;
}
if(require.main===module){
  if(isMainThread){
    fs.mkdirSync(root+'snap',{recursive:true});
    const queue=games.map((_,i)=>i).filter(i=>!fs.existsSync(file('snap',i)));
    pool('collect',queue,Number(process.argv[2]||5),{script:__filename}).catch(e=>{console.error(e);process.exit(1)});
  }else parentPort.on('message',async i=>{
    try{parentPort.postMessage(await collect(i));}catch(e){parentPort.postMessage({i,error:e.stack})}
  });
}
module.exports={cards,games,file,root,name,pack,unpack,pending,finish};
