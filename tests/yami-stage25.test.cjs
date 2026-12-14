const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {fixture}=require('../scripts/yami-profiles.cjs');
const {createEngineRunner}=require('./integration-harness.cjs');
const {play}=require('../scripts/yami-playtest.cjs');
const {instrument}=require('../scripts/yami-audit.cjs');
const {mirrors}=require('../scripts/yami-stage25-study.cjs');

function board(pair='DI',style='balanced'){
  const f=fixture(pair),r=createEngineRunner(f,1),ev=code=>vm.runInContext(code,r.context);
  r.api.setup(f,r.random,r.choose,null,{yamiStyle:style,yamiDifficulty:'casual'});
  const g=r.api.state(),p=g.players.codex,foe=g.players.you;
  Object.assign(g,{turn:'codex',turnNumber:8,phase:'play',firstPlayer:'you',firstTurn:false,stadium:null});
  Object.assign(p,{turnsTaken:3,energyAttachedThisTurn:false,supporterPlayedThisTurn:false,attackedThisTurn:false});
  let n=0;
  function card(name){
    const c=f.cards.find(c=>c.name===name);
    assert.ok(c,name);
    return {...structuredClone(c),id:'gate-'+n++,energy:[],damage:0,tools:[],evolutionStack:[],conditions:[],enteredTurn:1};
  }
  const cards=(...names)=>names.map(card);
  if(pair==='DI'){
    p.active=card("Iono's Tadbulb");
    p.bench=cards("Iono's Wattrel","Iono's Voltorb");
    foe.active=card('Thundurus');
    foe.bench=cards('Landorus','Enamorus');
    foe.hand=cards(...Array(10).fill('Fighting Energy'));
    p.deck=cards(...Array(12).fill('Lightning Energy'));
  }
  ev("controlSide='codex';render=()=>{};scheduleLocalAiTurn=()=>{}");
  const act=tier=>{g.yamiDifficulty=tier;return r.api.aiAction()};
  const count=()=>ev("aiLiveHandCount(player('codex').hand)");
  return {p,foe,g,r,ev,act,card,cards,count};
}
const higher=['competitor','master'];
test('T8 Iono variant • Casual counts only legal evolutions and a remaining attachment',()=>{
  const {p,g,count,cards}=board();
  p.hand=cards("Iono's Bellibolt ex","Iono's Bellibolt ex",'Lightning Energy','Lightning Energy');
  assert.equal(count(),2);
  p.energyAttachedThisTurn=true;
  assert.equal(count(),1);
  p.active.enteredTurn=g.turnNumber;
  assert.equal(count(),0);
  for(const tier of higher){g.yamiDifficulty=tier;assert.equal(count(),3)}
});
test('T19 Hisui variant • searching for a future evolution parent is higher-tier only',()=>{
  const {p,g,foe,card,cards,count}=board('ZH');
  p.active=card('Hisuian Arcanine');p.bench=[];
  foe.active=card('Flutter Mane');foe.bench=cards('Abra');
  p.hand=cards('Ultra Ball','Hisuian Overqwil','Hisuian Zoroark');
  p.deck=cards('Hisuian Zorua','Iscan','Switch');
  assert.equal(count(),1);
  for(const tier of higher){g.yamiDifficulty=tier;assert.equal(count(),2)}
});
test('Casual does not reserve a next-turn Energy when choosing a reset',()=>{
  const {p,g,ev,cards}=board();
  p.energyAttachedThisTurn=true;
  p.hand=cards('Iono','Lightning Energy');
  const reserve=()=>ev("aiResetReserve(player('codex').hand.slice(1))");
  assert.equal(reserve(),0);
  for(const tier of higher){g.yamiDifficulty=tier;assert.equal(reserve(),6)}
});
for(const style of ['control','balanced'])test(style+' • only higher tiers deliberately charge before Iono',()=>{
  const {p,act,cards}=board('DI',style);
  p.hand=cards('Iono','Lightning Energy');
  assert.equal(act('casual').card?.name,'Iono');
  for(const tier of higher)assert.equal(act(tier).type,'attach');
});
test('Casual takes the first positive Supporter in hand, skipping a zero-score gust',()=>{
  const {p,act,cards,ev}=board();
  p.hand=cards("Boss's Command",'Judge','Iono');
  const scores=ev("player('codex').hand.map(aiSupporterScore)");
  assert.ok(scores[0]<=0 && scores[1]>0 && scores[2]>scores[1],scores.join(','));
  assert.equal(act('casual').card?.name,'Judge');
  for(const tier of higher)assert.equal(act(tier).card?.name,'Iono');
});
test('First reasonable Supporter must skip Clavel with no eligible Basic left',()=>{
  const {p,act,cards}=board();
  p.hand=cards('Clavel','Judge','Iono');
  assert.equal(act('casual').card?.name,'Judge');
});
test('T17 Hisui • skip a negative Overqwil, then keep the first acceptable search target on Casual',()=>{
  const {p,g,foe,card,cards,ev}=board('ZH');
  p.active=card('Hisuian Zoroark');p.bench=cards('Hisuian Arcanine');
  foe.active=card('Flutter Mane');foe.bench=cards('Abra');
  p.hand=cards('Hisuian Overqwil','Arezu');
  p.deck=cards('Hisuian Overqwil','Hisuian Qwilfish','Hisuian Growlithe');
  const pick=()=>ev("stageTwoAiSearchChoice(player('codex').deck,1)[0]?.name");
  assert.ok(ev("stageTwoAiSearchScore(player('codex').deck[0])")<0);
  assert.equal(pick(),'Hisuian Qwilfish');
  for(const tier of higher){g.yamiDifficulty=tier;assert.equal(pick(),'Hisuian Growlithe')}
});
test('Every fresh mirror has exactly one seat reversal, every pair has 300 games',()=>{
  assert.equal(mirrors.length,900);
  const keys=new Set(mirrors.map(x=>JSON.stringify(x)));
  assert.equal(keys.size,900);
  const counts={};
  for(const job of mirrors){
    const {human,ai}=job.tiers;
    assert.ok(job.seed>=252601 && job.seed<=252610);
    assert.equal(job.pair[0],job.pair[1]);
    assert.ok(keys.has(JSON.stringify({...job,tiers:{human:ai,ai:human}})));
    const k=[human,ai].sort().join('/');
    counts[k]=(counts[k]||0)+1;
  }
  assert.deepEqual(Object.values(counts),[300,300,300]);
});
test('Casual diagnostic tracing preserves gameplay on the existing Iono regression seed',async()=>{
  const f=fixture('IP'),opts={yamiStyle:'control',yamiDifficulty:'casual'};
  const plain=await play(f,7,false,opts);
  const measured=await play(f,7,true,{...opts,cache:true,audit:instrument});
  assert.equal(measured.error,undefined);
  assert.equal(measured.winner,plain.winner);
  assert.deepEqual(structuredClone(measured.trace),structuredClone(plain.trace));
});

test('Diagnostics explain Casual choosing the first positive Supporter over the higher score',()=>{
  const {r,p,cards}=board();
  p.hand=cards('Judge','Iono');
  const audit=instrument(r);
  const q=audit.before({playable:[],abilities:[],scores:[]});
  const a=r.api.aiAction();
  const result=audit.after(q,a,null);
  const other=result.options.find(x=>x.name==='Iono');
  assert.match(result.priority,/First positive Supporter/);
  assert.equal(other.reason,'OUTRANKED');
  assert.ok(other.score>other.winningScore);
});
