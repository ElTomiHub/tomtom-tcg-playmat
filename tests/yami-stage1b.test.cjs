const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {fixture}=require('../scripts/yami-profiles.cjs');
const {install}=require('../scripts/yami-playtest.cjs');
const {createEngineRunner}=require('./integration-harness.cjs');

// The first diverging decision in the Iono vs Peter seed 7 trace.
async function opening(style='balanced'){
  const f=fixture('IP'),r=createEngineRunner(f,7),ev=s=>vm.runInContext(s,r.context);
  r.api.setup(f,r.random,r.choose,null,{yamiDifficulty:'master',yamiStyle:style});
  const ai=ev('('+install.toString()+')()');
  assert.equal(ai.prepare(),'ai');
  for(let i=0;i<3;i++)await ai.step();
  assert.equal(ai.prepare(),'human');
  assert.equal((await ai.step()).type,'bench');
  const g=r.api.state(),p=g.players.codex;
  assert.equal(g.turnNumber,2);
  assert.equal(ev('hasIonoFanStrategy()'),true);
  let id=0;
  const make=name=>{
    const c=f.cards.find(x=>x.name===name);
    assert.ok(c,name);
    return {...structuredClone(c),id:'reserve'+id++,energy:[],tools:[],conditions:[],evolutionStack:[],damage:0};
  };
  return {r,p,g,ev,make,ai};
}
for(const style of ['aggro','balanced','control'])test('Iono Fan T2 seed 7 keeps Bellibolt and Lightning • '+style,async()=>{
  const {p,r}=await opening(style);
  assert.ok(p.hand.some(c=>c.name==="Iono's Bellibolt ex"));
  assert.equal(r.api.aiAction().card?.name,'Ultra Ball');
});
test('Use a positive Energy placement before resetting and reconsider after attachment',async()=>{
  const {p,ai,make}=await opening();
  p.hand=[make('Iono'),make('Lightning Energy')];
  assert.equal((await ai.step()).type,'attach');
  assert.equal((await ai.step()).card?.name,'Iono');
});
test('Develop a Lightning Bench before replacing the hand',async()=>{
  const {p,r,make}=await opening();
  p.hand=[make('Judge'),make('Electric Generator')];
  assert.equal(r.api.aiAction().card?.name,'Electric Generator');
});
test('Iono and Judge protect next-turn resources with no duplicate premium',async()=>{
  const {p,ev,make,g}=await opening();
  p.energyAttachedThisTurn=true;
  g.stadiumPlayedThisTurn=true;
  p.discard.push(make('Lightning Energy'));
  for(const name of ['Iono','Judge'])for(const resource of ['Lightning Energy',"Iono's Bellibolt ex",'Volkner','Levincia']){
    const score=()=>ev("aiSupporterScore(player('codex').hand[0])");
    p.hand=[make(name)];
    const empty=score();
    p.hand.push(make(resource));
    const live=ev("aiLiveHandCount(player('codex').hand.slice(1))");
    assert.ok(empty-score()>12*live,resource+' lost with '+name);
    const premium=empty-score()-12*live;
    p.hand.push(make(resource));
    assert.equal(empty-score()-12*ev("aiLiveHandCount(player('codex').hand.slice(1))"),premium);
  }
});
test('A useful evolution still overrides a positive generic reset score',async()=>{
  const {p,r,make,g,ev}=await opening();
  p.hand=[make('Iono'),make("Iono's Bellibolt ex")];
  p.turnsTaken=1;
  g.turnNumber=4;
  assert.ok(ev("aiSupporterScore(player('codex').hand[0])")>0);
  assert.equal(r.api.aiAction().type,'evolve');
});

test('Study runner matches the unmodified dispatcher on the regression seed',async()=>{
  const {compile,run}=require('../scripts/yami-study.cjs');
  const {variants,jobs}=require('../scripts/yami-study-batch.cjs');
  const {play}=require('../scripts/yami-playtest.cjs');
  const {instrument}=require('../scripts/yami-audit.cjs');
  const job={pair:'IP',seed:7,style:'balanced'};
  const study=await run(compile(variants.revised),job);
  const ordinary=await play(fixture(job.pair),7,true,{audit:instrument,yamiDifficulty:'master',yamiStyle:'balanced'});
  assert.equal(ordinary.error,undefined);
  assert.deepEqual(structuredClone(ordinary.trace),study.trace);
  assert.equal(ordinary.winner,study.winner);
  assert.equal(study.rollbacks,0);
  for(const group of ['original','revised']){
    const mirrors=jobs(group).filter(j=>j.tiers);
    assert.equal(mirrors.length,900);
    for(let i=0;i<mirrors.length;i+=2){
      const a=mirrors[i],b=mirrors[i+1];
      assert.equal(a.pair[0],a.pair[1]);
      assert.deepEqual({...a,tiers:{ai:a.tiers.human,human:a.tiers.ai}},b);
    }
  }
});
