const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {createEngineRunner,loadFixture}=require('./integration-harness.cjs');

const prints=[
  ['Gastly','SV5K',80,'Basic',60,1,'TEF 177'],
  ['Haunter','SV5K',46,'Stage 1',90,1,'TEF 103'],
  ['Gengar ex','M6a',131,'Stage 2',280,2,'30C 154'],
  ['Gengar','M3',49,'Stage 2',130,1,'POR 50'],
  ['Mega Darkrai ex','M5',114,'Basic',280,2,'PBL 116'],
  ['Gwynn','M5',111,'Supporter',0,null,'PBL 109'],
  ["Janine's Secret Technique",'SV6a',84,'Supporter',0,null,'SFA 88'],
  ['Dark Bell','M5',105,'Item',0,null,'PBL 106'],
  ['Dizzying Valley','M2',80,'Stadium',0,null,'PFL 88']
];

test('Nightmare Night restores the nine exact JP prints, art, English counterparts and rules from failed lookups',async()=>{
  const r=createEngineRunner(loadFixture());
  r.api.loadSavedLibrary(prints.map(([name,set,n,stage,hp])=>({
    id:'print:'+set.toUpperCase()+':'+n,name,setCode:set.toUpperCase(),cardNumber:String(n),
    categoryHint:hp?'Pokemon':'Trainer',meta:null,lookupError:'NetworkError'
  })));
  const cards=r.api.libraryAudit();
  for (const [name,set,n,stage,hp,retreat,source] of prints) {
    const card=cards.find(c=>c.name===name),m=card.meta;
    assert.equal(card.status,'implemented',name);
    assert.equal(card.lookupError,undefined);
    assert.equal(card.language,'ja');
    assert.equal(m.translationSource,source);
    assert.equal(m.sourceUrl,'https://limitlesstcg.com/cards/jp/'+set+'/'+n);
    assert.equal(m.image,'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpc/'+set+'/'+set+'_'+n+'_R_JP.png');
    assert.equal(m.stage || m.trainerType,stage);
    if (hp) {
      assert.equal(Number(m.hp),hp);
      assert.equal(m.types.join(),'Darkness');
      assert.equal(m.weaknesses[0].type,name==='Mega Darkrai ex'?'Grass':'Fighting');
      assert.equal(m.weaknesses[0].value,'×2');
      assert.equal(m.resistances.length,0);
      assert.equal(m.retreat,retreat);
    }
    const candidate=structuredClone(card);
    r.context.candidate=candidate;
    if (m.abilities.length) candidate.meta.abilities[0].effect+='!';
    else if (hp) candidate.meta.attacks[0].cost=['Fire'];
    else candidate.meta.effect+='!';
    assert.notEqual(vm.runInContext('cardImplementationState(candidate).key',r.context),'implemented',name);
  }
  const alias=await r.api.fetchDetails({name:"Janine's Secret Art",setCode:'sv6a',cardNumber:'084'});
  assert.equal(alias.image,cards.find(c=>c.name===prints[6][0]).meta.image);
});

function setup(heads=true) {
  const f=loadFixture(),r=createEngineRunner(f,22),api=r.api;
  api.setup(f,r.random,r.choose,()=>heads);
  api.setLocalAi(false);
  const g=api.state(),p=g.players.you,foe=g.players.codex;
  Object.assign(g,{turn:'you',phase:'play',firstPlayer:'codex',turnNumber:7,stadium:null});
  for (const owner of [p,foe]) Object.assign(owner,{turnsTaken:3,attackedThisTurn:false,supporterPlayedThisTurn:false,bench:[],hand:[],discard:[]});
  let id=0;
  const run=code=>vm.runInContext(code,r.context);
  const energy=()=>({id:'e'+id++,name:'Darkness Energy',meta:{category:'Energy',energyType:'Darkness'}});
  function make(name,count=0) {
    const print=prints.find(row=>row[0]===name);
    r.context.key=print?print[1].toUpperCase()+':'+print[2]:'SVHM:10';
    const c=structuredClone(run('EXACT_PRINTS.get(key)'));
    assert.equal(c.name,name);
    return {...c,id:'p'+id++,tools:[],conditions:[],damage:0,evolutionStack:[],enteredTurn:1,
      energy:Array.from({length:count},energy)};
  }
  p.active=make('Mega Darkrai ex',3);
  foe.active=make('Iron Valiant');
  return {r,api,g,p,foe,make,run,energy};
}

for (const heads of [true,false]) test('Mysterious Beam, '+(heads?'heads chooses one opposing Energy':'tails leaves Energy alone'),async()=>{
  const {api,p,foe,make,r}=setup(heads);
  p.active=make('Gastly',1);
  assert.equal(api.attackOptions('you').length,1);
  foe.active=make('Iron Valiant',2);
  const chosen=foe.active.energy[1];
  api.setChoices(r.random,q=>q.kind==='cards'?[chosen]:r.choose(q),()=>heads);
  assert.equal(await api.attack('you',0),true);
  assert.equal(foe.active.energy.length,heads?1:2);
  assert.equal(foe.discard.includes(chosen),heads);
  assert.equal(foe.active.damage,0);
});

test('Suffocating Gas is damage only, Super Poison Breath also Poisons before Checkup',async()=>{
  for (const name of ['Gastly','Haunter']) {
    const {api,p,foe,make}=setup();
    p.active=make(name,2);
    assert.equal(await api.attack('you',name==='Gastly'?1:0),true);
    assert.equal(foe.active.damage,name==='Gastly'?30:40);
    assert.equal(foe.active.conditions.some(c=>c.type==='poisoned'),name==='Haunter');
  }
});

test('Mind Jack counts only opposing Bench slots. Dusk Raid checks only own Bench damage',async()=>{
  const {api,p,foe,make}=setup();
  p.bench=[make('Gastly')];
  foe.bench=[make('Gastly'),make('Haunter')];
  foe.bench[0].damage=10;
  p.active.damage=10;
  assert.equal(api.preview('you',0).outcomes[0].damage,110);
  p.bench[0].damage=10;
  assert.equal(api.preview('you',0).outcomes[0].damage,220);
  p.active=make('Gengar',1);
  assert.equal(await api.attack('you',0),true);
  assert.equal(foe.active.damage,70);
});

for (const bench of [false,true]) test('Chaotic Pain places all 13 counters on one '+(bench?'Benched':'Active')+' Pokémon, bypassing attack-damage triggers',async()=>{
  const {api,p,foe,make,r,g}=setup();
  p.active=make('Gengar ex',2);
  const target=make('Gengar');
  if (bench) foe.bench=[target]; else {foe.active=target;foe.bench=[make('Gastly')];}
  let picks=0;
  api.setChoices(r.random,q=>{if(q.candidates?.includes(target)){picks++;return target;}return r.choose(q);},()=>true);
  assert.equal(await api.attack('you',0),true);
  assert.equal(picks,1);
  assert.equal(target.damage,130);
  assert.ok(foe.discard.includes(target));
  assert.equal(p.prizes.length,5);
  assert.ok(!g.log.some(e=>e.message.includes('Infinite Shadow')));
});

for (const bench of [false,true]) test('Infinite Shadow returns the line, discards attachments and awards a Prize on '+(bench?'Bench':'Active')+' attack damage',async()=>{
  const {api,p,foe,make}=setup();
  const target=make('Gengar',2),stages=[make('Gastly'),make('Haunter')];
  target.evolutionStack=stages;
  target.tools=[{id:'tool',name:'Tool',meta:{category:'Trainer'}}];
  if (bench) foe.bench=[target]; else {foe.active=target;foe.bench=[make('Gastly')];}
  await api.damagePokemon('you','codex',target,bench?'bench':'active',130);
  assert.equal(p.prizes.length,5);
  assert.equal(foe.hand.map(c=>c.name).sort().join(),'Gastly,Gengar,Haunter');
  assert.ok(foe.hand.every(c=>!c.damage && !c.energy.length && !c.tools.length && !c.evolutionStack.length));
  assert.equal(foe.discard.length,3);
  assert.ok(foe.discard.includes(target.tools[0]));
});

for (const heads of [true,false]) test('Fainting Spell '+(heads?'Knocks Out the attacker and awards both sides Prizes':'on tails awards only two Prizes'),async()=>{
  const {api,p,foe,make,g}=setup(heads);
  const attacker=p.active;
  p.bench=[make('Gastly')];foe.bench=[make('Haunter')];
  foe.active=make('Gengar ex');foe.active.damage=170;
  assert.equal(await api.attack('you',0),true);
  assert.equal(p.prizes.length,4);
  assert.equal(foe.prizes.length,heads?3:6);
  assert.equal(p.discard.includes(attacker),heads);
  assert.equal(attacker.damage,0);
  assert.equal(g.log.filter(e=>e.message.startsWith('Fainting Spell flipped')).length,1);
  if (heads) assert.equal(g.pendingPromotion,'you');
});

test('Abyss Eye needs three Energy, does no damage and respects protection from attack effects',async()=>{
  for (const protectedTarget of [true,false]) {
    const {api,g,p,foe,make}=setup();
    p.active.energy.pop();
    assert.equal(api.attackOptions('you').length,1);
    p.active=make('Mega Darkrai ex',3);
    const target=foe.active;
    if (protectedTarget) {
      target.conditions=[{type:'confused'}];
      target.exAttackProtectionUntilTurn=g.turnNumber;
    }
    assert.equal(await api.attack('you',1),true);
    assert.equal(foe.active,target);
    assert.equal(target.damage,0);
    assert.equal(p.prizes.length,6);
  }
});

test('Dark Bell can set up Abyss Eye. The effect KO never activates either Gengar Ability',async()=>{
  for (const name of ['Iron Valiant','Gengar ex','Gengar']) {
    const {api,p,g,foe,make}=setup();
    const target=foe.active=make(name),bell=make('Dark Bell');
    foe.bench=[make('Haunter')];
    if (name==='Iron Valiant') {
      p.hand=[bell];
      await api.playCard('you',bell.id);
      assert.equal(p.active.conditions.length,0);
      assert.equal(target.conditions[0].type,'confused');
      assert.ok(p.discard.includes(bell));
    } else target.conditions=[{type:'poisoned'}];
    assert.equal(await api.attack('you',1),true);
    assert.equal(target.damage,0);
    assert.ok(foe.discard.includes(target));
    assert.equal(p.prizes.length,name==='Gengar ex'?4:5);
    assert.ok(!g.log.some(e=>/Fainting Spell|Infinite Shadow/.test(e.message)));
  }
});

test('Dark Bell needs at least one eligible Active and applies Confusion to both eligible players',async()=>{
  const {api,p,foe,make}=setup();
  const bell=make('Dark Bell');
  p.hand=[bell];
  foe.active=make('Haunter');
  await api.playCard('you',bell.id);
  assert.ok(p.hand.includes(bell));
  p.active=make('Iron Valiant');
  foe.active=make('Iron Valiant');
  p.active.conditions=[{type:'asleep'},{type:'poisoned'}];
  foe.active.conditions=[{type:'paralyzed'}];
  await api.playCard('you',bell.id);
  assert.equal(p.active.conditions.map(c=>c.type).join(),'poisoned,confused');
  assert.equal(foe.active.conditions.map(c=>c.type).join(),'confused');
  const second=make('Dark Bell');
  p.hand=[second];
  await api.playCard('you',second.id);
  assert.ok(p.hand.includes(second));
});

test('Dizzying Valley preserves only Confusion during evolution and devolution, never on switching out',async()=>{
  for (const valley of [true,false]) {
    const {g,p,make,run}=setup();
    p.active=make('Gastly');
    p.active.conditions=[{type:'confused'},{type:'poisoned'}];
    p.hand=[make('Haunter')];
    if (valley) g.stadium={card:make('Dizzying Valley'),side:'codex'};
    await run("insertEvolution('you',player('you').active,player('you').hand[0])");
    assert.equal(p.active.name,'Haunter');
    assert.equal(p.active.conditions.map(c=>c.type).join(),valley?'confused':'');
    p.active.conditions=[{type:'confused'},{type:'burned'}];
    await run("resolveDevolution('codex',player('codex').active,{name:'Devolution'},player('you').active)");
    assert.equal(p.active.name,'Gastly');
    assert.equal(p.active.conditions.map(c=>c.type).join(),valley?'confused':'');
    run("clearPokemonConditions(player('you').active)");
    assert.equal(p.active.conditions.length,0);
  }
});

test('Gwynn rejects Rule Boxes and draws three per discard, even with fewer or no cards left',async()=>{
  for (const [n,size] of [[1,10],[2,10],[2,2],[2,0]]) {
    const {api,p,r,make,energy}=setup();
    const support=make('Gwynn'),ex=make('Gengar ex'),mega=make('Mega Darkrai ex');
    p.hand=[support,ex,mega,energy()];
    p.deck=Array.from({length:size},energy);
    await api.playCard('you',support.id);
    assert.ok(p.hand.includes(support));
    const eligible=[make('Gastly'),make('Haunter')];
    p.hand.push(...eligible);
    api.setChoices(r.random,q=>{
      assert.equal(q.candidates.map(c=>c.id).join(),eligible.map(c=>c.id).join());
      return q.candidates.slice(0,n);
    });
    await api.playCard('you',support.id);
    assert.equal(p.discard.length,n+1);
    assert.ok(p.hand.includes(mega) && p.hand.includes(ex));
    assert.equal(p.hand.length,5-n+Math.min(n*3,size));
    assert.equal(p.supporterPlayedThisTurn,true);
  }
});

test('Gwynn cancellation or duplicate selections consume neither cards nor the Supporter allowance',async()=>{
  const {r,api,p,make}=setup();
  const support=make('Gwynn'),a=make('Haunter');
  p.hand=[support,a,make('Gastly')];
  for (const selection of [null,[a,a]]) {
    api.setChoices(r.random,()=>selection);
    await api.playCard('you',support.id);
    const owner=api.state().players.you;
    assert.equal(owner.hand.length,3);
    assert.equal(owner.discard.length,0);
    assert.equal(owner.supporterPlayedThisTurn,false);
  }
});

test('SV6a Janine attaches one Basic Darkness per chosen Pokémon, poisoning only a recipient Active',async()=>{
  for (const both of [true,false]) {
    const {api,r,p,make,energy}=setup();
    const support=make(prints[6][0]);
    p.hand=[support];p.bench=[make('Gastly')];p.deck=[energy(),energy()];
    if (!both) p.active=make('Iron Valiant');
    api.setChoices(r.random,r.choose);
    await api.playCard('you',support.id);
    assert.equal(p.active.energy.length,both?4:0);
    assert.equal(p.bench[0].energy.length,1);
    assert.equal(p.active.conditions.some(c=>c.type==='poisoned'),both);
    assert.equal(p.bench[0].conditions.length,0);
  }
});

test('Gemini Laser can trigger Fainting Spell from the Bench without knocking out the defending Active',async()=>{
  const {api,p,foe,make,g}=setup();
  p.active=make('Iron Valiant',1);
  p.active.energy[0].name='Psychic Energy';
  p.active.energy[0].meta.energyType='Psychic';
  p.bench=[make('Gastly')];
  const gengar=make('Gengar ex');
  gengar.damage=260;
  foe.bench=[gengar];
  assert.equal(await api.attack('you',0),true);
  assert.equal(foe.active.damage,20);
  assert.equal(p.prizes.length,4);
  assert.equal(foe.prizes.length,5);
  assert.equal(g.pendingPromotion,'you');
});

test('Poison during Checkup cannot activate either attack damage Ability',async()=>{
  for (const name of ['Gengar','Gengar ex']) {
    const {p,foe,make,g,run}=setup();
    const target=foe.active=make(name);
    foe.bench=[make('Gastly')];
    target.damage=Number(target.meta.hp)-10;
    target.conditions=[{type:'poisoned'}];
    await run("resolveBetweenTurns('you')");
    assert.ok(foe.discard.includes(target));
    assert.ok(!g.log.some(e=>/Fainting Spell|Infinite Shadow/.test(e.message)));
    assert.equal(foe.prizes.length,6);
    assert.equal(p.prizes.length,name==='Gengar'?5:4);
  }
});

test('A suppressed Gengar Ability cannot respond to a lethal hit',async()=>{
  for (const name of ['Gengar','Gengar ex']) {
    const {api,p,foe,make,g,run}=setup();
    const suppressor=structuredClone(run("VERIFIED_NEW_PRINT_DETAILS.find(c=>c.name==='Flutter Mane' && c.setCode==='SV5K')"));
    p.active={...suppressor,id:'suppressor',energy:[],damage:0,tools:[],conditions:[],evolutionStack:[]};
    const target=foe.active=make(name);
    foe.bench=[make('Gastly')];
    await api.damagePokemon('you','codex',target,'active',300);
    assert.ok(foe.discard.includes(target));
    assert.ok(!g.log.some(e=>/Fainting Spell|Infinite Shadow/.test(e.message)));
  }
});

test('Dusk Raid deals its full 220 exactly once, with no further bonus for a second damaged Pokémon',async()=>{
  const {api,p,foe,make}=setup();
  p.bench=[make('Gastly'),make('Haunter')];
  for (const card of p.bench) card.damage=10;
  foe.active=make('Gengar ex');
  assert.equal(await api.attack('you',0),true);
  assert.equal(foe.active.damage,220);
});
