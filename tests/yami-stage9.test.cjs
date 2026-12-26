const test=require('node:test');
const assert=require('node:assert/strict');
const {studyRunner,game}=require('../scripts/yami-stage9.cjs');
const {verify}=require('../scripts/yami-stage9-verify.cjs');
const archive=require('./fixtures/yami-stage9-validation.json');
const play=studyRunner();
const name=a=>a.card?.name||a.name||a.abilityName||a.type;
const preview=i=>i.inspect(({chooseLocalAiAction})=>chooseLocalAiAction());
const target=(i,a)=>a.target?.name||i.get().players.codex.bench.find(c=>c.id===a.targetId)?.name;

test('Stage 8 B arm • 200 published traces including every adverse reversal',async()=>{
  const replay=studyRunner(undefined,true);
  assert.equal(archive.length,200);
  assert.equal(new Set(archive.map(([seed,pair])=>seed+pair)).size,200);
  assert.equal(archive.filter(r=>r[5]).length,49);
  for(const [seed,pair,oh,oc,signature,,exits,marks] of archive) {
    const j={seed,pair,oh,oc,signature,exits,marks,defender:Number(pair[0]==='H')};
    verify(j,await replay(j));
  }
});

test('Marked exit • only Master on the due turn, only once and never on preview',async()=>{
  const {instance:i}=await play(game('H','P',823100202,0,'aggro','aggro'),{stop:11});
  const g=i.get(), active=g.players.codex.active;
  for (const tier of ['casual','competitor']) {
    g.yamiDifficulty=tier;
    assert.equal(preview(i).markedExit,undefined);
  }
  g.yamiDifficulty='master';
  active.doomCurseUntilTurn++;
  assert.equal(preview(i).markedExit,undefined);
  active.doomCurseUntilTurn--;
  assert.equal(preview(i).markedExit,true);
  assert.equal(preview(i).markedExit,true);
  assert.notEqual(g.markedDecisionTurn,11);
  assert.equal((await i.ai.step()).type,'retreat');
  assert.equal(i.get().markedDecisionTurn,11);
});

test('Rolled-back marked retreat • choose the ordinary attachment on the next step',async()=>{
  const {instance:i,lab}=await play(game('H','P',823100202,0,'aggro','aggro'),{stop:11});
  const ordinary=i.inspect(({chooseOrdinary})=>chooseOrdinary());
  assert.equal(ordinary.type,'attach');
  i.failRetreat();
  assert.equal((await i.ai.step()).markedExit,true);
  assert.equal(i.get().players.codex.active.doomCurseUntilTurn,11);
  assert.equal(i.get().markedDecisionTurn,11);
  const next=await i.ai.step();
  assert.equal(next.type,ordinary.type);
  assert.equal(next.card.id,ordinary.card.id);
  assert.deepEqual(lab.rollbacks,[[11,'Retreat']]);
});

test('Bird Keeper • unscripted target is Dratini ahead of Drampa, then draw three',async()=>{
  const {instance:i}=await play(game('H','P',823146258,0,'aggro','control'),{stop:9});
  i.setChoice(null);
  const p=i.get().players.codex, n=p.deck.length;
  assert.deepEqual(p.bench.map(c=>c.name),['Drampa','Dratini']);
  assert.equal(name(await i.ai.step()),'Bird Keeper');
  assert.equal(p.active.name,'Dratini');
  assert.equal(p.deck.length,n-3);
  assert.ok(p.bench.every(c=>!c.doomCurseUntilTurn));
});

test('The real promotion scorer can prefer the second Bench slot on a marked KO',async()=>{
  const {instance:i}=await play(game('H','P',823109898,0,'aggro','control'),{stop:16});
  i.setChoice(null);
  const p=i.get().players.codex;
  assert.deepEqual(p.bench.map(c=>c.name),['Drampa','Mega Dragonite ex']);
  assert.equal((await i.ai.step()).type,'end_turn');
  assert.equal(p.active.name,'Mega Dragonite ex');
});
test('Real promotions • cover both seats with a non-first replacement',async()=>{
  const results=await Promise.all([0,1].map(s=>play(game('H','P',823109898,s,'aggro','control'),{realPromotions:true})));
  const scored=results.flatMap(r=>r.promotions).filter(p=>p[2]);
  assert.ok(scored.length);
  assert.ok(scored.every(p=>p[1]>1));
  assert.deepEqual(new Set(results.flatMap(r=>r.promotions).map(p=>p[0])),new Set([0,1]));
});

for(const [label,d,seed,swap,h,c,stop,want] of [
  ['Psy Zoo can miss Fog Crystal into Psydrive','Z',823155247,1,'balanced','aggro',17,'Fog Crystal'],
  ['Iono Fan retreats before Electrical Streamer','I',823196253,0,'balanced','balanced',17,'Electrical Streamer'],
  ['Djin switches to unpowered Landorus','D',823207868,1,'aggro','control',12,'Enamorus']
]) test(label,{todo:'Documented Stage 8 limitation, revisit after Stage 9'},async()=>{
  const {instance:i}=await play(game('H',d,seed,swap,h,c),{stop});
  const preferred=a=>d==='D'?target(i,a):name(a);
  assert.equal(preferred(i.inspect(({chooseOrdinary})=>chooseOrdinary())),want);
  assert.equal(preferred(preview(i)),want);
});
