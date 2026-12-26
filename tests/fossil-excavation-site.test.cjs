const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {createEngineRunner,loadFixture}=require('./integration-harness.cjs');

const site='Fossil Excavation Site',quarry='Fossil Quarry';
const sail='Antique Sail Fossil',plume='Antique Plume Fossil',jaw='Antique Jaw Fossil';
const saved={id:'print:M5:79',name:site,setCode:'M5',cardNumber:'79',categoryHint:'Trainer',meta:null,lookupError:'NetworkError'};
const text=`Once during each player's turn, that player may search their deck for up to 2 Item cards that have "Antique" in their name and put them onto their Bench. Then, that player shuffles their deck.`;

test('M5 079 recovers offline on load and recheck, retaining the deck title and exact Japanese print',async()=>{
  const r=createEngineRunner(loadFixture());
  for(const name of [site,quarry]){
    r.api.loadSavedLibrary([{...saved,name}]);
    const audit=()=>r.api.libraryAudit().find(card=>card.id===saved.id);
    assert.equal(audit().status,'implemented');
    await r.api.checkLibrary();
    const c=audit();
    assert.equal(c.name,name);
    assert.equal(c.status,'implemented');
    assert.equal(c.lookupError,undefined);
    assert.equal(c.language,'ja');
    assert.equal(c.meta.category,'Trainer');
    assert.equal(c.meta.trainerType,'Stadium');
    assert.equal(c.meta.translationSource,'PBL 76');
    assert.equal(c.meta.effect,text);
    assert.equal(c.meta.sourceUrl,'https://limitlesstcg.com/cards/jp/M5/79');
    assert.equal(c.meta.image,'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpc/M5/M5_79_R_JP.png');
    const details=await r.api.fetchDetails({...saved,name,setCode:'m5',cardNumber:'079'});
    assert.equal(details.name,name);
    assert.equal(details.effect,text);
    for(const change of [x=>x.name+='!',x=>x.setCode='M6',x=>x.cardNumber='80',x=>x.language='en',
      x=>x.meta.sourceUrl+='?wrong',x=>x.meta.effect+='!',x=>x.meta.effect=x.meta.effect.replace('2','3'),
      x=>x.meta.rules=['other'],x=>x.meta.trainerType='Item']){
      const card=structuredClone(c);change(card);r.context.card=card;
      assert.notEqual(vm.runInContext('cardImplementationState(card).key',r.context),'implemented',String(change));
    }
  }
  await assert.rejects(r.api.fetchDetails({...saved,categoryHint:'Pokemon'}),/category/);
});

function setup(){
  const f=loadFixture(),r=createEngineRunner(f,22),api=r.api;
  api.setup(f,r.random,r.choose,()=>true);
  api.setLocalAi(false);
  const g=api.state(),p=g.players.you,foe=g.players.codex;
  Object.assign(g,{turn:'you',phase:'play',firstPlayer:'codex',turnNumber:7,stadium:null,stadiumUsage:{},
    stadiumPlayedThisTurn:false,pendingPromotion:null,pendingCheckup:null});
  const run=(code,args={})=>{Object.assign(r.context,args);return vm.runInContext(code,r.context);};
  let id=0;
  function make(name){
    const card=structuredClone(run('VERIFIED_NEW_PRINT_DETAILS.find(c=>c.name===printName && c.language==="ja")',{printName:name}));
    assert.ok(card,name);
    return {...card,id:'test-'+id++};
  }
  for(const owner of [p,foe]){
    const active={...make('Relicanth'),energy:[{name:'Water Energy',id:'water'+id++,meta:{category:'Energy',energyType:'Water'}}],
      tools:[],damage:0,conditions:[],evolutionStack:[],enteredTurn:1};
    Object.assign(owner,{active,turnsTaken:3,attackedThisTurn:false,bench:[],hand:[],discard:[],deck:[sail,plume,jaw,'Amaura','Relicanth'].map(make)});
  }
  const stadium=make(site);
  p.hand=[stadium];
  api.placeStadium('you',stadium.id);
  assert.equal(g.stadium?.card,stadium);
  return {g,p,foe,api,run,make,stadium,choose:fn=>api.setChoices(r.random,fn,()=>true)};
}

test('search puts up to two verified Fossils directly on the Bench, with live Fossil Beatdown damage and evolution timing',async()=>{
  const {api,p,foe,g,make,choose,run}=setup();
  const [a,b,c]=p.deck;
  const altered=make(jaw);altered.meta.effect+='!';
  p.deck.push(altered,make(site));
  p.itemLockTurn=g.turnNumber;
  const hand=make(sail);p.hand.push(hand);
  assert.equal(api.preview('you',0).outcomes[0].damage,10);
  choose(q=>{
    assert.equal(q.kind,'cards');assert.equal(q.minCount,0);assert.equal(q.maxCount,2);
    assert.deepEqual(Array.from(q.candidates),[a,b,c]);
    return [b,c];
  });
  assert.equal(await api.useStadium('you'),true);
  assert.deepEqual(Array.from(p.bench),[b,c]);assert.equal(p.deck.length,5);
  assert.ok(!p.deck.includes(c) && !p.deck.includes(b) && p.hand.includes(hand));
  assert.equal(foe.bench.length,0);
  for(const card of p.bench){
    assert.equal(run('basicPokemon(check) && effectivePokemonHp(check)',{check:card}),60);
    assert.equal(card.damage,0);assert.equal(card.enteredTurn,g.turnNumber);
    for(const field of ['conditions','energy','tools','evolutionStack'])assert.equal(card[field].length,0);
  }
  assert.equal(api.preview('you',0).outcomes[0].damage,70);
  assert.equal(await api.useStadium('you'),false);
  assert.ok(g.log.some(e=>e.message.includes(site)&&e.message.includes(plume)&&e.message.includes(jaw)&&e.message.includes('shuffled')));
  const child=make('Archen');p.hand.push(child);
  assert.equal(run('canEvolveNormally("you",child,parent)',{child,parent:b}),false);
  g.turnNumber+=2;
  assert.equal(run('canEvolveNormally("you",child,parent)'),true);
  assert.equal(await run('insertEvolution("you",parent,child)'),true);
  assert.equal(api.preview('you',0).outcomes[0].damage,40);
});

test('both players have their own use each turn and can choose two copies of one Fossil',async()=>{
  const {api,g,p,foe,choose,make}=setup();
  p.deck=[make(jaw),make(jaw),make(plume),make(sail)];
  choose(q=>q.candidates.slice(0,2));
  assert.equal(await api.useStadium('codex'),false);
  assert.equal(await api.useStadium('you'),true);
  assert.deepEqual(Array.from(p.bench,c=>c.name),[jaw,jaw]);
  assert.notEqual(p.bench[0].id,p.bench[1].id);
  g.turn='codex';g.turnNumber++;
  assert.equal(await api.useStadium('codex'),true);
  assert.equal(await api.useStadium('codex'),false);
  assert.equal(foe.bench.length,2);
  g.turn='you';g.turnNumber++;
  assert.equal(await api.useStadium('you'),true);
  assert.equal(p.bench.length,4);
});

test('Bench and deck limits, pending actions and a single remaining slot',async()=>{
  const {api,p,g,run,make,choose}=setup();
  const deck=p.deck,can=()=>run('canUseActiveStadium("you")');
  p.deck=[];assert.equal(can(),false);p.deck=deck;
  for(const key of ['pendingPromotion','pendingCheckup']){g[key]='you';assert.equal(can(),false);g[key]=null;}
  p.attackedThisTurn=true;assert.equal(can(),false);p.attackedThisTurn=false;
  p.bench=Array.from({length:5},()=>make('Relicanth'));
  assert.equal(can(),false);assert.equal(await api.useStadium('you'),false);
  p.bench.pop();assert.equal(can(),true);
  choose(q=>{assert.equal(q.maxCount,1);return [q.candidates[0]];});
  assert.equal(await api.useStadium('you'),true);
  assert.equal(p.bench.length,5);assert.equal(p.deck.length,4);
});

for(const hasTarget of [true,false])test('a zero selection still shuffles and uses the Stadium, eligible Fossil present = '+hasTarget,async()=>{
  const {api,p,g,choose,make}=setup();
  if(!hasTarget)p.deck=[make('Amaura'),make('Relicanth')];
  const ids=p.deck.map(c=>c.id).sort();
  choose(q=>{assert.equal(q.candidates.length,hasTarget?3:0);return [];});
  assert.equal(await api.useStadium('you'),true);
  assert.equal(p.bench.length,0);assert.deepEqual(Array.from(p.deck,c=>c.id).sort(),ids);
  assert.ok(g.log.some(e=>e.message.includes(site)&&e.message.includes('shuffled')));
  assert.equal(await api.useStadium('you'),false);
});

for(const mode of ['duplicate','ineligible','over-limit','stale','stadium replaced','cancelled'])test('invalid Stadium search rolls back: '+mode,async()=>{
  const {api,p,g,choose,make}=setup();
  const before=p.deck.map(c=>c.id);
  choose(q=>{
    const [a,b,c]=q.candidates;
    if(mode==='duplicate')return [a,a];
    if(mode==='ineligible')return [p.deck[3]];
    if(mode==='over-limit')return [a,b,c];
    if(mode==='stale')p.deck.shift();
    if(mode==='stadium replaced')g.stadium={owner:'you',card:make(site)};
    return mode==='cancelled'?null:[a];
  });
  assert.equal(await api.useStadium('you'),false);
  const live=api.state();
  assert.equal(live.players.you.bench.length,0);
  assert.deepEqual(Array.from(live.players.you.deck,c=>c.id),before);
  assert.notEqual(live.stadiumUsage.you,live.turnNumber);
});

test('the alternate English title cannot replace the same Stadium',()=>{
  const {api,g,p,run,make,stadium}=setup();
  g.stadiumPlayedThisTurn=false;
  const other=make(quarry);p.hand.push(other);
  assert.equal(run('canPlayTrainerEffect(other,"you")',{other}),false);
  api.placeStadium('you',other.id);
  assert.equal(g.stadium.card,stadium);assert.ok(p.hand.includes(other));
});

test('Yami values and uses the search and explains the public goal',async()=>{
  const {api,g,foe,run,stadium}=setup();
  g.turn='codex';g.turnNumber++;g.stadiumPlayedThisTurn=false;
  api.setLocalAi(true);
  assert.ok(run('aiStadiumValue(site,player("codex"),player("you"),null)',{site:stadium})>0);
  assert.match(run('yamiDecisionReason({type:"stadium"})'),/Antique Fossils/);
  assert.equal(await api.useStadium('codex'),true);
  assert.equal(foe.bench.length,2);assert.equal(api.preview('codex',0).outcomes[0].damage,70);
});
