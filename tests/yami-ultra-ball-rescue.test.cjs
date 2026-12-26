// Independent of marked exits. The turn 13 Active is unmarked and the
// original loop was in the ordinary Master bench rescue, after Heat Rotom.
const test=require('node:test');
const assert=require('node:assert/strict');
const {game,studyRunner}=require('../scripts/yami-stage9.cjs');

test('Skeleridge EX • unpayable Ultra Ball bench rescue does not loop (35230898)',async()=>{
  const play=studyRunner();
  const j=game('H','S',35230898,0,'control','control');
  const {instance:i,lab}=await play(j,{stop:13});
  const p=i.get().players.codex;
  assert.equal(p.active.name,'Crocalor');
  assert.equal(p.active.doomCurseUntilTurn,undefined);
  assert.equal((await i.ai.step()).card.name,'Heat Rotom');
  assert.deepEqual(p.hand.map(c=>c.name),['Skeledirge ex','Ultra Ball','Fire Energy','Nemona']);
  const ordinary=i.inspect(({chooseOrdinary})=>chooseOrdinary());
  assert.equal(ordinary.type,'evolve');
  assert.equal(ordinary.card.name,'Skeledirge ex');
  assert.equal((await i.ai.step()).card.name,'Skeledirge ex');
  assert.deepEqual(lab.rollbacks,[]);

  const result=await play(j,{moves:true});
  assert.equal(result.forced,0);
  assert.deepEqual(result.rollbacks,[]);
  assert.deepEqual(result.moves.filter(m=>m[0]===13).map(m=>m[1]),
    ['Heat Rotom','Skeledirge ex','Fire Energy','Luster Burn']);
});
