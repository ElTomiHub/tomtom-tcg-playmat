const assert=require('node:assert/strict');
const {test}=require('node:test');
const vm=require('node:vm');
const {createEngineRunner,loadFixture}=require('./integration-harness.cjs');

function evaluate(r,source,variables={}) {
  Object.assign(r.context,variables);
  return vm.runInContext(source,r.context);
}

test('missing prints recover offline with distinct artwork, exact attacks and translation sources',async()=>{
  const r=createEngineRunner(loadFixture());
  const entries=[
    [127,'M6a','30C 150',['Zip-Zap Frenzy','Thunder']],
    [126,'M6a','30C 149',['Pika-Pika Parade','Thunderbolt']],
    [66,'SV5a','TWM 166',[]]
  ];
  const saved=entries.map(([n,set])=>({id:'missing-'+n,meta:null,name:n===66?'Boomerang Energy':'Pikachu ex',
    setCode:set.toUpperCase(),cardNumber:String(n),lookupError:'Failed to fetch',categoryHint:n===66?'Energy':'Pokemon'}));
  r.api.loadSavedLibrary(saved);
  await r.api.checkLibrary();
  for(const [n,set,english,moves] of entries) {
    const c=r.api.libraryAudit().find(card=>card.id==='missing-'+n);
    assert.equal(c.status,'implemented',String(n));
    assert.equal(c.lookupError,undefined);
    assert.equal(c.language,'ja');
    assert.equal(c.meta.translationSource,english);
    assert.equal(c.meta.sourceUrl,'https://limitlesstcg.com/cards/jp/'+set+'/'+n);
    assert.equal(c.meta.image,'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpc/'+set+'/'+set+'_'+n+(n===66?'_R_JP_SM.png':'_R_JP.png'));
    assert.equal(r.api.imageUrl(c),c.meta.image);
    assert.deepEqual(Array.from(c.meta.attacks,a=>a.name),moves);
    if (n===66) {
      assert.equal(c.meta.category,'Energy');
      assert.equal(c.meta.energyType,'Special');
    } else {
      assert.equal(c.meta.stage,'Basic');
      assert.equal(c.meta.hp,'190');
      assert.equal(c.meta.retreat,1);
      assert.equal(c.meta.types[0],'Lightning');
      assert.equal(c.meta.weaknesses[0].type,'Fighting');
      assert.equal(c.meta.weaknesses[0].value,'×2');
      assert.equal(c.meta.resistances.length,0);
      assert.equal(evaluate(r,'prizeCountFor(subject)',{subject:c}),2);
      assert.equal(c.meta.attacks[1].damage,200);
    }
    const changes=[c=>c.cardNumber=n===126?'127':'126',c=>c.setCode='SV5K',c=>c.language='en',
      c=>c.name+='!',c=>c.meta.sourceUrl+='?',c=>c.meta.translationSource='other',c=>c.meta.rules.push('other')];
    if(n===66)changes.push(c=>c.meta.effect+='!',c=>c.meta.energyType='Basic');
    else changes.push(c=>c.meta.attacks[1].damage=220,c=>c.meta.attacks[0].effect+='!',
      c=>c.meta.attacks[0].cost.push('Water'),c=>c.meta.attacks[1].name=n===126?'Thunder':'Thunderbolt');
    for(const change of changes){
      const bad=structuredClone(c);change(bad);
      assert.notEqual(evaluate(r,'cardImplementationState(bad).key',{bad}),'implemented',n+' '+change);
    }
  }
});

function match(number=126) {
  const f=loadFixture(),r=createEngineRunner(f,107),{api}=r;
  api.setup(f,r.random,r.choose,()=>true);
  api.setLocalAi(false);
  const g=api.state(),p=g.players.you,foe=g.players.codex;
  Object.assign(g,{turn:'you',firstPlayer:'codex',turnNumber:4});
  const run=(source,variables)=>evaluate(r,source,variables);
  let id=0;
  function card(n,set=n===66?'SV5A':'M6A') {
    const row=run('VERIFIED_NEW_PRINT_DETAILS.find(c=>c.setCode===set && c.cardNumber===num)',{set,num:String(n)});
    assert.ok(row,set+' '+n);
    return {...structuredClone(row),id:'p'+id++,energy:[],tools:[],conditions:[],evolutionStack:[],enteredTurn:1,evolvedTurn:-1,damage:0};
  }
  const energy=(type='Lightning')=>({id:'e'+id++,name:type+' Energy',meta:{category:'Energy',energyType:type}});
  for (const owner of [p,foe]) Object.assign(owner,{active:card(577,'MC'),bench:[card(126),card(127)],
    deck:Array.from({length:12},()=>energy()),hand:[],discard:[],turnsTaken:1,attackedThisTurn:false});
  p.active=card(number);
  p.active.energy=[energy()];
  const choose=(cb,coin=()=>true)=>api.setChoices(r.random,cb,coin);
  const logged=pattern=>api.state().log.some(entry=>pattern.test(entry.message));
  return {r,api,p,foe,g,card,energy,run,choose,logged};
}

test('Pika-Pika Parade allows five Basics including ex, leaves Evolutions and shuffles',async()=>{
  const {api,p,foe,card,choose,logged}=match();
  p.bench=[];
  const basics=Array.from({length:6},()=>card(127)),evo=card(577,'MC');
  p.deck.push(...basics,evo);
  choose(q=>{
    assert.equal(q.minCount,0);assert.equal(q.maxCount,5);
    assert.equal(q.candidates.length,6);
    assert.ok(q.visibleCards.includes(evo));
    return q.candidates.slice(0,5);
  });
  assert.equal(await api.attack('you',0),true);
  assert.equal(p.bench.length,5);
  assert.ok(p.bench.every(c=>basics.includes(c) && c.enteredTurn===4));
  assert.ok(p.deck.includes(evo) && p.deck.includes(basics[5]));
  assert.equal(foe.active.damage,0);
  assert.ok(logged(/Parade.*Bench.*shuffled/));
});

test('Parade accepts zero, caps at free spaces and rejects duplicate, stale and non-Basic IDs',async()=>{
  for (const free of [0,1]) {
    const {api,p,card,run,choose,logged}=match();
    p.bench=Array.from({length:5-free},()=>card(127));
    const a=card(126),b=card(126),evo=card(577,'MC');p.deck.push(a,b,evo);
    const valid=ids=>run("attackChoicesAreValid('you',player('you').active,player('you').active.meta.attacks[0],{benchPokemonIds:ids})",{ids});
    assert.equal(valid([a.id]),!!free);
    for(const ids of [[evo.id],['missing'],[a.id,b.id],[a.id,a.id]])assert.equal(valid(ids),false);
    choose(q=>{assert.equal(q.maxCount,free);return [];});
    assert.equal(await api.attack('you',0),true);
    assert.equal(p.bench.length,5-free);
    assert.ok(p.deck.includes(a) && p.deck.includes(b));
    assert.ok(logged(/Parade.*no Pokémon.*shuffled/));
  }
});

test('Thunderbolt discards all attached cards and returns just the two Boomerangs to their holder',async()=>{
  const {api,p,foe,energy,card,logged}=match();
  const a=card(66),b=card(66),old=card(66),other=card(66),basic=p.active.energy[0];
  p.discard.push(old);p.bench[0].energy.push(other);
  p.active.energy.push(a,b);
  assert.equal(api.canPay(p.active,p.active.meta.attacks[1]),false);
  p.active.energy.push(energy(),energy('Fire'));
  assert.equal(await api.attack('you',1),true);
  assert.equal(foe.active.damage,200);
  assert.deepEqual(Array.from(p.active.energy),[a,b]);
  assert.equal(p.discard.length,4);
  assert.ok(p.discard.includes(old) && p.discard.includes(basic));
  assert.equal(p.bench[0].energy[0],other);
  assert.ok(logged(/Thunderbolt discarded all 5/));
  assert.ok(logged(/Boomerang Energy reattached to Pikachu ex/));
});

test('Boomerang returns before prizes, even on a game-ending Thunderbolt',async()=>{
  const {api,p,foe,energy,card,g,logged}=match();
  const boom=card(66);
  p.active.energy.push(energy(),boom);
  foe.active.damage=100;
  p.prizes=p.prizes.slice(0,1);
  await api.attack('you',1);
  assert.equal(g.phase,'finished');
  assert.equal(p.active.energy[0],boom);
  assert.ok(logged(/reattached/));
});

test('Boomerang provides one Colorless, cannot pay Lightning, and does not return from retreat',()=>{
  const {p,card,api,run,logged}=match(127);
  const boom=card(66),holder=p.active;
  holder.energy=[boom];
  assert.equal(api.canPay(holder,holder.meta.attacks[0]),false);
  assert.equal(run("pokemonEnergyCount(player('you').active)"),1);
  assert.equal(run("completeRetreat('you',player('you').bench[0])"),true);
  assert.equal(holder.energy.length,0);
  assert.ok(p.discard.includes(boom));
  assert.equal(logged(/reattached/),false);
  boom.meta.effect+='!';
  assert.equal(run('energyUnitsForPokemon(boom,holder).length',{boom,holder}),0);
});

test('a different attack can discard Boomerang for its Energy requirement and return it after Bench damage',async()=>{
  const {api,p,foe,card,energy,logged}=match();
  const boom=card(66),basic=energy();
  p.active=card(756,'MC');
  p.active.energy=[basic,energy(),boom];
  const bench=foe.bench[0];
  assert.equal(await api.attack('you',1,[basic.id,boom.id]),true);
  assert.ok(p.active.energy.includes(boom) && !p.discard.includes(boom));
  assert.ok(p.discard.includes(basic));
  assert.equal(bench.damage,50);
  assert.ok(logged(/Boomerang Energy reattached/));
});

test('an opposing attack discarding Boomerang cannot cause it to return',async()=>{
  const {api,p,foe,card,energy,logged}=match();
  const boom=card(66);
  p.active=card(18,'SVM');
  p.active.energy=[energy('Fire')];
  foe.active.energy=[boom];
  assert.equal(await api.attack('you',1),true);
  assert.ok(foe.discard.includes(boom));
  assert.equal(foe.active.energy.length,0);
  assert.equal(logged(/reattached/),false);
});

test('an attack discarding a chosen Energy only returns the selected Boomerang',async()=>{
  const {api,p,card,energy}=match();
  const boom=card(66);
  p.active=card(22,'SVM');
  p.active.energy=[energy('Fire'),energy('Fire'),boom];
  assert.equal(await api.attack('you',1,['missing']),false);
  assert.equal(await api.attack('you',1,[boom.id]),true);
  assert.equal(p.active.energy.length,3);
  assert.equal(p.active.energy.at(-1),boom);
  assert.equal(p.discard.length,0);
});

test('Zip-Zap Frenzy distributes any number of Basic Energy, including repeated targets and mixed types',async()=>{
  const {api,p,foe,energy,card,choose,logged}=match(127);
  const a=energy(),b=energy('Water'),c=energy('Fire'),d=energy('Metal'),special=card(66);
  p.hand=[special,a,b,c,d];
  p.energyAttachedThisTurn=true;
  const before=p.deck.map(c=>c.id);
  const destinations=[p.active,p.bench[1],p.active,p.bench[1]];
  choose(q=>{
    if(q.kind==='cards'){
      assert.equal(q.minCount,0);assert.equal(q.maxCount,4);
      assert.ok(!q.candidates.includes(special));
      return q.candidates;
    }
    assert.ok(!q.candidates.includes(foe.active));
    return destinations.shift();
  });
  assert.equal(await api.attack('you',0),true);
  assert.deepEqual(Array.from(p.hand),[special]);
  assert.deepEqual(Array.from(p.active.energy.slice(1)),[a,c]);
  assert.deepEqual(Array.from(p.bench[1].energy),[b,d]);
  assert.deepEqual(p.deck.map(c=>c.id),before);
  assert.equal(foe.active.damage,0);
  assert.ok(logged(/Zip-Zap Frenzy.*Water Energy.*Fire Energy/));
});

test('Zip-Zap Frenzy accepts an empty hand and declining all attachments',async()=>{
  for(const count of [0,2]) {
    const {api,p,energy,choose,logged}=match(127);
    p.hand=Array.from({length:count},()=>energy());
    choose(()=>[]);
    assert.equal(await api.attack('you',0),true);
    assert.equal(p.hand.length,count);
    assert.ok(logged(/without attaching Energy/));
  }
});

test('cancelled and invalid Zip-Zap choices roll back the whole attack',async()=>{
  for(const mode of ['cancel','duplicate','special','opponent','stale']) {
    const {api,p,foe,energy,card,choose}=match(127);
    const a=energy(),b=energy(),special=card(66);p.hand=[a,b,special];
    const before=JSON.stringify(p);
    let i=0;
    choose(q=>{
      if(q.kind==='cards')return mode==='duplicate'?[a,a]:mode==='special'?[special]:[a,b];
      if(!i++)return p.active;
      if(mode==='stale')p.hand.shift();
      return mode==='cancel'?null:mode==='opponent'?foe.active:p.bench[0];
    });
    assert.equal(await api.attack('you',0),false,mode);
    assert.equal(JSON.stringify(api.state().players.you),before,mode);
    assert.equal(api.state().turn,'you');
  }
});

test('Old Cemetery triggers on each hand attachment before resolving a Bench Knock Out',async()=>{
  const {api,g,p,foe,energy,card,choose}=match(127);
  g.stadium={card:card(68,'S6K'),owner:'codex'};
  const target=p.bench[0],prizes=foe.prizes.length;
  target.damage=170;
  p.hand=[energy(),energy(),energy(),energy()];
  const destinations=[target,target,p.active,p.active];
  choose(q=>q.kind==='cards'?q.candidates:destinations.shift());
  assert.equal(await api.attack('you',0),true);
  assert.equal(p.active.damage,40);
  assert.equal(p.hand.length,0);
  assert.ok(p.discard.includes(target));
  assert.equal(foe.prizes.length,prizes-2);
});

test('Thunder does 200 and 30 recoil, keeps Energy and can concede two Prizes',async()=>{
  for(const damage of [0,160]) {
    const {api,p,foe,energy,card,logged}=match(127);
    const holder=p.active,boom=card(66),prizes=foe.prizes.length;
    holder.damage=damage;holder.energy.push(energy(),boom);
    await api.attack('you',1);
    assert.equal(foe.active.damage,200);
    assert.ok(logged(/30 self-damage/));
    if(damage){
      assert.ok(p.discard.includes(boom));
      assert.equal(foe.prizes.length,prizes-2);
      assert.equal(logged(/reattached/),false);
    }else{
      assert.equal(holder.damage,30);
      assert.equal(holder.energy.length,3);
    }
  }
});

test('Yami can power up, fill its Bench, and use either 200-damage attack without prompts',async()=>{
  for(const n of [126,127])for(const ready of [false,true]) {
    const {api,p,g,foe,card,energy}=match(n);
    g.turn='codex';g.yamiDifficulty='master';
    p.active=card(577,'MC');
    api.setLocalAi(true);api.setChoices(()=>0.4,undefined,()=>true);
    foe.active=card(n);
    foe.active.energy=ready?[energy(),energy(),card(66)]:[energy()];
    foe.bench=[];foe.energyAttachedThisTurn=true;
    foe.hand=n===127?[energy(),energy()]:[];
    foe.deck.push(card(126),card(127));
    const action=api.aiAction();
    assert.equal(action.type,'attack',JSON.stringify(action));
    assert.equal(action.index,ready?1:0);
    await api.aiStep();
    assert.equal(p.active.damage,ready?200:0);
    if(ready)assert.equal(foe.active.energy.length,n===126?1:3);
    else if(n===126)assert.equal(foe.bench.length,2);
    else assert.equal(foe.active.energy.length,3);
    assert.equal(api.pendingChoices(),false);
  }
});
