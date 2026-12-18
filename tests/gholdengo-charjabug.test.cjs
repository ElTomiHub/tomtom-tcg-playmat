const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {createEngineRunner,loadFixture}=require('./integration-harness.cjs');

// Reproduce the two TCGdex records independently of the playmat's fallback data.
const saved=[
  {id:'sv04-252',name:'Gholdengo ex',setCode:'PAR',cardNumber:'252',language:'en',
    meta:{category:'Pokemon',source:'TCGdex',language:'en',stage:'Stage 1',types:['Metal'],hp:260,effect:'',rules:[],
      attacks:[{name:'Make It Rain',cost:['Metal'],damage:'50×',effectTextStatus:'present',
        effect:'Discard any number of Basic Energy cards from your hand. This attack does 50 damage for each card you discarded in this way.'}],
      abilities:[{name:'Coin Bonus',type:'Ability',effect:'Once during your turn, you may draw a card. If this Pokémon is in the Active Spot, draw 1 more card.'}]}},
  {id:'sv07-052',name:'Charjabug',setCode:'SCR',cardNumber:'52',language:'en',
    meta:{category:'Pokemon',source:'TCGdex',language:'en',stage:'Stage 1',types:['Lightning'],hp:80,effect:'',abilities:[],rules:[],
      attacks:[{name:'Parallel Placement',cost:['Lightning'],damage:'',effectTextStatus:'present',
        effect:'Search your deck for up to 3 Charjabug and put them onto your Bench. Then, shuffle your deck.'}]}}
];
const jp=[
  ['Gimmighoul','M6a','67',60,'Psychic',1,'Darkness','Fighting'],
  ['Gholdengo','M6a','118',130,'Metal',2,'Fire','Grass'],
  ['Meowth','M6a','120',60,'Colorless',1,'Fighting'],
  ['Persian','M7','70',100,'Colorless',1,'Fighting'],
  ['Alolan Meowth','M6a','115',60,'Darkness',1,'Grass'],
  ['Galarian Meowth','M6a','117',70,'Metal',1,'Fire','Grass'],
  ['Mesagoza','SV1V','78',0,undefined,null]
];
const missing=jp.map(([name,set,cardNumber,hp])=>({id:set+cardNumber,name,setCode:set.toUpperCase(),cardNumber,
  categoryHint:hp?'Pokemon':'Trainer',lookupError:'NetworkError',meta:null}));

test('the library check recognizes both saved records unchanged and repairs all seven Japanese prints offline',async()=>{
  const r=createEngineRunner(loadFixture());
  r.api.loadSavedLibrary([...saved,...missing]);
  await r.api.checkLibrary();
  const audit=new Map(r.api.libraryAudit().map(card=>[card.id,card]));
  for (const row of [...saved,...missing]) {
    const card=audit.get(row.id);
    assert.equal(card?.status,'implemented',row.name);
    assert.equal(card.lookupError,undefined);
    if (row.meta) {
      for (const key of ['attacks','abilities','rules','effect','source'])
        assert.deepEqual(structuredClone(card.meta[key]),row.meta[key]);
    }
  }
  for (const [name,set,n,hp,type,retreat,weak,resist] of jp) {
    const card=audit.get(set+n),meta=card.meta;
    assert.equal(card.name,name);
    assert.equal(card.language,'ja');
    assert.equal(Number(meta.hp),hp);
    assert.equal(meta.types[0],type);
    assert.equal(meta.retreat,retreat);
    assert.equal(meta.weaknesses[0]?.type,weak);
    assert.equal(meta.resistances[0]?.type,resist);
    assert.ok(meta.image.endsWith('/tpc/'+set+'/'+set+'_'+n+'_R_JP.png'));
    assert.equal(meta.sourceUrl,'https://limitlesstcg.com/cards/jp/'+set+'/'+n);
    assert.equal((await r.api.fetchDetails({name,setCode:set,cardNumber:n.padStart(3,'0')})).image,meta.image);
  }
  assert.equal(audit.get('M770').meta.translationStatus,'unofficial');
  assert.equal(audit.get('SV1V78').meta.trainerType,'Stadium');
});

function setup() {
  const f=loadFixture(),r=createEngineRunner(f,73),api=r.api;
  api.setup(f,r.random,r.choose,()=>true);
  api.setLocalAi(false);
  const game=api.state(),p=game.players.you,foe=game.players.codex;
  Object.assign(game,{turn:'you',phase:'play',turnNumber:7,firstPlayer:'codex',pendingPromotion:null,pendingCheckup:null});
  for (const owner of [p,foe]) Object.assign(owner,{turnsTaken:3,attackedThisTurn:false,bench:[],hand:[],discard:[]});
  let id=0;
  const make=name=>{
    const record=structuredClone([...saved,...missing].find(c=>c.name===name));
    const c={...record,id:'new-'+(++id),energy:[],tools:[],conditions:[],evolutionStack:[],damage:0,enteredTurn:0,evolvedTurn:-1};
    api.repairMetadata(c);
    assert.ok(c.meta,name);
    return c;
  };
  const energy=(type='Metal')=>({id:'e-'+(++id),name:type+' Energy',meta:{category:'Energy',energyType:type}});
  const active=(name,...types)=>{
    p.active=make(name);
    p.active.energy=types.map(energy);
    return p.active;
  };
  foe.active=make('Gholdengo ex');
  const run=(code,vars={})=>{Object.assign(r.context,vars);return vm.runInContext(code,r.context);};
  const choices=(choose=r.choose,coin=()=>true,present)=>api.setChoices(r.random,choose,coin,present);
  const logs=()=>api.state().log.map(e=>e.message).join('\n');
  return {api,game,p,foe,make,energy,active,run,choices,logs};
}

test('different prints, incomplete actions, wrong language, changed text, cost, damage and translation fail closed',()=>{
  const {make,run,api}=setup();
  for (const [name,change] of [
    ['Gholdengo ex',c=>c.cardNumber='253'],['Gholdengo ex',c=>c.meta.abilities=[]],
    ['Gholdengo ex',c=>c.meta.abilities[0].effect+=' Draw again.'],['Gholdengo ex',c=>c.meta.abilities[0].type='Other'],
    ['Gholdengo ex',c=>c.meta.attacks[0].damage='50x'],['Gholdengo ex',c=>c.meta.attacks[0].effect+='!'],
    ['Charjabug',c=>c.meta.attacks[0].cost=['Metal']],['Charjabug',c=>c.meta.attacks[0].name='Parallel Lineup'],
    ['Charjabug',c=>c.language='ja'],['Charjabug',c=>c.setCode='SV7'],
    ['Gholdengo',c=>c.meta.attacks.shift()],['Galarian Meowth',c=>c.meta.attacks.pop()],
    ['Meowth',c=>c.meta.sourceUrl+='?wrong'],['Persian',c=>c.meta.translationStatus='official'],
    ['Mesagoza',c=>c.meta.effect+=' Draw.']
  ]) {
    const card=make(name);
    change(card);
    const before=structuredClone(card.meta);
    api.repairMetadata(card);
    assert.deepEqual(structuredClone(card.meta),before);
    assert.notEqual(run('cardImplementationState(card).key',{card}),'implemented',name+' '+change);
  }
  for (const key of ['name','setCode','cardNumber','categoryHint']) {
    const card={...missing[1],[key]:'wrong'};
    api.repairMetadata(card);
    assert.equal(card.meta,null);
  }
});

test('Coin Bonus draws two Active or one Benched, once per copy even across a switch',async()=>{
  const {api,p,active,game,make,logs}=setup();
  const a=active('Gholdengo ex'),b=make('Gholdengo ex');
  p.bench=[b];
  const use=c=>api.useAbility('you',c.id,'Coin Bonus');
  assert.equal(await use(a),true);
  assert.equal(p.hand.length,2);
  assert.equal(await use(b),true);
  assert.equal(p.hand.length,3);
  assert.match(logs(),/Coin Bonus/);
  p.active=b;p.bench=[a];
  assert.equal(await use(b),false);
  const next=api.state();
  next.turnNumber=game.turnNumber+2;
  next.players.you.deck.length=1;
  assert.equal(await use(b),true);
  assert.equal(next.players.you.hand.length,4);
  assert.equal(await use(a),false);
});

test('Make It Rain offers only hand Basic Energy and applies modifiers after paying, leaving the attached Energy',async()=>{
  const {active,p,foe,energy,choices,api,logs}=setup();
  const ex=active('Gholdengo ex','Water');
  assert.equal(api.attackOptions('you').length,0);
  const attached=energy();
  ex.energy=[attached];
  const fire=energy('Fire'),water=energy('Water'),spare=energy(),special=energy('Luminous');
  p.hand=[fire,special,water,spare];
  foe.active.meta.weaknesses=[{type:'Metal',value:'×2'}];
  assert.deepEqual(Array.from(api.preview('you',0).outcomes,o=>o.damage),[0,100,200,300]);
  choices(q=>{
    assert.equal(q.minCount,0);
    assert.equal(q.maxCount,3);
    assert.deepEqual(Array.from(q.candidates),[fire,water,spare]);
    return [fire,water];
  });
  assert.equal(await api.attack('you',0),true);
  assert.equal(foe.active.damage,200);
  assert.deepEqual(Array.from(p.hand),[special,spare]);
  assert.deepEqual(Array.from(p.discard),[fire,water]);
  assert.deepEqual(ex.energy,[attached]);
  assert.match(logs(),/discarded 2 Basic Energy/);
});

for (const mode of ['none','empty hand','cancel','duplicate','special','stale']) test('Make It Rain control — '+mode,async()=>{
  const {api,p,foe,active,energy,game,choices}=setup();
  active('Gholdengo ex','Metal');
  const basic=energy(),special=energy('Double Turbo');
  p.hand=mode==='empty hand'?[]:[basic,special];
  choices(()=>{
    if (mode==='stale') { p.hand.shift(); return [basic]; }
    return {none:[],cancel:null,duplicate:[basic,basic],special:[special]}[mode];
  });
  const commit=mode==='none'||mode==='empty hand';
  assert.equal(await api.attack('you',0),commit);
  assert.equal(game.turn=== 'codex',commit);
  assert.equal(p.discard.length,0);
  assert.equal(foe.active.damage,0);
});


for (const [spots,take] of [[5,3],[2,2],[3,0],[0,0]]) test('Parallel Placement — '+spots+' Bench spaces, '+take+' chosen',async()=>{
  const {api,p,make,active,choices,game,logs}=setup();
  const bug=active('Charjabug','Lightning');
  p.bench=Array.from({length:5-spots},()=>make('Meowth'));
  const bugs=Array.from({length:4},()=>make('Charjabug'));
  const other=make('Gimmighoul'),fake=make('Gimmighoul');
  fake.name='Charjabug V';
  p.deck=[...bugs,other,fake];
  let asked=false;
  choices(q=>{
    asked=true;
    assert.deepEqual(Array.from(q.candidates),bugs);
    assert.equal(q.minCount,0);
    assert.equal(q.maxCount,Math.min(3,spots));
    return bugs.slice(0,take);
  });
  const turn=game.turnNumber;
  assert.equal(await api.attack('you',0),true);
  assert.equal(asked,spots>0);
  assert.equal(p.active,bug);
  assert.equal(p.bench.length,5-spots+take);
  assert.equal(p.deck.length,6-take);
  for (const b of bugs.slice(0,take)) {
    assert.ok(p.bench.includes(b));
    assert.equal(b.enteredTurn,turn);
    assert.ok(!p.deck.includes(b));
  }
  assert.match(logs(),/Parallel Placement.*shuffled/);
});

test('Parallel Placement rejects an over-capacity choice without moving any card',async()=>{
  const {api,p,active,make,choices}=setup();
  active('Charjabug','Lightning');
  p.bench=Array.from({length:4},()=>make('Meowth'));
  p.deck=[make('Charjabug'),make('Charjabug')];
  choices(q=>q.candidates);
  assert.equal(await api.attack('you',0),false);
  const game=api.state();
  assert.equal(game.players.you.bench.length,4);
  assert.equal(game.players.you.deck.length,2);
  assert.equal(game.turn,'you');
});

for (const heads of [false,true]) test('Gimmighoul private unrestricted search on '+(heads?'heads':'tails'),async()=>{
  const {api,active,p,make,choices,logs}=setup();
  active('Gimmighoul','Metal');
  const secret=make('Mesagoza');
  p.deck=[make('Meowth'),secret,make('Persian')];
  let asked=false;
  choices(q=>{
    asked=true;
    assert.equal(q.minCount,1);
    assert.equal(q.maxCount,1);
    assert.equal(q.candidates.length,3);
    return secret;
  },()=>heads);
  assert.equal(await api.attack('you',0),true);
  assert.equal(asked,heads);
  assert.equal(p.hand.includes(secret),heads);
  assert.equal(p.deck.includes(secret),!heads);
  assert.doesNotMatch(logs(),/Mesagoza/);
  assert.match(logs(),heads?/Strolls So Much: heads/:/Strolls So Much: tails/);
});

for(const [size,remaining] of [[29,6],[30,6],[31,6],[30,2],[30,1]]) test('Celebration — '+size+' cards in hand and '+remaining+' Prizes',async()=>{
  const {api,p,game,active,energy,logs}=setup();
  active('Gholdengo','Metal');
  p.hand=Array.from({length:size},()=>energy());
  p.prizes=Array.from({length:remaining},()=>energy('Fire'));
  const deck=p.deck.length,hand=p.hand.slice(),prizes=p.prizes.slice();
  const taken=size===30?Math.min(remaining,2):0;
  assert.equal(await api.attack('you',0),true);
  assert.equal(p.prizes.length,remaining-taken);
  assert.equal(p.hand.length,taken?0:size);
  assert.equal(p.deck.length,deck+(taken?size+taken:0));
  if (taken) {
    assert.ok([...hand,...prizes.slice(-taken)].every(card=>p.deck.includes(card)));
    assert.match(logs(),/shuffled the whole hand/);
  } else assert.deepEqual(p.hand,hand);
  assert.equal(game.phase,remaining===taken?'finished':'play');
  if (game.phase==='finished') assert.equal(game.winner,'you');
});

test('Triple Smash flips exactly three times and uses only heads',async()=>{
  const {api,active,foe,choices}=setup();
  active('Gholdengo','Metal');
  const flips=[true,false,true];
  let n=0;
  choices(undefined,()=>flips[n++]);
  assert.equal(await api.attack('you',1),true);
  assert.equal(n,3);
  assert.equal(foe.active.damage,100);
});

for (const [name,cost,damage] of [['Meowth',2,30],['Alolan Meowth',0,10],['Galarian Meowth',1,10]]) {
  test(name+' — Pay Day damage, cost and draw',async()=>{
    const {api,p,foe,active,energy}=setup();
    const mon=active(name);
    assert.equal(api.attackOptions('you').length,cost===0?1:0);
    mon.energy=Array.from({length:cost},()=>energy('Water'));
    assert.equal(await api.attack('you',0),true);
    assert.equal(foe.active.damage,damage);
    assert.equal(p.hand.length,1);
  });
}

test('Big Bonus counts two separate Pokémon with Pay Day, ignores stacked stages and is once per Persian',async()=>{
  const {api,p,make,active,run}=setup();
  const cat=active('Persian'),other=make('Persian');
  cat.evolutionStack=[make('Meowth')];
  const one=make('Alolan Meowth');
  p.bench=[one,other];
  const usable=()=>run("canUsePokemonAbility(cat,cat.meta.abilities[0],'you')",{cat});
  assert.equal(usable(),false);
  one.meta.attacks.push(structuredClone(one.meta.attacks[0]));
  assert.equal(usable(),false);
  one.meta.attacks.pop();
  p.bench.push(make('Galarian Meowth'));
  assert.equal(usable(),true);
  assert.equal(await api.useAbility('you',cat.id,'Big Bonus'),true);
  assert.equal(usable(),false);
  assert.equal(await api.useAbility('you',other.id,'Big Bonus'),true);
  assert.equal(p.hand.length,4);
});

for(const [name,index,cost,unit] of [['Galarian Meowth',1,1,10],['Persian',0,3,20]]) {
  test(name+' uses the current hand size for preview and resolution',async()=>{
    const {api,p,foe,active,energy}=setup();
    active(name,...Array(cost).fill('Metal'));
    assert.equal(api.preview('you',index).outcomes[0].raw,0);
    p.hand=Array.from({length:6},()=>energy());
    assert.equal(api.preview('you',index).outcomes[0].raw,unit*6);
    assert.equal(await api.attack('you',index),true);
    assert.equal(foe.active.damage,unit*6);
    assert.equal(p.hand.length,6);
  });
}

for(const mode of ['select','decline','no matches','tails','empty']) test('Mesagoza — '+mode,async()=>{
  const {api,p,game,foe,make,energy,choices,logs,run}=setup();
  const stadium=make('Mesagoza'),mon=make('Gholdengo');
  p.hand=[stadium];
  await api.placeStadium('you',stadium.id);
  assert.equal(game.stadium.card,stadium);
  p.deck=mode==='empty'?[]:mode==='no matches'?[energy()]:[mon,energy(),make('Mesagoza')];
  const original=p.deck.slice();
  let flips=0,asked=false;
  choices(q=>{
    asked=true;
    assert.equal(q.minCount,0);
    assert.equal(q.maxCount,mode==='no matches'?0:1);
    assert.ok(q.candidates.every(c=>c.meta.category==='Pokemon'));
    return mode==='select'?[mon]:[];
  },()=>{flips++;return mode!=='tails';});
  assert.equal(await api.useStadium('you'),mode!=='empty');
  assert.equal(flips,mode==='empty'?0:1);
  assert.equal(asked,!['empty','tails'].includes(mode));
  assert.equal(p.hand.includes(mon),mode==='select');
  if (mode==='select') assert.match(logs(),/Gholdengo revealed and added to hand/);
  if (asked) assert.match(logs(),/deck was shuffled/);
  else assert.deepEqual(p.deck,original);
  assert.equal(run("canUseActiveStadium('you')"),false);
  if (mode==='empty') return;
  game.turn='codex';game.turnNumber++;
  assert.ok(foe.deck.length);
  choices(undefined,()=>false);
  assert.equal(await api.useStadium('codex'),true);
  assert.equal(run("canUseActiveStadium('codex')"),false);
});

test('Yami discards only enough Basic Energy to take the Knock Out',async()=>{
  const {api,game,p,foe,make,energy,logs}=setup();
  game.turn='codex';
  api.setLocalAi(true);
  p.active=make('Meowth');
  p.bench=[make('Meowth')];
  foe.active=make('Gholdengo ex');
  foe.active.energy=[energy()];
  foe.hand=[energy('Water'),energy('Fire'),energy('Grass')];
  assert.equal(await api.attack('codex',0),true);
  assert.equal(foe.discard.length,2);
  assert.equal(foe.hand.length,2);
  assert.match(logs(),/discarded 2 Basic Energy/);
});


test('card inspector and single-card update work offline and preserve IDs, saved wording and status',async()=>{
  const r=createEngineRunner(loadFixture()),{api,document,context}=r;
  const edited=structuredClone(saved[0]);
  edited.meta.attacks[0].effect+=' Extra text.';
  api.loadSavedLibrary([edited,saved[1],missing[3]]);
  vm.runInContext("libraryMode='registered';",context);
  for (const [id,expected] of [[edited.id,'Registered'],[saved[1].id,'Implemented'],[missing[3].id,'Implemented']]) {
    context.testId=id;
    await vm.runInContext('inspectRegisteredCard(testId); implementLibraryCard()',context);
    assert.ok(document.getElementById('libraryImplementationState').innerHTML.includes(expected));
    assert.ok(document.getElementById('implementationResult').textContent.includes(expected));
    assert.equal(api.libraryAudit().filter(card=>card.id===id).length,1);
  }
  assert.ok(document.getElementById('libraryCardDetail').innerHTML.includes('おおばんこばん'));
  assert.deepEqual(structuredClone(api.libraryAudit().find(c=>c.id===edited.id).meta.attacks),edited.meta.attacks);
});

test('Yami uses Celebration at 30 before changing the hand',()=>{
  const {api,game,foe,make,energy}=setup();
  game.turn='codex';
  api.setLocalAi(true);
  foe.active=make('Gholdengo');
  foe.active.energy=[energy()];
  foe.hand=Array.from({length:30},()=>energy());
  const action=api.aiAction();
  assert.equal(action.type,'attack');
  assert.equal(action.name,'Celebration');
});

test('Mesagoza checks the Stadium is still in play after the flip',async()=>{
  const {api,game,p,make,choices}=setup();
  game.stadium={card:make('Mesagoza'),owner:'codex'};
  const size=p.deck.length;
  choices(()=>{throw new Error('A stale search must not open');},()=>true,()=>{game.stadium=null;});
  assert.equal(await api.useStadium('you'),false);
  assert.equal(api.state().players.you.deck.length,size);
  assert.equal(api.state().players.you.hand.length,0);
  assert.notEqual(api.state().stadiumUsage?.you,game.turnNumber);
});
