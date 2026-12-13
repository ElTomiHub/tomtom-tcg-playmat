const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const {createBrowserStub}=require('./integration-harness.cjs');
const {build}=require('../scripts/yami-3c-preview.cjs');
const {schedule}=require('../scripts/yami-3c-study.cjs');

test('Standalone 3c preview • all five deck lists resolve and the visible build matches the recording',async()=>{
  const html=build(),{context}=createBrowserStub(),ev=s=>vm.runInContext(s,context);
  assert.ok(!html.includes('<script src='));
  assert.ok(html.includes("connect-src 'none'"));
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
  assert.equal(scripts.length,3);
  assert.equal(scripts[1],fs.readFileSync('index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1]);
  for(const script of scripts)ev(script);
  assert.equal(ev('registeredDecks.length'),5);
  assert.equal(ev('registeredDecks.every(d=>deckReadiness(d).canStart)'),true);
  assert.equal(ev("$('startBtn').disabled"),false);
  await ev("handleStartAction({first:'you'})");
  assert.equal(ev('game.phase'),'setup');
  const recording=ev('matchRecording.record');
  assert.equal(recording.kind,'pokemon-tcg-match-recording');
  assert.equal(recording.buildLabel,'Yami 3c');
  assert.match(recording.commitHash,/^[a-f0-9]{40}$/);
  assert.equal(ev("$('yamiBuildLabel').textContent"),'Yami 3c · '+recording.commitHash.slice(0,7));
  assert.equal(recording.aiFlags.difficulty,'master');
  assert.equal(recording.aiFlags.planner,true);
});
test('3c protocol keeps the holdout, snapshots and Iono panels disjoint and fully paired',()=>{
  const seeds=new Set();
  for(const [name,first,n] of [['decisions',630701,20],['mirrors',630801,20],['iono',631201,100],['audit',480801,20]]){
    const batch=schedule(name),openings=new Set(batch.map(j=>j.seed));
    assert.equal(openings.size,n);
    for(let i=first;i<first+n;i++){
      assert.ok(openings.has(i)&&!seeds.has(i));seeds.add(i);
    }
    const key=({seed,pair,style,tiers})=>[seed,pair,style,tiers?.human,tiers?.ai].join('/');
    const ids=new Set(batch.map(key));
    assert.equal(ids.size,batch.length);assert.equal(batch.length,name==='iono'?600:1800);
    for(const j of batch){
      const swapped=j.tiers?{...j,tiers:{human:j.tiers.ai,ai:j.tiers.human}}:{...j,pair:j.pair[1]+j.pair[0]};
      assert.ok(ids.has(key(swapped)));
    }
  }
});
