const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {fixture}=require('../scripts/yami-profiles.cjs');
const {createEngineRunner}=require('./integration-harness.cjs');

// Relevant public cards and hand counts from the December 9 Psy Zoo / Hisui snapshots.
// Hidden piles are restricted to the observed search situation, never a full recording.
function position(step){
  const f=fixture('ZH'),r=createEngineRunner(f,1),ev=s=>vm.runInContext(s,r.context);
  r.api.setup(f,r.random,r.choose,null,{yamiDifficulty:'master',yamiStyle:'control'});
  const g=r.api.state(),p=g.players.codex,foe=g.players.you;
  const arcanine='Hisuian Arcanine',zorua='Hisuian Zorua',qwil='Hisuian Qwilfish',over='Hisuian Overqwil';
  const [turn,active,bench,hand,deckSize]={
    117:[17,'Hisuian Zoroark',[arcanine],'SSLULLUZBOSRA',16],
    128:[19,arcanine,[],'SSLULLUZBOSROO',13],
    139:[21,zorua,[arcanine],'SLULLUZOSROO',11],
    148:[23,qwil,[arcanine],'LULLUZOSROOA',9]
  }[step];
  let id=0;
  const make=(name,damage=0)=>{
    const template=f.cards.find(x=>x.name===name);
    assert.ok(template,name);
    return {...structuredClone(template),id:'test'+id++,energy:[],tools:[],conditions:[],evolutionStack:[],damage,enteredTurn:1};
  };
  const names={S:'Switch',L:"Lillie's Determination",U:'Ultra Ball',Z:'Zisu',B:'Gapejaw Bog',O:over,R:'Hisuian Zoroark',A:'Arezu'};
  Object.assign(g,{phase:'play',firstPlayer:'codex',turn:'codex',turnNumber:turn,firstTurn:false,
    stadium:{card:make(turn>=21?'Gapejaw Bog':'Ancient Cemetery'),owner:turn>=21?'codex':'you'}});
  const targets=step===117?[over,over,qwil]:step===128?[zorua,qwil]:[qwil];
  Object.assign(p,{hand:[...hand].map(x=>make(names[x])),active:make(active,step===148?0:20),
    bench:bench.map(n=>make(n,step===117?20:120)),turnsTaken:(turn-1)/2,prizes:p.prizes.slice(0,2),
    deck:[...targets,...Array(deckSize-targets.length).fill('Iscan')].map(n=>make(n)),
    supporterPlayedThisTurn:step===128,energyAttachedThisTurn:false,attackedThisTurn:false});
  if(step>=139)p.active.enteredTurn=turn;
  foe.active=make(step===117?'Alakazam ex':'Flutter Mane');
  foe.bench=['Abra','Mr. Mime','Xerneas','Giratina','Mew'].slice(0,step===148?5:4).map(n=>make(n));
  foe.hand=Array.from({length:turn>=21?9:10},()=>make('Psychic Energy'));
  ev("controlSide='codex';scheduleLocalAiTurn=()=>{};render=()=>{}");
  return {r,p,g,ev,make};
}

test('T17 step 117 • two −5 Overqwil are optional and Arezu is not wasted',()=>{
  const {ev,r}=position(117);
  assert.equal(ev("stageTwoAiSearchScore(player('codex').deck[0])"),-5);
  assert.equal(ev("stageTwoAiSearchChoice(player('codex').deck.slice(0,2),3).length"),0);
  assert.notEqual(r.api.aiAction().card?.name,'Arezu');
});
test('T17 • recompute duplicate penalty after the first pick',()=>{
  const {ev,p}=position(117);
  p.hand=p.hand.filter(c=>c.name!=='Hisuian Overqwil');
  assert.equal(ev("stageTwoAiSearchChoice(player('codex').deck.slice(0,2),3).length"),1);
});
test('T19 step 128 • search for a Basic and actually resolve Ultra Ball',async()=>{
  const {p,r,ev}=position(128);
  assert.equal(ev("stageTwoAiSearchScore(player('codex').deck[0])"),94);
  assert.equal(r.api.aiAction().card?.name,'Ultra Ball');
  await ev('runLocalAiStep()');
  assert.ok(p.hand.some(c=>c.name==='Hisuian Zorua'));
  assert.equal(p.discard.length,3);
});
test('T19 variant • a single Benched ally still admits a useful Basic',()=>{
  const {p,r,make}=position(128);
  p.bench=[make('Hisuian Zoroark')];
  p.deck=p.deck.filter(c=>c.name!=='Hisuian Zorua');
  assert.equal(r.api.aiAction().card?.name,'Ultra Ball');
});
for(const step of [139,148])test('Step '+step+' • Lillie refreshes a 12-card stranded hand',async()=>{
  const {ev,p,r}=position(step);
  assert.equal(p.hand.length,12);
  assert.ok(ev("aiSupporterScore(player('codex').hand.find(x=>x.name.startsWith('Lillie')))")>0);
  assert.equal(r.api.aiAction().card?.name,"Lillie's Determination");
  await ev('runLocalAiStep()');
  assert.equal(p.hand.length,6);
  assert.equal(p.supporterPlayedThisTurn,true);
});

test('All synced profiles are complete and their print handlers are registered',()=>{
  for(const pair of ['ZH','DI']){
    const f=fixture(pair),r=createEngineRunner(f,1);
    r.api.setup(f,r.random,r.choose);
    for(const side of ['you','codex'])assert.equal(r.api.state().resumeManifest[side].length,60);
    assert.deepEqual([...r.api.effectAudit()].filter(c=>c.implementationStatus!=='implemented'),[]);
  }
});
test('Ultra Ball retains the previous threshold with two allies or another profile',()=>{
  const {ev,p,make}=position(128);
  const check=profile=>ev("stageTwoAiUltraTargets(player('codex').deck,'"+profile+"').length");
  assert.equal(check('rafa_psy_zoo'),0);
  assert.equal(check('free_hisui'),2);
  p.bench=[make('Hisuian Arcanine'),make('Hisuian Zoroark')];
  assert.equal(check('free_hisui'),0);
});
test('A live base supports one evolution and a search counts only an available parent',()=>{
  const {ev,p,make}=position(139);
  const live=()=>ev("aiLiveHandCount(player('codex').hand)");
  p.hand=['Hisuian Overqwil','Hisuian Overqwil','Switch','Switch','Ultra Ball'].map(n=>make(n));
  assert.equal(live(),3);
  p.deck=p.deck.filter(c=>c.name!=='Hisuian Qwilfish');
  assert.equal(live(),1);
  p.hand=[make('Hisuian Zoroark'),make('Hisuian Zoroark')];
  assert.equal(live(),1);
});
test('No negative target falls through to the mandatory picker for an optional Item',async()=>{
  for(const name of ['Evolution Incense','Ultra Ball','Great Ball']){
    const {ev,p,make}=position(117);
    p.hand=[make(name),make('Hisuian Overqwil'),make('Switch'),make('Switch')];
    p.deck=[make('Hisuian Overqwil'),make('Iscan')];
    // Hold the duplicate when paying the Ultra Ball cost to exercise the optional branch.
    ev("aiCardKeepScore=c=>c.name==='Hisuian Overqwil'?20:1");
    await ev("selected={side:'codex',zone:'hand',id:player('codex').hand[0].id}; playTrainerSelected()");
    assert.ok(p.discard.some(c=>c.name===name),name);
    assert.equal(p.hand.filter(c=>c.name==='Hisuian Overqwil').length,1,name);
    assert.equal(p.deck.length,2,name);
  }
});
test('Nest Ball can take none without rollback or forcing a fallback',async()=>{
  const {ev,p,make}=position(117);
  const nest=fixture('DI').cards.find(c=>c.name==='Nest Ball');
  p.hand=[{...structuredClone(nest),id:'nest'},make('Hisuian Qwilfish')];
  p.bench.push(make('Hisuian Qwilfish'));
  p.deck=[make('Hisuian Qwilfish')];
  assert.ok(ev("stageTwoAiSearchScore(player('codex').deck[0])")<0);
  await ev("selected={side:'codex',zone:'hand',id:'nest'}; playTrainerSelected()");
  assert.equal(p.deck.length,1);
  assert.equal(p.bench.length,2);
  assert.ok(p.discard.some(c=>c.id==='nest'));
});
