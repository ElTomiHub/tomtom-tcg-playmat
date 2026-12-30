const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const { createEngineRunner, loadFixture } = require('./integration-harness.cjs');

const prints = [
  ["Larry's Komala",'MC',619,'ASC 175',90,2],
  ["Larry's Dunsparce",'MC',576,'ASC 163',70,0],
  ["Larry's Dudunsparce ex",'MC',577,'ASC 164',270,3],
  ["Larry's Starly",'MC',590,'ASC 168',60,1],
  ["Larry's Staravia",'MC',591,'ASC 169',90,1],
  ["Larry's Staraptor",'MC',756,'ASC 249',150,1],
  ["Larry's Rufflet",'MC',608,'ASC 173',70,1],
  ["Larry's Braviary",'MC',609,'ASC 174',130,1],
  ["Larry's Efficiency",'SV8a',188,'PRE 115'],
  ["Larry's Skill",'SV8a',188,'PRE 115'],
  ["Iris's Fighting Spirit",'SV9',121,'JTG 149'],
  ['Hassel','SV6',124,'TWM 151'],
  ['Hisuian Zoroark V','S12a',128,'LOR 146',210,2]
];
function read(r,code,data={}) {
  Object.assign(r.context,data);
  return vm.runInContext(code,r.context);
}

test('offline recovery recognizes each Japanese print, correct art and exact effects',async()=>{
  const r=createEngineRunner(loadFixture());
  for (const [name,set,number,english,hp,retreat] of prints) {
    const saved={id:'missing',name,setCode:set.toUpperCase(),cardNumber:String(number),
      categoryHint:hp?'Pokemon':'Trainer',meta:null,lookupError:'Failed to fetch'};
    r.api.loadSavedLibrary([saved]);
    await r.api.checkLibrary();
    const card=r.api.libraryAudit().find(c=>c.id===saved.id);
    assert.equal(card.status,'implemented',name);
    assert.equal(card.name,name);
    assert.equal(card.lookupError,undefined);
    assert.equal(card.language,'ja');
    assert.equal(card.meta.translationSource,english);
    assert.equal(card.meta.category,saved.categoryHint);
    assert.equal(card.meta.image,'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpc/'+set+'/'+set+'_'+number+'_R_JP.png');
    if (hp) {
      assert.equal(Number(card.meta.hp),hp);
      assert.equal(card.meta.retreat,retreat);
      assert.equal(card.meta.types[0],'Colorless');
    } else assert.equal(card.meta.trainerType,'Supporter');
    const changes=[c=>c.language='en',c=>c.cardNumber='999',c=>c.setCode='XYZ',c=>c.name+='!',
      c=>c.meta.rules.push('Other'),c=>c.meta.translationSource='other',c=>c.meta.sourceUrl+='?'];
    if (hp) changes.push(c=>c.meta.attacks[0].effect+='!',c=>c.meta.attacks[0].cost.push('Water'),c=>c.meta.attacks.at(-1).damage=999);
    else changes.push(c=>c.meta.effect+='!',c=>c.meta.trainerType='Item');
    if (card.meta.abilities.length) changes.push(c=>c.meta.abilities[0].effect+='!');
    for(const change of changes) {
      const bad=structuredClone(card);
      change(bad);
      assert.notEqual(read(r,'cardImplementationState(bad).key',{bad}),'implemented',name+' '+change);
    }
  }
  assert.equal(read(r,`parseDeck("3 Larry's Skill SV8a 188\\n2 Larry's Efficiency SV8A 188").copyIssues.length`),1);
});

function match(number=590,units=0) {
  const f=loadFixture(),r=createEngineRunner(f,71),{api}=r;
  api.setup(f,r.random,r.choose,()=>true);
  api.setLocalAi(false);
  const g=api.state(),p=g.players.you,foe=g.players.codex;
  Object.assign(g,{turn:'you',firstPlayer:'codex',turnNumber:4});
  const run=(code,vars)=>read(r,code,vars);
  let id=0;
  function card(n) {
    const name=typeof n==='string'?n:prints.find(row=>row[2]===n)[0];
    const row=run('VERIFIED_NEW_PRINT_DETAILS.find(x=>x.name===wanted && x.language==="ja")',{wanted:name});
    assert.ok(row,name);
    return {...structuredClone(row),id:'p'+id++,energy:[],tools:[],conditions:[],evolutionStack:[],enteredTurn:1,evolvedTurn:-1,damage:0};
  }
  const energy=()=>({id:'e'+id++,name:'Water Energy',meta:{category:'Energy',energyType:'Water'}});
  for (const owner of [p,foe]) Object.assign(owner,{active:card(128),bench:[card(590),card(591)],
    deck:Array.from({length:12},energy),hand:[],discard:[],turnsTaken:1,attackedThisTurn:false});
  p.active=card(number);
  p.active.energy=Array.from({length:units},energy);
  const choose=(cb=r.choose,coin=()=>true)=>api.setChoices(r.random,cb,coin);
  const logged=pattern=>api.state().log.some(entry=>pattern.test(entry.message));
  const canPlay=c=>run("canPlayTrainerEffect(subject,'you')",{subject:c});
  return {r,api,p,foe,g,card,energy,run,choose,logged,canPlay};
}

test('Komala attaches Special Energy from the Bench once per copy, preserving manual attachment',async()=>{
  const {p,api,card,energy,run,logged}=match(577);
  const a=card(619),b=card(619),special=card('Ignition Energy');
  p.bench=[a,b];
  p.hand=[special,energy()];
  p.energyAttachedThisTurn=true;
  const use=c=>api.useAbility('you',c.id,'Lethargic Charge',false);
  await use(a);
  assert.equal(p.active.energy[0],special);
  assert.equal(p.hand.length,1);
  assert.ok(logged(/Lethargic Charge attached Ignition/));
  assert.equal(await use(a),false);
  assert.equal(api.state().players.you.hand.length,1);
  await use(b);
  assert.equal(api.state().players.you.hand.length,0);
  assert.equal(run("pokemonEnergyCount(player('you').active)"),4);
  assert.equal(api.state().players.you.energyAttachedThisTurn,true);
});
test('Komala needs the Bench, an Active Larry Pokémon and a legal attachment',async()=>{
  const {p,api,card,energy,run,choose}=match(619);
  const source=card(619);
  p.bench=[source];
  p.hand=[energy()];
  const can=c=>run("canUsePokemonAbility(mon,mon.meta.abilities[0],'you')",{mon:c});
  assert.equal(can(p.active),false);
  assert.equal(can(source),true);
  p.active=card(128);
  assert.equal(can(source),false);
  p.active=card(590);
  p.hand=[card("Team Rocket's Energy")];
  assert.equal(can(source),false);
  p.hand=[energy()];
  choose(()=>null);
  await api.useAbility('you',source.id,'Lethargic Charge',false);
  const owner=api.state().players.you;
  assert.equal(owner.hand.length,1);
  assert.equal(owner.active.energy.length,0);
  assert.equal(owner.bench[0].abilityUses?.['Lethargic Charge'],undefined);
});
test('Dozing Draw puts Komala to sleep before drawing two and checking for recovery',async()=>{
  const {p,api,choose,logged}=match(619,1);
  choose(undefined,()=>false);
  await api.attack('you',0);
  assert.equal(p.hand.length,2);
  assert.ok(p.active.conditions.some(c=>c.type==='asleep'));
  assert.ok(logged(/fell asleep/));
});
test('Rising Lunge uses one coin and Larry’s Dunsparce retreats for free',async()=>{
  for (const heads of [true,false]) {
    const {p,foe,api,choose}=match(576,1);
    assert.equal(api.retreatCost(p.active),0);
    choose(undefined,()=>heads);
    await api.attack('you',0);
    assert.equal(foe.active.damage,heads?30:10);
  }
});
test('Work Rush counts four units from Ignition and a Basic, and uses the same count in preview and resolution',async()=>{
  const {p,foe,api,choose,card,run,logged}=match(577,1);
  p.active.energy.push(card('Ignition Energy'));
  assert.equal(run("prizeCountFor(player('you').active)"),2);
  const preview=api.preview('you',0);
  assert.equal(preview.coinCount,4);
  assert.deepEqual(Array.from(preview.outcomes,x=>x.damage),[0,80,160,240,320]);
  let flips=0;
  choose(undefined,()=>++flips%2===0);
  await api.attack('you',0);
  assert.equal(flips,4);
  assert.equal(foe.active.damage,160);
  assert.ok(logged(/Work Rush: tails, heads, tails, heads/));
});
test('Minor Errand-Running reveals only chosen Basic Energy and shuffles',async()=>{
  const {p,card,api,choose,logged}=match(590,1);
  p.deck.push(card('Ignition Energy'));
  choose(q=>{
    assert.equal(q.minCount,0);
    assert.equal(q.maxCount,2);
    assert.equal(q.candidates.length,12);
    return q.candidates.slice(0,2);
  });
  await api.attack('you',0);
  assert.equal(p.hand.length,2);
  assert.ok(logged(/Water Energy/));
});
test('Glide, Flap and Razor Wing use printed costs and fixed damage',async()=>{
  for(const [number,index,cost,damage] of [[590,1,1,10],[591,0,1,20],[591,1,2,50]]) {
    const {p,api,foe,energy}=match(number,cost-1);
    assert.equal(api.canPay(p.active,p.active.meta.attacks[index]),false);
    p.active.energy.push(energy());
    await api.attack('you',index);
    assert.equal(foe.active.damage,damage);
  }
});
test('Facade adds its bonus only once. Peck the Wound checks the defending Active before the hit',async()=>{
  for (const [n,conditions,start,damage] of [[756,[],0,60],[756,['poisoned','burned'],0,160],[756,['burned'],0,160],[608,[],0,20],[608,[],10,100]]) {
    const {p,foe,api}=match(n,2);
    p.active.conditions=conditions.map(type=>({type}));
    foe.active.damage=start;
    assert.equal(api.preview('you',0).outcomes[0].damage,damage);
    await api.attack('you',0);
    assert.equal(foe.active.damage,start+damage);
  }
});

test('Feathery Strike discards two units and hits the chosen Bench without applying Weakness or Resistance',async()=>{
  const {api,foe,p,choose}=match(756,3);
  const [first,second]=foe.bench;
  second.meta.weaknesses=[{type:'Colorless',value:'×2'}];
  const paid=p.active.energy.slice(1);
  choose(q=>q.kind==='cards'?paid:second);
  await api.attack('you',1);
  assert.equal(foe.active.damage,150);
  assert.equal(first.damage,0);
  assert.equal(second.damage,50);
  assert.equal(p.active.energy.length,1);
  assert.ok(paid.every(c=>p.discard.includes(c)));
});
test('Feathery Strike accepts one multi-unit card even with no Bench, rejects an invalid payment and rolls back cancellation',async()=>{
  for (const mode of ['no bench','too few units','cancel','duplicate']) {
    const {api,foe,p,choose,card}=match(756,1);
    const [basic]=p.active.energy, triple=card('Ignition Energy');
    p.active.energy.push(triple);
    if (mode==='no bench') foe.bench=[];
    choose(q=>q.kind==='cards'?[triple]:null);
    const ids=mode==='too few units'?[basic.id]:mode==='duplicate'?[triple.id,triple.id]:[];
    await api.attack('you',1,ids);
    const state=api.state(),success=mode==='no bench';
    assert.equal(state.players.codex.active.damage,success?150:0,mode);
    assert.equal(state.players.you.active.energy.length,success?1:2);
    assert.equal(state.players.you.discard.length,success?1:0);
    assert.equal(state.turn,success?'codex':'you');
  }
});
test('Clutch locks retreat and Brave Bird takes 30 recoil',async()=>{
  for(const index of [0,1]) {
    const {p,foe,api,run,energy}=match(609,3);
    foe.active.energy=[energy(),energy()];
    await api.attack('you',index);
    assert.equal(foe.active.damage,index?120:50);
    assert.equal(p.active.damage,index?30:0);
    assert.equal(run("canRetreatPokemon(player('codex').active,'codex')"),!!index);
  }
});
test('Void Return is free, has an optional switch and keeps the V two-Prize rule',async()=>{
  for(const accept of [true,false]) {
    const {api,p,foe,run,choose}=match(128);
    const old=p.active,target=p.bench[1];
    assert.equal(run("prizeCountFor(player('you').active)"),2);
    choose(q=>q.kind==='confirm'?accept:target);
    await api.attack('you',0);
    assert.equal(foe.active.damage,30);
    assert.equal(p.active,accept?target:old);
  }
});
test('Shadow Cyclone moves exactly the selected Energy to the selected Bench and still attacks a lone Active',async()=>{
  for(const benched of [true,false]) {
    const {api,p,foe,choose}=match(128,3);
    const moved=p.active.energy[1],target=p.bench[1];
    if(!benched) p.bench=[];
    choose(q=>q.kind==='cards'?[moved]:target);
    await api.attack('you',1);
    assert.equal(foe.active.damage,130);
    assert.equal(target.energy.includes(moved),benched);
    assert.equal(p.active.energy.length,benched?2:3);
  }
});
test('Larry discards first, takes only one per group and excludes Special Energy and Items',async()=>{
  const {p,api,card,energy,choose,logged}=match();
  const supporter=card(188),remaining=[card(576),energy()];
  p.hand=[supporter,...remaining];
  const selected=[card(619),card(124),energy()];
  p.deck=[...selected,card('Ignition Energy'),{id:'item',name:'Item',meta:{category:'Trainer',trainerType:'Item'}}];
  let i=0;
  choose(q=>{
    assert.ok(remaining.every(c=>p.discard.includes(c)));
    assert.equal(q.minCount,0);
    assert.equal(q.maxCount,1);
    assert.equal(q.candidates.length,1);
    assert.equal(q.candidates[0],selected[i++]);
    return q.candidates;
  });
  await api.playCard('you',supporter.id);
  assert.equal(i,3);
  assert.ok(selected.every(c=>p.hand.includes(c)));
  assert.ok(p.discard.includes(supporter));
  assert.ok(logged(/found .*Komala.*Hassel.*Water Energy.*shuffled/));
  assert.ok(p.supporterPlayedThisTurn);
});
test('Larry’s Skill is legal as the only card in hand and the private search can fail',async()=>{
  const {api,p,card,canPlay,choose}=match();
  const supporter=card("Larry's Skill");
  p.hand=[supporter];
  assert.ok(canPlay(supporter));
  choose(()=>[]);
  await api.playCard('you',supporter.id);
  assert.equal(p.hand.length,0);
  assert.equal(p.deck.length,12);
  assert.ok(p.discard.includes(supporter));
});
test('Iris requires another card and a nonempty deck, and checks the post-payment hand size',async()=>{
  const {p,api,card,canPlay,choose,energy}=match();
  const iris=card(121);
  p.hand=[iris];
  assert.equal(canPlay(iris),false);
  p.hand.push(...Array.from({length:7},energy));
  assert.equal(canPlay(iris),false);
  p.hand.pop();
  assert.equal(canPlay(iris),true);
  const deck=p.deck;
  p.deck=[];
  assert.equal(canPlay(iris),false);
  p.deck=deck;
  const cost=p.hand[3];
  choose(q=>{
    assert.equal(q.minCount,1);
    assert.equal(q.maxCount,1);
    assert.ok(!q.candidates.includes(iris));
    return [cost];
  });
  await api.playCard('you',iris.id);
  assert.equal(p.hand.length,6);
  assert.equal(p.deck.length,11);
  assert.ok(p.discard.includes(cost) && p.discard.includes(iris));
});
test('Hassel requires an opposing-turn KO, shows only the top eight, and keeps chosen cards private',async()=>{
  const {api,g,p,card,canPlay,choose,logged}=match();
  const hassel=card(124);
  p.hand=[hassel];
  assert.equal(canPlay(hassel),false);
  g.lastKnockoutTurns={you:g.turnNumber-2};
  assert.equal(canPlay(hassel),false);
  g.lastKnockoutTurns.you++;
  assert.ok(canPlay(hassel));
  p.deck.push(card(619),card(577),card(576));
  const top=p.deck.slice(-8).reverse();
  choose(q=>{
    assert.equal(q.minCount,0);
    assert.equal(q.maxCount,3);
    assert.deepEqual(Array.from(q.visibleCards,c=>c.id),top.map(c=>c.id));
    return q.candidates.slice(0,3);
  });
  await api.playCard('you',hassel.id);
  assert.equal(p.hand.length,3);
  assert.ok(top.slice(0,3).every(c=>p.hand.includes(c)));
  assert.equal(p.deck.length,12);
  assert.ok(logged(/Hassel.*8 cards.*3.*shuffled/));
  assert.equal(logged(/Komala|Dunsparce|Dudunsparce/),false);
});
test('cancelling or forging a Supporter choice does not pay the cost or consume the turn allowance',async()=>{
  for (const n of [188,121,124]) {
    const {api,g,p,card,choose,energy}=match();
    const supporter=card(n);
    g.lastKnockoutTurns={you:g.turnNumber-1};
    p.hand=[supporter,energy()];
    const before=JSON.stringify(p);
    choose(()=>n===121?null:[supporter]);
    await api.playCard('you',supporter.id);
    assert.equal(JSON.stringify(api.state().players.you),before,String(n));
  }
});

test('Feathery Strike resolves both Knock Outs before promotion and awards two Prizes for the V and one for Starly',async()=>{
  const {api,p,foe,g}=match(756,3);
  const replacement=foe.bench[1],before=p.prizes.length;
  foe.active.damage=100;
  foe.bench[0].damage=10;
  await api.attack('you',1);
  assert.equal(p.prizes.length,before-3);
  assert.equal(foe.active,replacement);
  assert.equal(g.turn,'codex');
  assert.equal(g.lastKnockoutTurns.codex,g.turnNumber-1);
});

test('Yami resolves Lethargic Charge and all three Supporters without human choices',async()=>{
  for(const number of [619,188,121,124]) {
    const {api,g,foe,card,energy}=match();
    g.turn='codex';
    g.lastKnockoutTurns={codex:g.turnNumber-1};
    api.setLocalAi(true);
    api.setChoices(()=>0.4,undefined,()=>true);
    foe.hand=number===619?[energy()]:[card(number),energy()];
    foe.active=card(577);
    foe.bench=[card(number===619?619:590)];
    foe.deck.push(card(128),card(121));
    foe.energyAttachedThisTurn=true;
    await api.aiStep();
    assert.equal(foe.hand.length,({619:0,188:3,121:6,124:4})[number]);
    if(number===619) assert.equal(foe.active.energy.length,1);
    else assert.ok(foe.supporterPlayedThisTurn);
  }
});
test('Rare Candy takes Starly to Staraptor, with or without Staravia in the deck and library',async()=>{
  for (const owned of [true,false]) {
    const {p,api,g,card,run,canPlay}=match(609);
    const starly=card(590),staraptor=card(756);
    assert.equal(staraptor.meta.stage,'Stage 2');
    const source=run('VERIFIED_NEW_PRINT_DETAILS.concat(registeredCards).find(x=>x.name==="Rare Candy" && x.setCode==="M1S")');
    const candy={...structuredClone(source),id:'candy',energy:[],tools:[]};
    run('registeredCards=registeredCards.filter(x=>x.name!=="Larry\'s Staravia")');
    if (owned) run('registeredCards.push(extra)',{extra:card(591)});
    p.bench=[starly]; p.hand=[candy,staraptor]; p.turnsTaken=5; g.turnNumber=12;
    starly.enteredTurn=12;
    assert.equal(canPlay(candy),false,'not on a Starly played this turn');
    starly.enteredTurn=8;
    assert.equal(canPlay(candy),true);
    assert.equal(run("itemEvolutionTargets('you',subject,itemEffectRuleFor(subject).effect).length",{subject:candy}),1);
    assert.equal(await run("resolveEvolutionOperation({card:subject,side:'you',definition:itemEffectRuleFor(subject).effect})",{subject:candy}),true);
    const owner=api.state().players.you;
    assert.equal(owner.bench[0].name,"Larry's Staraptor");
    assert.equal(owner.bench[0].evolutionStack.at(-1).name,"Larry's Starly");
    assert.equal(owner.hand.length,0);
  }
});
test('a Staraptor saved with the earlier wrong Stage is repaired when the library loads',()=>{
  const r=createEngineRunner(loadFixture());
  const detail=structuredClone(read(r,'VERIFIED_NEW_PRINT_DETAILS.find(x=>x.name==="Larry\'s Staraptor")'));
  detail.meta.stage='Stage 1';
  r.api.loadSavedLibrary([{...detail,id:'print:MC:756',categoryHint:'Pokemon'}]);
  const card=r.api.libraryAudit().find(c=>c.id==='print:MC:756');
  assert.equal(card.meta.stage,'Stage 2');
  assert.equal(card.status,'implemented');
});
