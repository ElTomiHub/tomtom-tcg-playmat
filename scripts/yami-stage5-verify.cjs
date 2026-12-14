// Independent prefix check. Stop just after B's locked move and check the
// actual turn transition, including attacks from the Bench and promotions.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {factory}=require('./yami-stage5-trials.cjs');
const {games,file,pin,root}=require('./yami-stage5-collect.cjs');
const {unpack}=require('./yami-stage4-collect.cjs');
const {read,instance}=require('./yami-3b-lab.cjs');
const {describe}=require('./yami-playtest.cjs');
const {seededRandom}=require('../tests/integration-harness.cjs');
async function check(h,s,card,seed){
  const {lab,get,ai}=h;
  lab.reset(structuredClone(s),seededRandom(seed),'run');
  lab.id=card.id;lab.first=true;lab.repeat=s.base;lab.repeated=lab.plan=lab.pending=null;
  lab.attacker=s.base.pokemon||get().players.codex.active.id;
  ai.prepare();lab.budget(s.count-1);
  const p=get().players.codex,n=p.deck.length;
  const move=await ai.step();
  assert.equal(move.card.id,card.id);
  assert(!p.hand.find(c=>c.id===card.id));
  const whiff=n===p.deck.length;
  assert.equal(get().turnNumber,s.game.turnNumber);
  assert.equal(get().turn,'codex');
  const repeated=await ai.step(),g=get();
  assert.deepEqual(JSON.parse(JSON.stringify(describe(repeated))),s.base);
  assert(!lab.pending);
  if(s.kind!=='otherKO')assert(g.phase==='finished'||g.turnNumber!==s.game.turnNumber||
    g.turn!=='codex'||g.pendingPromotion||p.attackedThisTurn,'Move did not resolve');
  return {whiff,bench:lab.attacker!==s.game.players.codex.active.id};
}
async function run(){
  pin();const make=factory(),result={};
  for(const [i,job] of games.entries()){
    if(!['discovery','validation'].includes(job.panel))continue;
    const {snaps}=read(file('snap',i));
    if(!snaps.length)continue;
    const h=instance(make,job);
    for(const [j,raw] of snaps.entries()){
      const s=unpack(raw),id=i*1000+j;
      for(const o of s.observations){
        let misses=0,bench=0;
        for(let k=0;k<20;k++){
          const r=await check(h,s,o,610000000+20*id+k);
          misses+=+r.whiff;bench+=+r.bench;
        }
        result[id+'/'+o.card]={misses,bench};
      }
    }
  }
  fs.writeFileSync(root+'prefix.json',JSON.stringify(result));
  console.log('Verified',Object.keys(result).length*20,'setup sequences');
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});
module.exports={check};
