const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {fixture}=require('../scripts/yami-profiles.cjs');
const {createEngineRunner}=require('./integration-harness.cjs');

function position(pair,difficulty='master',style='control'){
  const f=fixture(pair),r=createEngineRunner(f,1),ev=s=>vm.runInContext(s,r.context);
  r.api.setup(f,r.random,r.choose,null,{yamiStyle:style,yamiDifficulty:difficulty});
  const g=r.api.state(),p=g.players.codex,foe=g.players.you;
  Object.assign(g,{turn:'codex',turnNumber:6,phase:'play',firstPlayer:'you',firstTurn:false});
  Object.assign(p,{turnsTaken:2,hand:[],bench:[],discard:[],energyAttachedThisTurn:false,supporterPlayedThisTurn:false});
  let id=0;
  function card(name,damage=0,energy=[]){
    const c=f.cards.find(c=>c.name===name);
    assert.ok(c,name);
    return {...structuredClone(c),id:'s2-'+id++,damage,energy:energy.map(x=>card(x)),
      conditions:[],tools:[],evolutionStack:[],enteredTurn:1,evolvedTurn:null};
  }
  const cards=(...names)=>names.map(n=>card(n));
  ev("controlSide='codex';render=()=>{};scheduleLocalAiTurn=()=>{}");
  const act=()=>r.api.aiAction();
  const step=async()=>{const a=act();await ev('runLocalAiStep()');return a};
  return {r,g,p,foe,ev,card,cards,act,step};
}

const L='Lightning Energy',E='Energy Switch';
const offer="aiPlanTurn({type:'end_turn'},aiPlanProfile(game.yamiDifficulty))";
test('Iono mirror 0, turn 6 • leave a nonlethal pivot to the deck',()=>{
  const {g,p,foe,card,cards,ev}=position('II','master','aggro');
  p.active=card("Iono's Voltorb",30,[L]);
  p.bench=[card("Iono's Tadbulb"),card("Iono's Voltorb"),card("Iono's Wattrel",0,[L]),card("Iono's Voltorb")];
  p.hand=cards(L);p.energyAttachedThisTurn=true;
  foe.bench=[card("Iono's Tadbulb"),card("Iono's Voltorb",0,[L])];
  foe.active=card("Iono's Tadbulb",10,[L,L]);foe.prizes=foe.prizes.slice(0,5);
  assert.equal(ev('hasIonoFanStrategy()'),true);
  assert.equal(ev(offer),null);
  g.resumeManifest.codex=[];
  assert.equal(ev(offer),null);
  foe.active.damage=Number(foe.active.meta.hp)-10;
  assert.equal(ev(offer),null); // Bare retreat never overrides, even for a KO.
});
test('Iono mirror 23, turn 2 • allow a transfer into a projected knockout',()=>{
  const {g,p,foe,card,cards,ev}=position('II');
  g.turnNumber=2;
  p.active=card("Iono's Voltorb");p.bench=[card("Iono's Wattrel",0,[L,L])];
  p.hand=cards('Super Rod',E,'Iono',L,'Superior Energy Retrieval');
  foe.active=card("Iono's Tadbulb",0,[L]);
  assert.equal(ev('hasIonoFanStrategy()'),true);
  const plan=ev(offer);
  assert.deepEqual([...plan.line],[L,E,'Chain Bolt']);
  assert.ok(plan.projectedKO);
});
test('Peter mirror 481, turn 3 • restore a nonlethal Energy Switch through the Peter strategy',()=>{
  const {p,g,foe,card,cards,ev}=position('PP','competitor','aggro');
  g.turnNumber=3;
  p.active=card('Drampa',0,[L]);p.bench=[card('Tatsugiri',0,['Water Energy']),card('Tatsugiri')];
  p.hand=cards('Dragonair','Dragonair',E);p.energyAttachedThisTurn=true;
  foe.active=card('Dratini');
  assert.equal(ev('hasPeterDragoniteStrategy()'),true);
  assert.deepEqual([...ev(offer).line],[E,'Outrage']);
  assert.equal(ev(offer).projectedKO,false);
  foe.active.damage=50;
  assert.deepEqual([...ev(offer).line],[E,'Outrage']);
  foe.active.damage=0;g.resumeManifest.codex=[];
  assert.deepEqual([...ev(offer).line],[E,'Outrage']);
});
test('Peter mirror 485 • Switch needs a KO when there is no transfer',()=>{
  const {p,g,foe,card,cards,ev}=position('PP','master','balanced');
  g.turnNumber=2;
  p.active=card('Tatsugiri');p.bench=[card('Dratini'),card('Drampa',0,['Double Dragon Energy'])];
  p.hand=cards('Switch','Lucky Ice Pop','Water Energy','Lucky Ice Pop');p.energyAttachedThisTurn=true;
  foe.active=card('Tatsugiri',0,['Water Energy']);
  assert.equal(ev(offer),null);
  foe.active.damage=Number(foe.active.meta.hp)-10;
  assert.deepEqual([...ev(offer).line],['Switch','Outrage']);
  assert.equal(ev(offer).projectedKO,true);
});

test('Stage 3b pools are disjoint and balance every tier, deck, style and opening seed',()=>{
  const {schedule}=require('../scripts/yami-3b-study.cjs');
  const old=new Set(require('../scripts/yami-stage3-study.cjs').mirrors.map(j=>j.seed));
  for(const name of ['tiers','final','sweep']){
    const batch=schedule(name).filter(j=>j.seed>12);
    const seeds=new Set(batch.map(j=>j.seed));
    assert.equal(seeds.size,name==='sweep'?100:20);
    for(const key of seeds){assert.ok(!old.has(key));old.add(key);}
    const key=({seed,pair,style,tiers})=>[seed,pair,style,tiers?.human,tiers?.ai].join('/');
    const ids=new Set(batch.map(key));
    assert.equal(ids.size,({tiers:1200,final:1800,sweep:600})[name]);
    for(const j of batch){
      const reverse=j.tiers?{...j,tiers:{human:j.tiers.ai,ai:j.tiers.human}}:{...j,pair:j.pair[1]+j.pair[0]};
      assert.ok(ids.has(key(reverse)));
    }
  }
});
test('Paired intervals keep same-seed replicas together',()=>{
  const {interval}=require('../scripts/yami-3b-report.cjs');
  const sample=Array.from({length:20},(_,seed)=>({seed,change:seed%3===0?1:0}));
  const metric=rows=>interval(rows,r=>r.change);
  assert.equal(metric(sample),metric([...sample,...sample]));
  assert.equal(metric(sample.map(r=>({...r,change:0}))),'0.0 [n/a]');
});
