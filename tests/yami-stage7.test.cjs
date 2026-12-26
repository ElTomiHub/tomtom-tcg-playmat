const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const {createEngineRunner, loadFixture, seededRandom} = require('./integration-harness.cjs');

const fixture = loadFixture();
const reference = fs.readFileSync(path.join(__dirname,'../docs/yami-stage-6-matchups.md'),'utf8').replaceAll('\r','');
const decks = Array.from(reference.matchAll(/^### (\w) · (.+)\n\n```text\n([\s\S]*?)\n```/gm),
  ([,id,name,decklist]) => ({id,name,decklist}));
const counts = [...reference.matchAll(/^\| .+? \([HDIPZ]\) \| (.+) \|$/gm)].map(m=>m[1].split(' | ').map(Number));
const changed = (d,id) => ({...d,id,decklist:d.decklist.replace('M6a 103','M6a 104')});
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-12, a+' vs '+b);
function lab() {
  const r = createEngineRunner(fixture);
  const run = code => vm.runInContext(code,r.context);
  // Isolate matrix tests from the local card library. Matchup setup also tests real readiness.
  run("deckReadiness = deck => ({canStart:deck.id !== 'blocked'})");
  function probabilities(pool,player='H',current='',mode='balanced',version) {
    r.context.args = [pool,player,current,mode,version];
    const choices = run('yamiDeckProbabilities(...args)');
    if (choices.length) near(choices.reduce((s,c)=>s+c.probability,0),1);
    return Object.fromEntries(choices.map(c=>[c.deck.id,c.probability]));
  }
  return {r,run,probabilities};
}

test('all five Stage 6 lists and 20 directional weights agree with the study',()=>{
  const {run,probabilities} = lab();
  assert.equal(decks.map(d=>d.id).join(''),'HDIPZ');
  assert.equal(counts.length,5);
  assert.equal(run('YAMI_MATCHUP_TARGET'),0.55);
  decks.forEach(({id},j)=>{
    const actual = probabilities(decks,id);
    assert.equal(Object.keys(actual).length,4);
    const weights = counts.map((row,i)=>i!==j && Number.isFinite(row[j]) ? 1+6*Math.exp(-Math.pow((row[j]/216-.55)/.20,2)) : 0);
    assert.equal(weights[j],0);
    decks.forEach((deck,i)=>{
      assert.equal(run("yamiMatchupRate('"+deck.id+"','"+id+"')"), Number.isFinite(counts[i][j])?counts[i][j]/216:null);
      if (i===j) return;
      near(actual[deck.id],weights[i]/weights.reduce((a,b)=>a+b));
    });
  });
});

test('exclusions precede normalization, mirrors are the last resort, Any deck is uniform',()=>{
  const {probabilities} = lab(), [h,d,i] = decks;
  const pool = [h,d,i,{...i,id:'blocked'},{...h,id:'copy'}];
  assert.deepEqual(probabilities(pool,'H','I'),{D:1});
  assert.deepEqual(probabilities(pool,'H','I','any'),{H:1/3,D:1/3,copy:1/3});
  assert.deepEqual(probabilities([h,d],'H','D'),{H:1});
  assert.deepEqual(probabilities([d],'H','D'),{});
  assert.deepEqual(probabilities([]),{});
});

test('only exact compositions on the studied engine qualify, with a shared untested reserve',()=>{
  const {probabilities} = lab(), [h,d,i,p,z] = decks;
  const edited = changed(d,'edited');
  const qty = {...d,id:'qty',decklist:d.decklist.replace('3 Tornadus','2 Tornadus').replace('3 Thundurus','4 Thundurus')};
  const copy = {...d,id:'copy',name:'Renamed',decklist:d.decklist.replace('3 Tornadus M6 59\n3 Thundurus M6 25','3 Thundurus M6 25\n3 Tornadus M6 59')};
  const mix = probabilities([h,copy,i,edited,qty]);
  near(mix.edited,.125); near(mix.qty,.125); near(mix.copy+mix.I,.75);
  assert.ok(mix.copy>mix.I);
  assert.deepEqual(probabilities([h,copy,edited,qty],'H','copy'),{edited:.5,qty:.5});
  assert.deepEqual(probabilities([h,d,i],'H','','balanced','another-engine'),{D:.5,I:.5});
  assert.deepEqual(probabilities([changed(h,'H'),p,z]),{P:.5,Z:.5});
  assert.deepEqual(probabilities([d,i],'unknown'),{D:.5,I:.5});
});

test('seeded Random consumes one draw per pick and respects disabled or empty selections',()=>{
  const {r,run} = lab();
  r.context.pool = decks;
  run("registeredDecks=pool; $('youRegisteredDeck').value='H'; applyDeckChoice=()=>{}");
  const sequence = seed => {
    let draws = 0;
    const random = seededRandom(seed);
    r.api.setChoices(()=>{draws++;return random();},r.choose);
    run("$('codexRegisteredDeck').value='P'");
    const picks = Array.from({length:25},()=>run("randomizeYamiDeck(); $('codexRegisteredDeck').value"));
    assert.equal(draws,25);
    picks.forEach((id,i)=>{assert.notEqual(id,'H');assert.notEqual(id,i?picks[i-1]:'P');});
    return picks;
  };
  assert.deepEqual(sequence(9),sequence(9));
  assert.notDeepEqual(sequence(9),sequence(2));
  r.api.setChoices(()=>{throw Error('Unexpected draw');},r.choose);
  run('campaignSetup={}; randomizeYamiDeck(); campaignSetup=null; registeredDecks=[]; randomizeYamiDeck()');
});

test('Master and Balanced matchups default, Casual requires opt-in and cannot leak into a later match',async()=>{
  const r = createEngineRunner(fixture), el = id=>r.document.getElementById(id);
  r.api.setup(fixture,r.random,r.choose,()=>true);
  assert.equal(r.api.state().yamiDifficulty,'master');
  assert.equal(el('randomOpponentMode').value,'balanced');
  assert.equal(el('showCasualDifficulty').checked,false);
  assert.equal(el('yamiDifficultyControls').hidden,true);
  for (const value of ['competitor','casual','random','auto','']) {
    r.context.requested = value;
    assert.equal(vm.runInContext('newMatchDifficulty(requested)',r.context),'master');
  }
  await el('startGameBtn').click();
  el('showCasualDifficulty').checked=true;
  await el('showCasualDifficulty').dispatchEvent({type:'change'});
  assert.equal(el('yamiDifficultyControls').hidden,false);
  el('yamiDifficultySelect').value='casual';
  await el('yamiDifficultySelect').dispatchEvent({type:'change'});
  assert.match(el('matchSettingsSummary').textContent,/Casual/);
  await el('startBtn').click();
  assert.equal(r.api.state().yamiDifficulty,'casual');
  await el('startGameBtn').click();
  assert.equal(el('yamiDifficultySelect').value,'master');
  el('yamiDifficultySelect').value='casual';
  el('showCasualDifficulty').checked=false;
  await el('showCasualDifficulty').dispatchEvent({type:'change'});
  assert.equal(el('yamiDifficultySelect').value,'master');
  assert.equal(el('yamiDifficultySelect').disabled,true);
  el('yamiDifficultySelect').value='competitor';
  await el('startBtn').click();
  assert.equal(r.api.state().yamiDifficulty,'master');
});

for (const tier of ['casual','competitor']) test('old '+tier+' checkpoints, recordings, stats and history round-trip',()=>{
  const r=createEngineRunner(fixture,13), run=code=>vm.runInContext(code,r.context);
  r.api.setup(fixture,r.random,r.choose,()=>true,{yamiDifficulty:tier});
  assert.ok(r.api.saveMatch());
  run(`{
    const previous=JSON.parse(localStorage.getItem(MATCH_STORAGE_KEY));
    previous.engineVersion='2026-11-03-resume-effects-ai';
    localStorage.setItem(MATCH_STORAGE_KEY,JSON.stringify(previous));
  }`);
  assert.ok(r.api.resumeMatch());
  assert.equal(r.api.state().yamiDifficulty,tier);
  r.api.finishMatch('you','Legacy test');
  const record=run('pendingRecording');
  assert.equal(record.yamiDifficulty,tier);
  assert.equal(record.aiFlags.difficulty,tier);
  const backup=r.api.backup(), fresh=createEngineRunner(fixture);
  fresh.api.restoreBackup(backup);
  const stats=fresh.api.backup().data.deckStats[record.decks.you];
  assert.equal(stats.history[0].yamiDifficulty,tier);
  const rival=fresh.api.backup().data.deckStats[record.decks.codex];
  assert.equal(rival.matchups[record.decks.you].bySide.codex.difficulties[tier].losses,1);
  fresh.context.imported=JSON.parse(JSON.stringify(record));
  assert.equal(vm.runInContext('openMatchReplay(imported); replayRecord.yamiDifficulty',fresh.context),tier);
});
