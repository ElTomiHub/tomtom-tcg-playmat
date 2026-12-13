// Offline only. See docs/yami-stage-5-protocol.md for the locked samples.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {isMainThread,parentPort}=require('node:worker_threads');
const {play}=require('./yami-playtest.cjs');
const {fixture}=require('./yami-profiles.cjs');
const {instrument}=require('./yami-audit.cjs');
const {pack,pending,finish}=require('./yami-stage4-collect.cjs');
const {read,save,pool,digest}=require('./yami-3b-lab.cjs');
const setup=['Nest Ball','Electric Generator','Energy Search','Great Ball','Clavel','Ultra Ball'];
const extensions=['Hatterene V','Lucky Ice Pop','Pokémon Catcher'];
const games=[],root='stage5/';
const file=(dir,id)=>root+dir+'/'+id+'.gz';
function schedule(panel,start,pairs,rounds){
  for(let i=0;i<rounds;i++)for(const [k,pair] of pairs.entries()){
    games.push({panel,seed:start+i*pairs.length+k,style:['aggro','balanced','control'][(i+k)%3],
      pair:(i+k)%2?pair[1]+pair[0]:pair});
  }
}
for(const [panel,start,n] of [['discovery',851001,6],['validation',852001,18]])
  schedule(panel,start,['HI','IZ','ZD','DP','PH'],n);
schedule('candy',853001,['PH','PI','PZ','PD'],5);
schedule('extension',854001,['PZ'],60);
function pin(){
  const html=fs.readFileSync('index.html','utf8').replace(/\r?\n/g,'\r\n');
  const blob=createHash('sha1').update('blob '+Buffer.byteLength(html)+'\0').update(html).digest('hex');
  assert.equal(blob,'cf07978349051a3c093c131db959ea089a56b3f6','Run in a clean Yami 3d checkout');
  return blob;
}
function keep(s,a,step,job,after){
  const p=s.game.players.codex;
  const legal=s.observations.filter(x=>x.legal&&x.reason!=='SELECTED');
  if(job.panel==='extension')return legal.filter(o=>o.card==='Lucky Ice Pop'?p.deckName==='Peter Dragonite':/Psy Zoo/.test(p.deckName));
  if(job.panel==='candy')return a.type==='evolve'&&a.card.name==='Dragonair'&&a.target.name==='Dratini'?
    legal.filter(x=>x.card==='Rare Candy'):[];
  const ko=step.log.some(m=>/was Knocked Out/i.test(m))&&after.players.codex.prizes.length<p.prizes.length;
  s.ko=ko;s.guaranteed=!!a.guaranteedKnockout;
  if(!['attack','end_turn'].includes(a.type)&&!ko)return [];
  s.kind=a.type==='attack'?'attack':a.type==='end_turn'?'end':'otherKO';
  if(s.count>=24)return [];
  return legal.filter(x=>!(x.card==='Clavel'&&a.type==='supporter')&&x.id!==a.card?.id)
    .sort((a,b)=>setup.indexOf(a.card)-setup.indexOf(b.card));
}
async function collect(i){
  const job=games[i],snaps=[],info={dragonair:0,attacks:0,ends:0,otherKO:0,capped:0};
  const wanted=job.panel==='candy'?['Rare Candy']:job.panel==='extension'?extensions:setup;
  const settings={cache:true,yamiDifficulty:'master',yamiStyle:job.style};
  const r=await play(fixture(job.pair),job.seed,true,{...settings,audit:h=>{
    const audit=instrument(h);let snap;
    return {before(s){
      const q=audit.before(s);
      snap=pending(h,q.options,wanted);
      return q;
    },after(q,a,step){
      const classified=audit.after(q,a,step);
      if(a?.type==='evolve'&&a.card.name==='Dragonair')info.dragonair++;
      if(a?.type==='attack')info.attacks++;
      if(a?.type==='end_turn')info.ends++;
      if(snap&&a){
        finish(snap,classified,a);
        snap.observations=keep(snap,a,step,job,h.api.state());
        if(snap.kind==='otherKO')info.otherKO++;
        if(snap.kind&&snap.count>=24)info.capped++;
        if(snap.observations.length)snaps.push(pack(snap));
      }
      return classified;
    }};
  }});
  assert(!r.error,r.error);
  const plain=await play(fixture(job.pair),job.seed,false,settings);
  assert(!plain.error,plain.error);
  assert.equal(digest(plain.trace),digest(r.trace));assert.equal(plain.winner,r.winner);
  save(file('snap',i),{job,info,snaps,digest:digest(r.trace)});
  return snaps.length;
}
function batches(){
  return games.map((job,i)=>{
    const batch=read(file('snap',i));assert.deepEqual(batch.job,job);
    assert(batch.snaps.length<1000);return batch;
  });
}
if(require.main===module){
  if(isMainThread){
    pin();fs.mkdirSync(root+'snap',{recursive:true});
    const queue=games.map((_,i)=>i).filter(i=>!fs.existsSync(file('snap',i)));
    pool('collect',queue,Number(process.argv[2]||6),{script:__filename})
      .catch(e=>{console.error(e);process.exit(1)});
  }else parentPort.on('message',async i=>{
    try{parentPort.postMessage(await collect(i));}catch(e){parentPort.postMessage({i,error:e.stack})}
  });
}
module.exports={games,root,file,keep,setup,extensions,pin,batches};
