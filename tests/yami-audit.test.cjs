const test=require('node:test');
const assert=require('node:assert/strict');
const {fixture}=require('../scripts/yami-profiles.cjs');
const {play}=require('../scripts/yami-playtest.cjs');
const {instrument,classify}=require('../scripts/yami-audit.cjs');
const {jobs}=require('../scripts/yami-batch.cjs');
const {replay}=require('../scripts/yami-replay.cjs');

test('batch covers all styles and flips seats',()=>{
  const plan=jobs();
  assert.equal(plan.length,216);
  for(const style of ['control','balanced','aggro'])assert.equal(plan.filter(j=>j.style===style).length,72);
  for(const c of 'HZDIP')assert.ok(plan.some(j=>j.pair[0]===c)&&plan.some(j=>j.pair[1]===c));
});
test('rejects non-recordings and non-Yami steps',()=>{
  assert.throws(()=>replay({},1),/recording/);
  assert.throws(()=>replay({kind:'pokemon-tcg-match-recording',steps:[{turn:'you'}]},0),/Yami/);
});
test('rollback differs from successful selection and a lost score retains its comparator',()=>{
  const options=[1,2].map(id=>({kind:'supporter',legal:true,id}));
  const action={type:'supporter',card:{id:1}};
  const trace={line:20458,support:{1:30,2:10},item:{},rollback:'Supporter'};
  classify({options},action,{},trace);
  assert.equal(options[0].reason,'RESOLUTION_FAILED');
  assert.equal(options[1].reason,'SCORED_LOW');
  assert.equal(options[1].score,10);
  assert.equal(options[1].winningScore,30);
});
test('Master self-play preserves the uninstrumented, uncached trace',async()=>{
  const f=fixture('HD'),options={yamiStyle:'control',yamiDifficulty:'master'};
  const base=await play(f,1,false,options);
  const measured=await play(f,1,true,{...options,cache:true,audit:instrument});
  assert.equal(base.error,undefined);
  assert.equal(measured.error,undefined);
  assert.equal(measured.winner,base.winner);
  assert.deepEqual(structuredClone(measured.trace),structuredClone(base.trace));
  for(const t of measured.turns)for(const s of t.steps){
    assert.ok(s.decisions.options.every(x=>x.reason&&(!x.legal?x.reason==='ILLEGAL':true)));
    if(!['retreat','end_turn','forced_end'].includes(s.action.type))
      assert.equal(s.decisions.options.filter(x=>x.reason==='SELECTED').length,1);
  }
});