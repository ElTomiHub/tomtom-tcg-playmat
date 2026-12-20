const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {createEngineRunner,loadFixture}=require('./integration-harness.cjs');

const electivire={id:'me06-108',name:'Electivire',setCode:'DLR',cardNumber:'108',language:'en',
  meta:{category:'Pokemon',source:'TCGdex',language:'en',stage:'Stage 1',hp:140,types:['Lightning'],retreat:3,
    effect:'',abilities:[],rules:[],attacks:[
      {name:'Body Slam',cost:['Colorless','Colorless'],damage:30,
        effect:"Flip a coin. If heads, your opponent's Active Pokémon is now Paralyzed.",effectTextStatus:'present'},
      {name:'Voltaic Hammer',cost:['Lightning','Lightning','Colorless','Colorless'],damage:'60×',
        effect:'Discard any amount of Basic Energy from this Pokémon, and this attack does 60 damage for each card you discarded in this way.',effectTextStatus:'present'}
    ]}};
// The English TCGdex export has the two printed attacks but no separate ex rule.
const electivireEx={id:'print:DRI:69',tcgdexId:'sv10-069',name:'Electivire ex',setCode:'DRI',cardNumber:'69',language:'en',
  meta:{category:'Pokemon',source:'TCGdex',language:'en',stage:'Stage 1',hp:280,types:['Lightning'],retreat:4,
    effect:'',abilities:[],rules:[],attackMetadataStatus:'present',attacks:[
      {name:'Dual Bolt',cost:['Lightning','Colorless'],damage:'',
        effect:"This attack does 50 damage to 2 of your opponent's Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)",effectTextStatus:'present'},
      {name:'High-Voltage Press',cost:['Lightning','Lightning','Colorless'],damage:'180+',
        effect:"If this Pokémon has at least 2 extra Energy attached (in addition to this attack's cost), this attack does 100 more damage.",effectTextStatus:'present'}
    ]}};
const prints=[
  ["Amaura","M3","22","Pokemon",100],
  ["Aurorus","M3","84","Pokemon",170],
  ["Archen","SV11W","129","Pokemon",80],
  ["Archeops","SV11W","130","Pokemon",140],
  ["Tyrunt","M3","89","Pokemon",100],
  ["Tyrantrum","M3","44","Pokemon",180],
  ["Lacey","SV7","131","Supporter",0],
  ["Antique Sail Fossil","M3","69","Item",60],
  ["Antique Plume Fossil","SV11W","81","Item",60],
  ["Antique Jaw Fossil","M3","68","Item",60],
  ["Spinarak","SV5a","4","Pokemon",60],
  ["Ariados","SV5a","5","Pokemon",90],
  ["Tarountula","SV1V","79","Pokemon",40],
  ["Spidops ex","SV1V","101","Pokemon",260],
  ["Forest of Vitality","M3","109","Stadium",0],
  ["Tarountula","SV2D","7","Pokemon",50],
  ["Spidops ex","SV1V","8","Pokemon",260],
  ["Electabuzz","M6","22","Pokemon",90],
  ["Electivire ex","DRI","69","Pokemon",280],
  ["Magmar","M6","12","Pokemon",90],
  ["Magmortar","M6","79","Pokemon",140],
  ["Zinnia's Trust","M6","102","Supporter",0],
  ["Firebreather","M2","107","Supporter",0],
  ["Adventuring Lantern","M6","97","Item",0],
  ["Electivire ex","MC","237","Pokemon",280]
];
const missing=prints.map(([name,set,cardNumber,type])=>({id:set+cardNumber,name,setCode:set.toUpperCase(),cardNumber,
  categoryHint:type==='Pokemon'?'Pokemon':'Trainer',lookupError:'NetworkError',meta:null}));

test('saved TCGdex text stays unchanged and the 25 offline lookups resolve to their exact artwork and rules',async()=>{
  const r=createEngineRunner(loadFixture());
  r.api.loadSavedLibrary([electivire,...missing]);
  await r.api.checkLibrary();
  const audit=new Map(r.api.libraryAudit().map(c=>[c.id,c]));
  const saved=audit.get(electivire.id);
  assert.equal(saved?.status,'implemented');
  for(const key of ['attacks','abilities','effect','rules','source']) assert.deepEqual(structuredClone(saved.meta[key]),electivire.meta[key]);
  for(const [name,set,n,type,hp] of prints) {
    const card=audit.get(set+n);
    assert.equal(card?.status,'implemented',name+' '+set+n);
    assert.equal(card.lookupError,undefined);
    assert.equal(card.language,set==='DRI'?'en':'ja');
    assert.equal(Number(card.meta.hp),hp);
    assert.equal(card.meta.trainerType || card.meta.category,type);
    assert.ok(card.meta.image.endsWith(set==='DRI'?'DRI_069_R_EN.png':set+'_'+n+'_R_JP.png'));
    const fetched=await r.api.fetchDetails({name,setCode:set,cardNumber:n.padStart(3,'0')});
    assert.equal(fetched.image,card.meta.image);
    if(set!=='DRI') assert.equal(fetched.sourceUrl,'https://limitlesstcg.com/cards/jp/'+set+'/'+n);
  }
  assert.equal((await r.api.fetchDetails({name:'Adventure Lantern',setCode:'M6',cardNumber:'97'})).name,'Adventure Lantern');
});

test('both TCGdex records and 24 lookup errors become Implemented on load and recheck, without editing saved text',async()=>{
  const {api}=createEngineRunner(loadFixture());
  const batch=[electivire,electivireEx,...missing.filter(c=>c.setCode!=='DRI')];
  assert.equal(batch.length,26);
  api.loadSavedLibrary(batch);
  for(const phase of ['load','recheck']){
    if(phase==='recheck') await api.checkLibrary();
    const audit=new Map(api.libraryAudit().map(c=>[c.id,c]));
    for(const input of batch){
      const card=audit.get(input.id);
      assert.equal(card?.status,'implemented',phase+' '+input.name+' '+input.setCode);
      assert.equal(card.lookupError,undefined);
      if(input.meta) for(const key of ['rules','attacks','abilities','effect','source'])
        assert.deepEqual(structuredClone(card.meta[key]),input.meta[key]);
    }
  }
});

function setup(){
  const f=loadFixture(),r=createEngineRunner(f,73),api=r.api;
  api.setup(f,r.random,r.choose,()=>true);
  api.setLocalAi(false);
  const game=api.state(),p=game.players.you,foe=game.players.codex;
  Object.assign(game,{turn:'you',phase:'play',turnNumber:7,firstPlayer:'codex',pendingPromotion:null,pendingCheckup:null});
  for(const owner of [p,foe]) Object.assign(owner,{turnsTaken:3,attackedThisTurn:false,bench:[],hand:[],discard:[]});
  let id=0;
  const make=(name,set)=> {
    const record=structuredClone([electivire,...missing].find(c=>c.name===name && (!set || c.setCode===set)));
    assert.ok(record,name);
    const c={...record,id:'m-'+(++id),energy:[],tools:[],conditions:[],evolutionStack:[],damage:0,enteredTurn:0,evolvedTurn:-1};
    api.repairMetadata(c);
    assert.ok(c.meta,name);
    return c;
  };
  const energy=(type='Lightning')=>({id:'e-'+(++id),name:type+' Energy',meta:{category:'Energy',energyType:type}});
  const active=(name,...types)=>{
    p.active=make(name);
    p.active.energy=types.map(energy);
    return p.active;
  };
  active('Electivire','Lightning','Lightning','Water','Fire');
  foe.active=make('Electivire ex');
  const run=(code,vars={})=>{Object.assign(r.context,vars);return vm.runInContext(code,r.context);};
  const choices=(choose=r.choose,coin=()=>true)=>api.setChoices(r.random,choose,coin);
  const logs=()=>api.state().log.map(e=>e.message).join('\n');
  return {api,game,p,foe,make,energy,active,run,choices,logs};
}

test('only the exact TCGdex DRI 69 record can omit the printed ex rule',()=>{
  const {run,api,make}=setup();
  for(const change of [
    c=>c.tcgdexId='sv10-070', c=>c.cardNumber='70', c=>c.meta.source='Limitless', c=>delete c.meta.rules,
    c=>c.meta.rules=['Different rule'], c=>c.meta.abilities=[{name:'Unverified'}], c=>c.meta.attacks.pop(),
    c=>c.meta.attacks[0].effect+='!', c=>c.meta.attacks[1].damage='180', c=>c.meta.attacks[1].cost[0]='Fire'
  ]){
    const card=structuredClone(electivireEx);
    change(card);
    api.repairMetadata(card);
    assert.equal(run('cardImplementationState(card).key',{card}),'registered',String(change));
    assert.equal(run('attackEffectRuleFor(card,card.meta.attacks[0])'),null);
  }
  for(const card of [make('Electivire ex','MC'),make('Spidops ex','SV1V')]){
    card.meta.rules=[];
    assert.equal(run('cardImplementationState(card).key',{card}),'registered');
  }
});

test('TCGdex Electivire ex still has a Rule Box, awards two Prizes and uses the saved attacks',async()=>{
  const {api,p,foe,run,energy,make,logs}=setup();
  const ex=p.active=Object.assign(make('Electivire ex','DRI'),structuredClone(electivireEx));
  assert.equal(run('withoutRuleBox(ex)',{ex}),false);
  assert.equal(run('prizeCountFor(ex)'),2);
  ex.energy=[energy('Water'),energy('Fire'),energy('Water')];
  assert.equal(api.attackOptions('you').length,0);
  ex.energy=[energy(),energy(),energy('Fire')];
  assert.equal(api.attackOptions('you').length,2);
  assert.equal(api.preview('you',1).outcomes[0].damage,180);
  ex.energy.push(energy('Fire'),energy('Water'));
  foe.active=Object.assign(make('Electivire ex','DRI'),{meta:structuredClone(ex.meta)});
  foe.bench=[make('Magmar')];
  const prizes=p.prizes.length;
  assert.equal(await api.attack('you',1),true);
  assert.equal(p.prizes.length,prizes-2);
  assert.match(logs(),/High-Voltage Press/);
  assert.deepEqual(ex.meta.rules,[]);
});

test('changed text, cost, damage, print, rules, provenance and missing actions all fail closed',()=>{
  const {make,run,api}=setup();
  for(const [name,change] of [
    ['Electivire',c=>c.cardNumber='31'],['Electivire',c=>c.meta.attacks.pop()],
    ['Electivire',c=>c.meta.attacks[0].damage=40],['Electivire',c=>c.meta.attacks[1].damage='60x'],
    ['Electivire',c=>c.meta.attacks[1].cost[0]='Fire'],['Electivire',c=>c.meta.attacks[1].effect+='!'],
    ['Electivire',c=>c.meta.rules.push('Unknown')],['Electivire',c=>c.language='ja'],
    ['Spinarak',c=>c.meta.attacks[0].damage=30],['Archeops',c=>c.meta.abilities=[]],
    ['Antique Sail Fossil',c=>c.meta.abilities[0].effect+='!'],['Lacey',c=>c.meta.sourceUrl+='?wrong'],
    ['Magmortar',c=>c.meta.abilities[0].effect+='!'],['Adventuring Lantern',c=>c.meta.effect+='!']
  ]) {
    const card=make(name);
    change(card);
    const before=structuredClone(card.meta);
    api.repairMetadata(card);
    assert.deepEqual(structuredClone(card.meta),before);
    assert.notEqual(run('cardImplementationState(card).key',{card}),'implemented',name+' '+change);
  }
});

for (const heads of [false,true]) test('Body Slam always does 30 and only paralyzes on heads '+heads,async()=>{
  const {api,p,foe,choices,logs}=setup();
  p.active.energy.length=2;
  assert.equal(api.attackOptions('you').length,1);
  choices(undefined,()=>heads);
  assert.equal(await api.attack('you',0),true);
  assert.equal(foe.active.damage,30);
  assert.equal(foe.active.conditions.some(c=>c.type==='paralyzed'),heads);
  assert.match(logs(),heads?/Body Slam: heads/:/Body Slam: tails/);
});

test('Voltaic Hammer only counts chosen attached Basic cards, previews modifiers and preserves other zones',async()=>{
  const {api,p,foe,energy,choices,logs,make}=setup();
  const a=p.active;
  const [l1,l2,water,fire]=a.energy;
  a.energy=[l1,water,fire,energy('Fire')];
  assert.equal(api.attackOptions('you').length,1);
  const special=energy('Special');
  a.energy=[l1,l2,water,fire,special];
  p.hand=[energy()];p.bench=[make('Magmar')];p.bench[0].energy=[energy()];
  foe.active.meta.weaknesses=[{type:'Lightning',value:'×2'}];
  assert.deepEqual(Array.from(api.preview('you',1).outcomes,o=>o.damage),[0,120,240,360,480]);
  choices(q=>{
    assert.equal(q.minCount,0);assert.equal(q.maxCount,4);
    assert.deepEqual(Array.from(q.candidates),[l1,l2,water,fire]);return [water,fire];
  });
  assert.equal(await api.attack('you',1),true);
  assert.equal(foe.active.damage,240);
  assert.deepEqual(Array.from(a.energy),[l1,l2,special]);
  assert.deepEqual(Array.from(p.discard),[water,fire]);
  assert.equal(p.hand.length,1);assert.equal(p.bench[0].energy.length,1);
  assert.match(logs(),/discarded 2 Basic Energy cards from Electivire/);
});

for(const mode of ['cancel','duplicate','stale','special','hand','zero']) test('Voltaic Hammer payment '+mode,async()=>{
  const {api,p,foe,choices,energy,game}=setup();
  const a=p.active,basic=a.energy[0],special=energy('Special'),hand=energy();
  p.hand=[hand];a.energy.push(special);
  choices(()=>{
    if (mode==='stale'){a.energy.shift();return [basic];}
    return {cancel:null,duplicate:[basic,basic],special:[special],hand:[hand],zero:[]}[mode];
  });
  assert.equal(await api.attack('you',1),mode==='zero');
  assert.equal(game.turn==='codex',mode==='zero');
  assert.equal(foe.active.damage,0);
  assert.equal(p.discard.length,0);
});

test('Yami pays only enough for a KO and preserves Lightning first',async()=>{
  const {api,p,foe,make,energy,game}=setup();
  api.setLocalAi(true);
  game.turn='codex';
  p.active=make('Electabuzz');p.bench=[make('Spinarak')];
  const a=foe.active=make('Electivire');
  a.energy=['Lightning','Lightning','Fire','Water'].map(energy);
  assert.equal(await api.attack('codex',1),true);
  assert.deepEqual(Array.from(a.energy,c=>c.name),['Lightning Energy','Lightning Energy']);
  assert.equal(foe.discard.length,2);
});

for(const set of ['DRI','MC']) test('Dual Bolt hits two different Pokémon, uses Active weakness only and spends no Energy '+set,async()=>{
  const {api,p,foe,make,energy,choices}=setup();
  const a=p.active=make('Electivire ex',set);
  a.energy=[energy(),energy('Fire')];
  foe.active.meta.weaknesses=[{type:'Lightning',value:'×2'}];
  foe.bench=[make('Amaura'),make('Magmar')];foe.bench[0].meta.weaknesses=foe.active.meta.weaknesses;
  const first=foe.active,second=foe.bench[0];
  let i=0;
  choices(q=>{assert.equal(q.kind,'pokemon-target');assert.equal(q.candidates.length,3-i);return [first,second][i++];});
  assert.equal(await api.attack('you',0),true);
  assert.equal(first.damage,100);assert.equal(second.damage,50);assert.equal(foe.bench[1].damage,0);
  assert.equal(a.energy.length,2);assert.equal(p.discard.length,0);
});

test('Dual Bolt handles one target, High-Voltage Press counts two extra Energy',async()=>{
  const {active,api,foe,energy}=setup();
  const a=active('Electivire ex','Lightning','Lightning','Water','Fire');
  assert.equal(api.preview('you',1).outcomes[0].damage,180);
  a.energy.push(energy());
  assert.equal(api.preview('you',1).outcomes[0].damage,280);
  assert.equal(await api.attack('you',0),true);
  assert.equal(foe.active.damage,50);
});

test('Buddy Boost assigns each type once, excludes ex and preserves normal attachment',async()=>{
  const {api,p,make,energy,choices}=setup();
  const a=p.active,b=make('Magmortar'),ex=make('Electivire ex');
  p.bench=[b,ex];p.energyAttachedThisTurn=false;
  const fire=energy('Fire'),bolt=energy(),other=energy('Fire'),water=energy('Water');
  p.hand=[fire,bolt,water,other];
  let i=0;
  choices(q=>{
    if(q.kind==='cards') return [q.candidates[0]];
    assert.deepEqual(Array.from(q.candidates),[a,b]);return [b,a][i++];
  });
  assert.equal(await api.useAbility('you',b.id,'Buddy Boost'),true);
  assert.deepEqual(Array.from(p.hand),[water,other]);assert.equal(a.energy.at(-1),bolt);
  assert.equal(b.energy[0],fire);assert.equal(p.energyAttachedThisTurn,false);
  assert.equal(await api.useAbility('you',b.id,'Buddy Boost'),false);
});

test('Buddy Boost cancellation before second assignment changes nothing',async()=>{
  const {api,p,make,energy,choices}=setup();
  const m=make('Magmortar');
  p.bench=[m];p.hand=[energy('Fire'),energy()];
  let i=0;
  choices(q=>q.kind==='cards'?[q.candidates[0]]:i++?null:m);
  assert.equal(await api.useAbility('you',m.id,'Buddy Boost'),false);
  const live=api.state().players.you;
  assert.equal(live.hand.length,2);assert.equal(live.bench[0].energy.length,0);assert.ok(!live.bench[0].abilityUses?.['Buddy Boost']);
});

test('Firebreather caps at seven, Lantern searches one of each and never takes Special Energy',async()=>{
  const {api,p,make,energy,choices}=setup();
  const fire=make('Firebreather'),lantern=make('Adventuring Lantern');
  p.hand=[fire,lantern];
  p.deck=[...Array.from({length:9},()=>energy('Fire')),energy(),energy('Special')];
  choices(q=>q.candidates.slice(0,q.maxCount));
  await api.playCard('you',fire.id);
  assert.equal(p.hand.length,8);assert.equal(p.supporterPlayedThisTurn,true);
  await api.playCard('you',lantern.id);
  assert.equal(p.hand.length,9);assert.equal(p.hand.filter(c=>c.name==='Lightning Energy').length,1);
  assert.equal(p.deck.length,2);assert.ok(p.deck.some(c=>c.name==='Special Energy'));
});

for(const count of [0,2])test('Zinnia switches then moves one Energy when possible, available '+count,async()=>{
  const {api,p,make,choices}=setup();
  const card=make("Zinnia's Trust"),next=make('Magmortar'),old=p.active;
  old.energy.length=count;old.conditions=[{type:'asleep'}];
  p.hand=[card];p.bench=[next];
  choices(q=>q.kind==='pokemon-target'?next:[q.candidates.at(-1)]);
  await api.playCard('you',card.id);
  assert.equal(p.active,next);assert.equal(p.bench[0],old);assert.equal(old.conditions.length,0);
  assert.equal(next.energy.length,count?1:0);assert.equal(old.energy.length,count?1:0);
  assert.equal(p.supporterPlayedThisTurn,true);
});

for(const prizes of [3,4])test('Lacey uses opponent remaining Prizes '+prizes,async()=>{
  const {api,p,foe,make,energy,run}=setup();
  const card=make('Lacey');p.hand=[card];const deck=p.deck;p.deck=[];
  assert.equal(run('canPlayTrainerEffect(card,"you")',{card}),false);
  p.deck=deck;p.hand.push(energy());foe.prizes.length=prizes;
  await api.playCard('you',card.id);
  assert.equal(p.hand.length,prizes===3?8:4);assert.equal(p.discard[0],card);
});

test('Call for Family respects Bench space and does not find Fossils or evolutions',async()=>{
  const {api,p,make,active,choices}=setup();
  active('Electabuzz','Water');
  p.bench=Array.from({length:4},()=>make('Magmar'));
  p.deck=[make('Antique Plume Fossil'),make('Archen'),make('Electabuzz'),make('Spinarak')];
  choices(q=>{assert.equal(q.maxCount,1);assert.equal(q.candidates.length,2);return [q.candidates[0]];});
  assert.equal(await api.attack('you',0),true);
  assert.equal(p.bench.length,5);assert.equal(p.bench.at(-1).name,'Electabuzz');
});

test('Gather Strength offers only Basic Energy and reveals up to two',async()=>{
  const {api,p,make,active,energy,choices}=setup();
  active('Magmar','Fire');p.deck=[energy('Fire'),energy(),energy('Special'),make('Spinarak')];
  choices(q=>{assert.equal(q.maxCount,2);assert.equal(q.candidates.length,2);return q.candidates;});
  assert.equal(await api.attack('you',0),true);
  assert.equal(p.hand.length,2);assert.equal(p.deck.length,2);
});

test('Stacked Retreat modifiers affect both the payment and Wire Hang, Big Net only affects Evolutions',async()=>{
  const {api,p,foe,active,make,run}=setup();
  active('Spidops ex','Grass','Grass');
  p.bench=[make('Spidops ex'),make('Ariados')];
  assert.equal(run('retreatCostForPokemon(player("codex").active)'),7);
  assert.equal(api.preview('you',0).outcomes[0].damage,300);
  foe.active=make('Electabuzz');
  assert.equal(run('retreatCostForPokemon(player("codex").active)'),4);
  assert.equal(api.preview('you',0).outcomes[0].damage,210);
  foe.active=make('Electivire ex');
  active('Ariados','Grass');
  assert.equal(await api.attack('you',0),true);
  assert.equal(foe.active.damage,220);
});

test('Forest of Vitality enables same-turn Grass evolution but never on first turn',()=>{
  const {p,game,active,make,run}=setup();
  game.stadium={card:make('Forest of Vitality'),owner:'codex'};
  const t=active('Tarountula');t.enteredTurn=game.turnNumber;
  const evo=make('Spidops ex');
  const allowed=()=>run('canEvolveNormally("you",evo,t)',{evo,t});
  assert.equal(allowed(),true);p.turnsTaken=0;assert.equal(allowed(),false);
  p.turnsTaken=1;game.stadium=null;assert.equal(allowed(),false);
});

test('the Clay Burst Tarountula locks retreat and switching clears it',async()=>{
  const {api,p,foe,make,energy,run}=setup();
  p.active=make('Tarountula','SV2D');p.active.energy=[energy('Grass')];
  assert.equal(await api.attack('you',0),true);
  assert.equal(foe.active.damage,10);assert.equal(foe.active.retreatLockUntilTurn,8);
  run('clearPokemonConditions(player("codex").active)');
  assert.equal(foe.active.retreatLockUntilTurn,undefined);
});

for(const [name,evo] of [['Antique Plume Fossil','Archen'],['Antique Sail Fossil','Amaura'],['Antique Jaw Fossil','Tyrunt']])
test(name+' is an Item outside play, a 60 HP Basic on board and an evolution parent',async()=>{
  const {api,p,make,run,game}=setup();
  const card=make(name),child=make(evo);
  p.hand=[card,child];
  assert.equal(run('openingPokemon(card)',{card}),false);
  p.itemLockTurn=game.turnNumber;
  assert.equal(run('canPlayTrainerEffect(card,"you")'),false);delete p.itemLockTurn;
  p.bench=Array.from({length:5},()=>make('Magmar'));
  assert.equal(run('canPlayTrainerEffect(card,"you")'),false);p.bench=[];
  await api.playCard('you',card.id);
  assert.equal(p.bench[0],card);assert.ok(!p.discard.includes(card));
  assert.equal(run('basicPokemon(card) && pokemonHasType(card,"colorless")'),true);
  assert.equal(run('effectivePokemonHp(card)'),60);
  assert.equal(run('applyPokemonCondition(card,{type:"burned"})'),false);
  assert.equal(run('retreatPaymentCards(card)'),null);
  assert.equal(run('canEvolveNormally("you",child,card)',{child}),false);
  game.turnNumber+=2;
  assert.equal(run('canEvolveNormally("you",child,card)'),true);
  assert.equal(await run('insertEvolution("you",card,child)'),true);
  assert.equal(p.bench[0],child);assert.equal(child.evolutionStack[0].meta.category,'Trainer');
});

test('Fossil discard removes its attachments without awarding a Prize',async()=>{
  const {api,p,foe,make,run,energy}=setup();
  const card=make('Antique Jaw Fossil'),e=energy(),prizes=foe.prizes.length;
  p.hand=[card];await api.playCard('you',card.id);
  card.energy.push(e);
  assert.equal(run('discardOpeningDoll("you",card)',{card}),true);
  assert.equal(p.bench.length,0);assert.equal(p.discard.length,2);
  assert.equal(p.discard[0].id,card.id);assert.equal(p.discard[1],e);
  assert.equal(run('basicPokemon(player("you").discard[0])'),false);
  assert.equal(foe.prizes.length,prizes);
});

test('Dual Bolt respects Intimidating Jaw before weakness and Plume Protection on the Bench',async()=>{
  const {api,foe,active,make}=setup();
  active('Electivire ex','Lightning','Fire');
  foe.active=make('Antique Jaw Fossil');foe.bench=[make('Antique Plume Fossil')];
  assert.equal(await api.attack('you',0),true);
  assert.equal(foe.active.damage,20);assert.equal(foe.bench[0].damage,0);
});

test('Protective Sail prevents an opposing Supporter gust, not an Item',async()=>{
  const {foe,make,run}=setup();
  const original=foe.active,sail=make('Antique Sail Fossil');
  foe.bench=[sail];
  const gust=trainerType=>run('resolveGustOpponent(source,"you",false)',{source:{id:'gust',name:'Gust',meta:{category:'Trainer',trainerType}}});
  await gust('Supporter');assert.equal(foe.active,original);
  await gust('Item');assert.equal(foe.active,sail);
});

test('Ancient Wing devolves just one target, returns its top stage and keeps attachments and damage',async()=>{
  const {api,p,foe,make,energy,run}=setup();
  const bird=make('Archeops'),parent=make('Antique Sail Fossil'),child=make('Amaura'),e=energy();
  p.bench=[bird];child.evolutionStack=[parent];child.energy=[e];child.damage=20;foe.active=child;
  foe.bench=[make('Tyrantrum')];foe.bench[0].evolutionStack=[make('Tyrunt')];
  const can=()=>run('canUsePokemonAbility(bird,bird.meta.abilities[0],"you")',{bird});
  assert.equal(can(),false);p.active=bird;p.bench=[];
  assert.equal(await api.useAbility('you',bird.id,'Ancient Wing'),true);
  assert.equal(foe.active.id,parent.id);assert.equal(foe.active.meta.category,'Trainer');
  assert.equal(foe.active.damage,20);assert.equal(foe.active.energy[0],e);
  assert.equal(foe.hand.at(-1).id,child.id);assert.equal(foe.bench[0].name,'Tyrantrum');assert.equal(can(),false);
});

test('Ancient Wing can knock out the reverted stage without ending the ability user’s turn',async()=>{
  const {api,p,foe,active,make,game}=setup();
  const bird=active('Archeops'),prizes=p.prizes.length;
  foe.active=make('Tyrantrum');foe.active.damage=120;foe.active.evolutionStack=[make('Tyrunt')];
  foe.bench=[make('Magmar')];
  assert.equal(await api.useAbility('you',bird.id,'Ancient Wing'),true);
  assert.equal(p.prizes.length,prizes-1);assert.equal(foe.active.name,'Magmar');
  assert.equal(game.turn,'you');assert.equal(p.attackedThisTurn,false);
});

test('Tundra Wall reduces once after weakness for Water-powered Pokémon, including Benched targets',()=>{
  const {foe,make,energy,run}=setup();
  foe.bench=[make('Aurorus'),make('Aurorus')];
  foe.active.meta.weaknesses=[{type:'Lightning',value:'×2'}];
  const damage=(target,zone)=>run('calculateAttackDamageModifiers("you","codex",target,zone,80).applied',{target,zone});
  assert.equal(damage(foe.active,'active'),160);
  foe.active.energy=[energy('Water')];assert.equal(damage(foe.active,'active'),110);
  foe.bench[0].energy=[energy('Water')];assert.equal(damage(foe.bench[0],'bench'),30);
});

test('Freezing Chill prevents attacks until the next turn ends, switching clears it',async()=>{
  const {api,foe,active,run}=setup();
  active('Aurorus','Water','Water','Lightning');
  assert.equal(await api.attack('you',0),true);
  assert.equal(foe.active.damage,150);assert.equal(foe.active.cannotAttackUntilTurn,8);
  run('clearPokemonConditions(player("codex").active)');assert.equal(foe.active.cannotAttackUntilTurn,undefined);
});

test('Tyrantrum gains HP once with Special Energy, Wreak Havoc mills the top card for each heads',async()=>{
  const {api,foe,active,make,energy,choices,run,logs}=setup();
  const d=active('Tyrantrum','Fighting','Fire');
  assert.equal(run('effectivePokemonHp(d)',{d}),180);
  d.energy.push(energy('Special'),energy('Mist'));
  assert.equal(run('effectivePokemonHp(d)'),330);
  d.energy.length=2;assert.equal(run('effectivePokemonHp(d)'),180);
  foe.active=make('Spidops ex');
  foe.deck=[make('Spinarak'),make('Archen'),make('Amaura'),make('Magmar')];
  const flips=[true,true,false];choices(undefined,()=>flips.shift());
  assert.equal(await api.attack('you',0),true);
  assert.deepEqual(Array.from(foe.discard,c=>c.name),['Magmar','Amaura']);
  assert.match(logs(),/2 heads, then tails/);
});

test('Archen adds 30 per heads and Tyrunt multiplies its own damage counters',async()=>{
  const {active,api,foe,make,choices}=setup();
  foe.active=make('Spidops ex');
  const d=active('Tyrunt','Fighting','Fire');
  assert.equal(api.preview('you',0).outcomes[0].damage,0);d.damage=40;
  assert.equal(api.preview('you',0).outcomes[0].damage,80);
  active('Archen','Fighting','Water');
  assert.deepEqual(Array.from(api.preview('you',0).outcomes,o=>o.damage),[30,60,90]);
  const flips=[true,false];choices(undefined,()=>flips.shift());
  assert.equal(await api.attack('you',0),true);assert.equal(foe.active.damage,60);
});

test('removing Tyrantrum’s last Special Energy triggers a Knock Out before the next action',async()=>{
  const {p,foe,make,energy,run,game}=setup();
  const d=foe.active=make('Tyrantrum'),prizes=p.prizes.length;
  d.energy=[energy('Special')];d.damage=200;foe.bench=[make('Archen')];
  assert.equal(await run('runEffectTransaction(async()=>{player("codex").discard.push(d.energy.pop()); return true;})',{d}),true);
  assert.equal(p.prizes.length,prizes-1);assert.equal(foe.active.name,'Archen');
  assert.equal(game.turn,'you');
});

test('a Fossil Knock Out awards one Prize and removes its in-play state',async()=>{
  const {api,p,foe,make,active}=setup();
  active('Magmar','Fire','Fire');
  const fossil=foe.active=make('Antique Plume Fossil'),prizes=p.prizes.length;
  foe.bench=[make('Archen')];fossil.damage=30;
  assert.equal(await api.attack('you',1),true);
  assert.equal(foe.active.name,'Archen');assert.equal(p.prizes.length,prizes-1);
  assert.equal(foe.discard[0].damage,undefined);assert.equal(foe.discard[0].meta.category,'Trainer');
});

test('Icy Wind and String Shot use the normal status and checkup sequence',async()=>{
  for(const [name,type,status] of [['Amaura','Water','asleep'],['Tarountula','Grass','paralyzed']]){
    const {api,active,foe,choices}=setup();
    active(name,type,'Water');
    choices(undefined,()=>name==='Tarountula');
    assert.equal(await api.attack('you',0),true);
    assert.equal(foe.active.conditions[0]?.type,status);
  }
});

test('Voltaic Hammer accepts an explicit subset, rejects off-board IDs and never spends Special Energy',async()=>{
  const {api,p,foe,energy}=setup();
  const [first,second]=p.active.energy,special=energy('Special');
  p.active.energy.push(special);
  assert.equal(await api.attack('you',1,[first.id,first.id]),false);
  assert.equal(await api.attack('you',1,[special.id]),false);
  assert.equal(await api.attack('you',1,['missing']),false);
  assert.equal(await api.attack('you',1,[first.id,second.id]),true);
  assert.equal(foe.active.damage,120);assert.ok(p.active.energy.includes(special));
});

test('switching and Energy movement roll back together on cancellation',async()=>{
  const {api,make,p,choices}=setup();
  const card=make("Zinnia's Trust"),old=p.active;
  p.hand=[card];p.bench=[make('Magmar')];
  choices(q=>q.kind==='cards'?null:q.candidates[0]);
  await api.playCard('you',card.id);
  const live=api.state().players.you;
  assert.equal(live.active.id,old.id);assert.equal(live.active.energy.length,4);
  assert.equal(live.hand[0].id,card.id);assert.ok(!live.supporterPlayedThisTurn);
});
