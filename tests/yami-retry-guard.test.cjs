const test=require('node:test'), assert=require('node:assert/strict'),vm=require('node:vm');
const {createEngineRunner,loadFixture}=require('./integration-harness.cjs');
const {catalog}=require('../scripts/yami-profiles.cjs');

// Recreate the relevant turn 13 position from Skeleridge EX seed 35230898.
// The standalone guard tests need neither the Stage 9 engine nor its study runner.
function position() {
  const fixture=loadFixture(), r=createEngineRunner(fixture,17);
  r.api.setup(fixture,r.random,r.choose,()=>true,{yamiStyle:'control',yamiDifficulty:'master'});
  let id=0;
  function card(print) {
    const source=catalog.get(print);
    assert.ok(source?.meta,print);
    const c={...structuredClone(source),id:'retry-'+(++id),energy:[],tools:[],conditions:[],
      evolutionStack:[],damage:0,enteredTurn:1,evolvedTurn:-1};
    r.api.repairMetadata(c);
    return c;
  }
  const g=r.api.state(), p=g.players.codex;
  g.resumeManifest.codex=[card('SVEL 4'),card('SVEL 8')];
  g.turn='codex';
  g.turnNumber=13;
  p.active=card('SVEL 6');
  p.active.energy=[card('SVE 2')];
  p.bench=[card('SVEL 3')];
  p.hand=['SVEL 8','M2A 216','SVE 2','SV4A 351'].map(card);
  p.deck=[card('SVEL 5'),card('SVEL 4')];
  p.turnsTaken=6;
  r.api.clearVisuals();
  const run=code=>vm.runInContext(code,r.context);
  run("const start=structuredClone(game); localAiEnabled=true; controlSide='you';engineTestHooks=null;");
  assert.equal(run('hasSkeleridgeStrategy()'),true);
  return run;
}
test('The same failed action after a rollback does not run a second time',async()=>{
  const run=position();
  // Recreate the old invalid recommendation. Let the real payment and
  // transaction resolver reject it, clone the board and log the rollback.
  run(`const before=game;
    let tries=0;
    const trainer=playTrainerSelected;
    playTrainerSelected=(...args)=>{tries++;return trainer(...args)};
    chooseLocalAiAction=()=>({type:'trainer',card:player('codex').hand.find(c=>c.name==='Ultra Ball')});`);
  await run('runLocalAiStep()');
  assert.equal(run('before!==game'),true);
  assert.equal(run('tries'),1);
  assert.equal(run('game.turnNumber'),13);
  await run('runLocalAiStep()');
  assert.equal(run('tries'),1);
  assert.equal(run('game.turnNumber'),14);
  assert.ok(run("game.log.some(e=>e.message.includes('same action failed'))"));
});
test('A silent no-op stops, while different targets, changes of state and a new turn allow retry',async()=>{
  const run=position();
  run(`let attempts=0;
    chooseLocalAiAction=()=>({type:'evolve',card:player('codex').hand[0],target:player('codex').active});
    evolveAt=async()=>{attempts++;return false};`);
  await run('runLocalAiStep()');
  await run('runLocalAiStep()');
  assert.equal(run('attempts'),1);
  assert.equal(run('game.turnNumber'),14);
  run(`game=start; localAiActionCount=2;
    const attempt={type:'ability',pokemon:player('codex').active,abilityName:'Test',targetId:'a'}`);
  assert.equal(run('repeatedLocalAiFailure(attempt)'),false);
  assert.equal(run("attempt.targetId='b'; repeatedLocalAiFailure(attempt)"),false);
  assert.equal(run("player('codex').active.damage+=10; repeatedLocalAiFailure(attempt)"),false);
  assert.equal(run('game.turnNumber+=2; repeatedLocalAiFailure(attempt)'),false);
  assert.equal(run('repeatedLocalAiFailure(attempt)'),true);
});
