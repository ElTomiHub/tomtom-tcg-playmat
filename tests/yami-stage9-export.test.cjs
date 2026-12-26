const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {game,studyRunner,read}=require('../scripts/yami-stage9.cjs');
const {createEngineRunner,loadFixture}=require('./integration-harness.cjs');
const hash=read('assets/hub-build.js').match(/TCG_HUB_COMMIT = '([0-9a-f]{40})'/)[1];
const play=studyRunner();
// Unscripted dispatch and JSON serialization. This covers the app code but
// cannot check CSS, browser timers or native download behavior.
for(const [deck,seed,turn,kind,from,to] of [
  ['P',823102626,4,'retreat','Tatsugiri','Dratini'],
  ['Z',823101111,17,'Switch','Alakazam ex','Kadabra'],
  ['P',823146258,9,'Bird Keeper','Dragonite ex','Dratini']
]) test('Master dispatcher and recording • marked '+kind,async()=>{
  const j=game('H',deck,seed,0,deck==='P'?'aggro':'control',deck==='P'?'control':'aggro');
  const {instance}=await play(j,{stop:turn});
  for (const width of [1440,390]) {
    const {context}=createEngineRunner(loadFixture(),seed);
    context.window.innerWidth=width;
    context.window.__POKEMON_TCG_TEST__=false;
    context.snapshot=structuredClone(instance.get());
    const run=source=>vm.runInContext(source,context);
    assert.equal(run('engineTestHooks'),null);
    run("game=snapshot; localAiEnabled=true; controlSide='you'; render();");
    const p=run("player('codex')"),active=p.active, deckSize=p.deck.length, energy=active.energy.length;
    assert.equal(active.name,from);
    assert.equal(active.doomCurseUntilTurn,turn);
    await run('runLocalAiStep()');
    assert.equal(p.active.name,to);
    assert.ok(p.bench.some(c=>c.id===active.id&&!c.doomCurseUntilTurn));
    assert.ok(!run('activeBoardChoiceResolver || activeCardChoiceResolver || matchCheckpointBusy()'));
    if(kind==='retreat')assert.equal(energy-active.energy.length,1);
    else assert.ok(p.discard.some(c=>c.name===kind));
    if(kind==='Bird Keeper')assert.equal(deckSize-p.deck.length,3);
    run("finishMatch('codex','Smoke fixture');render();");
    await run("$('downloadMatchRecordingBtn').click()");
    const record=JSON.parse(await context.window.__downloadBlob.text());
    assert.equal(record.kind,'pokemon-tcg-match-recording');
    assert.equal(record.yamiDifficulty,'master');
    assert.equal(record.commitHash,hash);
    assert.equal(record.steps[0].players.codex.active.card.name,from);
    assert.ok(record.steps.some(step=>step.players.codex.active?.card.name===to));
    assert.equal(record.steps.at(-1).phase,'finished');
  }
});
