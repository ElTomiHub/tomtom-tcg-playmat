const {test}=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm');
const {stats,critical}=require('../scripts/yami-stage4-report.cjs');
const {games,name}=require('../scripts/yami-stage4-collect.cjs');
const {adapt}=require('../scripts/yami-stage4-action.cjs');
const {sample}=require('../scripts/yami-stage4-recordings.cjs');
const {createEngineRunner}=require('./integration-harness.cjs');
const {fixture}=require('../scripts/yami-profiles.cjs');

test('Stage 4 • only independent openings change confidence and evidence thresholds',()=>{
  for(const [df,q] of [[1,12.706205],[7,2.364624],[19,2.093024],[59,2.000995]])
    assert.ok(Math.abs(critical(df)-q)<1e-5);
  const rows=Array.from({length:24},(_,i)=>({opening:i%8,a:2,b:12+i%2,gain:10+i%2,loss:0,reason:'NO_RULE'}));
  const x=stats(rows),y=stats([...rows,...rows]);
  assert.equal(x.k,8);
  assert.equal(x.result,'Likely miss');
  assert.ok(Math.abs(x.lo-y.lo)<1e-12);
  assert.equal(stats(rows.slice(0,10)).result,'Untestable');
  assert.equal(stats(rows.map(r=>({...r,opening:1}))).result,'Untestable');
  assert.equal(stats(rows.map(r=>({...r,b:1}))).result,'Justified hold');
  assert.equal(stats(rows.map((r,i)=>({...r,b:i%2?5:0}))).result,'Inconclusive');
});
test('Stage 4 • block assignment preserves known prizes and matches hidden slots',()=>{
  assert.equal(games.length,60);assert.equal(new Set(games.map(g=>g.seed)).size,60);
  assert.ok(games.every(g=>g.seed>=751301&&g.seed<751521));
  assert.equal(name({name:'Switch',setCode:'M6A'}),'Switch M6A');
  assert.equal(name({name:'Switch',setCode:'M6'}),null);
  const game={players:{you:{deck:[1,2],prizes:[3,4]},codex:{deck:[5,6],prizes:[7,8]}}};
  const run=()=>sample(game,{you:1,codex:1},888);
  const a=run();assert.deepEqual(a,run());
  assert.equal(a.players.you.prizes[0],3);
  assert.equal(a.players.codex.prizes[0],7);
  assert.notEqual(a.players.you.deck,game.players.you.deck);
});
test('Stage 4 • forcing a card is confined to one offline decision and one legal target',()=>{
  const f=fixture('HI'),r=createEngineRunner(f,231);
  const ev=code=>vm.runInContext(code,r.context);
  r.api.setup(f,r.random,r.choose,null,{yamiStyle:'control',yamiDifficulty:'master'});
  const g=r.api.state(),p=g.players.codex;
  let id=0;
  const c=n=>({...structuredClone(f.cards.find(x=>x.name===n)),id:'test-'+id++,energy:[],tools:[],conditions:[],damage:0,evolutionStack:[],enteredTurn:1});
  Object.assign(g,{phase:'play',turnNumber:16,turn:'codex',firstTurn:false,firstPlayer:'you'});
  Object.assign(p,{active:c("Iono's Bellibolt ex"),turnsTaken:7,hand:[c('Super Rod')],bench:[c("Iono's Voltorb")],discard:[c('Lightning Energy')]});
  g.players.you.active=c('Hisuian Overqwil');
  r.context.lab={first:true,id:p.hand[0].id};
  ev("controlSide='codex';chooseLocalAiAction=()=>({type:'end_turn'})");
  ev('('+adapt.toString()+')()');
  assert.equal(r.api.aiAction().card.id,p.hand[0].id);
  assert.equal(r.api.aiAction().type,'end_turn');
  assert.equal(ev("lab.rod(player('codex').discard,3)[0].name"),'Lightning Energy');
  assert.equal(r.context.lab.target,'Lightning Energy');
});
