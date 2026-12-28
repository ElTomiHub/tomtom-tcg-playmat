const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {createEngineRunner,loadFixture}=require('./integration-harness.cjs');

const radiant='Radiant Hisuian Sneasler', horror='Horror [P] Energy', boss="Boss's Command";
const prints=[
  ['Elgyem','SV11B','126','Pokemon','BLK 120'],
  ['Cresselia','SPD','8','Pokemon','CRE 64'],
  [radiant,'S10a','46','Pokemon','LOR 123'],
  [horror,'SP3','6','Energy','RCL 172'],
  [boss,'MC','760','Trainer','ASC 256'],
  ['Horror Psychic Energy','SP3','6','Energy','RCL 172'],
  ["Boss's Orders",'MC','760','Trainer','ASC 256']
];
function evaluate(r,code,values={}) {
  Object.assign(r.context,values);
  return vm.runInContext(code,r.context);
}
test('offline print repair preserves saved names and resolves exact Japanese prints and images',async()=>{
  const r=createEngineRunner(loadFixture());
  for(const [name,set,number,category,translation] of prints) {
    const missing={id:'missing',name,setCode:set.toUpperCase(),cardNumber:number,categoryHint:category,
      meta:null,lookupError:name===radiant?'Failed to fetch':''};
    r.api.loadSavedLibrary([missing]);
    await r.api.checkLibrary();
    const c=r.api.libraryAudit().find(x=>x.id==='missing');
    assert.equal(c.status,'implemented',name);
    assert.equal(c.lookupError,undefined);
    assert.equal(c.name,name);
    assert.equal(c.language,'ja');
    assert.equal(c.meta.category,category);
    assert.equal(c.meta.translationSource,translation);
    assert.equal(c.meta.sourceUrl,'https://limitlesstcg.com/cards/jp/'+set+'/'+number);
    assert.equal(c.meta.image,'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpc/'+set+'/'+set+'_'+number+'_R_JP.png');
    const detail=await r.api.fetchDetails({...missing,cardNumber:number.padStart(3,'0')});
    assert.equal(detail.translationSource,translation);
    const changes=[x=>x.cardNumber='999',x=>x.setCode='ABC',x=>x.language='en',x=>x.name+='!',
      x=>x.meta.rules.push('new'),x=>x.meta.translationSource='other',x=>x.meta.sourceUrl+='?'];
    if(category==='Pokemon') changes.push(x=>x.meta.attacks[0].effect+='!',x=>x.meta.attacks[0].cost.push('Fire'),
      x=>x.meta.attacks.at(-1).damage='123');
    else changes.push(x=>x.meta.effect+='!');
    if(name===radiant) changes.push(x=>x.meta.abilities[0].effect+='!');
    if(category==='Energy') changes.push(x=>x.meta.energyType='Basic');
    for(const change of changes) {
      const bad=structuredClone(c);
      change(bad);
      assert.notEqual(evaluate(r,'cardImplementationState(bad).key',{bad}),'implemented',name+' '+change);
    }
  }
});

function match() {
  const fixture=loadFixture(),r=createEngineRunner(fixture,5);
  const {api}=r;
  api.setup(fixture,r.random,r.choose,()=>true);
  api.setLocalAi(false);
  const g=api.state(),p=g.players.you,foe=g.players.codex;
  Object.assign(g,{turn:'you',firstPlayer:'codex',turnNumber:4});
  const run=(code,data)=>evaluate(r,code,data);
  let id=0;
  const card=name=>{
    const [,setCode,cardNumber]=prints.find(a=>a[0]===name);
    const row=run('exactPrintFor(spec)',{spec:{name,setCode,cardNumber}});
    return {...structuredClone(row),id:'pk'+id++,energy:[],tools:[],conditions:[],evolutionStack:[],damage:0,enteredTurn:1,evolvedTurn:-1};
  };
  const energy=(type='Psychic')=>({id:'e'+id++,name:type+' Energy',meta:{category:'Energy',energyType:type}});
  for (const owner of [p,foe]) Object.assign(owner,{active:card('Cresselia'),bench:[card('Elgyem')],hand:[],
    discard:[],deck:[energy(),energy(),energy(),energy(),energy('Fire'),card(horror)],turnsTaken:1,attackedThisTurn:false});
  const choices=fn=>api.setChoices(r.random,fn,()=>true);
  const logged=pattern=>api.state().log.some(x=>pattern.test(x.message));
  return {api,p,foe,g,run,card,energy,choices,logged};
}

for(const opening of [true,false]) test('Crescent Glow attaches '+(opening?'up to three on the second player’s first turn':'one later')+' to one Pokémon',async()=>{
  const {api,g,p,energy,choices,logged}=match();
  if(opening) {g.turnNumber=2;p.turnsTaken=0;}
  const limit=opening?3:1;
  p.active.energy=[energy()];
  let picked=0,targets=0;
  choices(q=>{
    if(q.kind==='cards') {
      picked++;
      assert.equal(q.minCount,0);
      assert.equal(q.maxCount,limit);
      assert.equal(q.visibleCards.length,6);
      assert.deepEqual(Array.from(q.candidates,x=>x.name),Array(4).fill('Psychic Energy'));
      return q.candidates.slice(0,limit);
    }
    assert.equal(q.kind,'pokemon-target');
    targets++;
    return p.bench[0];
  });
  await api.attack('you',0);
  assert.equal(picked,1);
  assert.equal(targets,1);
  assert.equal(p.bench[0].energy.length,limit);
  assert.equal(p.deck.length,6-limit);
  assert.ok(logged(/Crescent Glow.*shuffled/));
});
test('Crescent Glow rejects split, duplicate, wrong-type and special payments and permits a failed search',async()=>{
  const {api,g,p,energy,run,choices,logged}=match();
  p.turnsTaken=0;g.turnNumber=2;
  p.active.energy=[energy()];
  const valid=(...a)=>run('validDeckEnergyAssignments(owner,items,attackEffectRuleFor(owner.active,owner.active.meta.attacks[0]).effect)',
    {owner:p,items:a.map(([idx,mon=p.active])=>({energyId:p.deck[idx].id,targetId:mon.id}))});
  assert.ok(valid([0],[1],[2]));
  for(const invalid of [[[0],[1,p.bench[0]]],[[0],[0]],[[4]],[[5]],[[0],[1],[2],[3]]]) assert.equal(valid(...invalid),false);
  g.firstPlayer='you';
  assert.equal(valid([0],[1]),false);
  g.firstPlayer='codex';
  choices(q=>{assert.equal(q.kind,'cards');return [];});
  await api.attack('you',0);
  assert.equal(p.active.energy.length,1);
  assert.equal(p.deck.length,6);
  assert.ok(logged(/no Basic Energy.*shuffled/));
});
test('Photon Laser counts the entire friendly board, including Horror Energy, for preview and damage',async()=>{
  const {p,foe,card,energy,api}=match();
  p.active.energy=[energy(),card(horror)];
  p.bench[0].energy=[energy('Fire'),energy()];
  foe.active.energy=[energy()];
  assert.equal(api.preview('you',1).outcomes[0].damage,30);
  p.bench[0].energy.push(energy());
  assert.equal(api.preview('you',1).outcomes[0].damage,120);
  const target=foe.active;
  await api.attack('you',1);
  assert.equal(target.damage,120);
});

test('Slight Shift requires an attached Energy and two different opposing Pokémon, including a Benched source',async()=>{
  const {api,p,foe,card,energy,choices,logged}=match();
  p.active=card('Elgyem');
  p.active.energy=[energy()];
  const source=foe.bench[0],target=foe.active,moved=card(horror);
  source.energy=[energy(),moved];
  target.energy=[energy()];
  let step=0;
  choices(q=>{
    if(++step===1){assert.equal(q.kind,'pokemon-target');return source;}
    if(step===2){assert.equal(q.minCount,1);assert.equal(q.maxCount,1);return [moved];}
    assert.equal(q.kind,'pokemon-target');
    assert.deepEqual(Array.from(q.candidates,x=>x.id),[target.id]);
    return target;
  });
  await api.attack('you',0);
  assert.equal(step,3);
  assert.equal(target.energy[1],moved);
  assert.equal(source.energy.length,1);
  assert.equal(p.active.damage,0);
  assert.ok(logged(/Slight Shift moved/));
});
for(const condition of ['no Bench','protected source','protected destination','invalid destination']) {
  test('Slight Shift handles '+condition,async()=>{
    const {p,foe,card,energy,run,api,choices}=match();
    p.active=card('Elgyem');
    p.active.energy=[energy()];
    const moving=energy(),source=foe.active,target=foe.bench[0];
    source.energy=[moving];
    const mist=structuredClone(run("VERIFIED_NEW_PRINT_DETAILS.find(c=>c.name==='Mist Energy' && c.setCode==='SV5M')"));
    mist.id='mist';
    if(condition==='no Bench') foe.bench=[];
    if(condition==='protected source') source.energy.push(mist);
    if(condition==='protected destination') target.energy.push(mist);
    choices(q=>{
      if(condition==='no Bench') assert.fail('no choices possible');
      if(q.kind==='cards') return [moving];
      return q.candidates.includes(source) || condition==='invalid destination' ? source : target;
    });
    await api.attack('you',0);
    const state=api.state(),opp=state.players.codex;
    const discarded=condition==='protected destination';
    assert.equal(opp.discard.some(c=>c.id===moving.id),discarded);
    assert.equal(opp.active.energy.some(c=>c.id===moving.id),!discarded);
    assert.equal(state.turn,condition==='invalid destination'?'you':'codex');
  });
}
test('Horror provides Psychic on any Pokémon and retaliates per copy when a Psychic Active falls to Beam',async()=>{
  const {p,foe,card,energy,api,logged}=match();
  p.active=card('Elgyem');
  p.active.energy=[energy(),energy(),energy()];
  const other=card(radiant),attached=card(horror);
  p.bench=[other];
  p.hand=[attached];
  await api.attachFor('you',attached.id,other.id);
  assert.equal(other.energy[0],attached);
  assert.deepEqual(Array.from(api.energyUnits(attached,other)),['psychic']);
  foe.active.damage=80;
  foe.active.energy=[card(horror),card(horror)];
  const preview=api.preview('you',1).outcomes[0];
  assert.equal(preview.damage,40);
  assert.equal(preview.retaliation,40);
  assert.ok(preview.knockout);
  await api.attack('you',1);
  assert.equal(p.active.damage,40);
  assert.ok(logged(/4 retaliation damage counters.*Horror/));
});
test('Horror never retaliates from a non-Psychic Active or Psychic Bench',async()=>{
  const {p,foe,card,energy,api}=match();
  p.active.energy=[energy(),energy()];
  foe.active=card(radiant);
  foe.active.energy=[card(horror)];
  foe.bench[0].energy=[card(horror)];
  assert.equal(api.preview('you',1).outcomes[0].retaliation,0);
  await api.attack('you',1);
  assert.equal(p.active.damage,0);
  assert.equal(foe.active.damage,30);
});
test('Poison Jab inflicts Poison, then Poison Peak applies two additional counters at Checkup',async()=>{
  const {p,foe,card,energy,api,logged}=match();
  p.active=card(radiant);
  p.active.energy=[energy('Darkness'),energy(),energy()];
  foe.active=card(radiant);
  await api.attack('you',0);
  assert.equal(foe.active.damage,120);
  assert.ok(foe.active.conditions.some(c=>c.type==='poisoned'));
  assert.ok(logged(/30 Poison damage.*Poison Peak/));
});
test('benched Poison Peak updates the indicator and stronger Poison only while present, only on opponents',async()=>{
  const {p,foe,card,run,api}=match();
  p.bench=[card(radiant)];
  foe.active.conditions=[{type:'poisoned',damage:50}];
  p.active.conditions=[{type:'poisoned'}];
  const label=()=>run("cardConditionMarkup(player('codex').active.conditions,'codex')");
  assert.match(label(),/Poison ×7/);
  await api.endTurnFor('you');
  assert.equal(p.active.damage,10);
  assert.equal(foe.active.damage,70);
  p.discard.push(p.bench.pop());
  assert.match(label(),/Poison ×5/);
  const former=foe.active;
  await api.endTurnFor('codex');
  assert.equal(former.damage,120);
});
test('Boss’s Command needs an opposing Bench and uses the chosen target and the Supporter allowance',async()=>{
  const {p,foe,card,api,choices}=match();
  const a=card(boss),b=card(boss),old=foe.active,target=card(radiant);
  p.hand=[a,b];foe.bench=[];
  await api.playCard('you',a.id);
  assert.equal(p.hand.length,2);
  assert.equal(foe.active,old);
  foe.bench=[card('Elgyem'),target];
  choices(q=>{assert.equal(q.kind,'pokemon-target');return target;});
  await api.playCard('you',a.id);
  assert.equal(foe.active,target);
  assert.ok(foe.bench.includes(old));
  assert.ok(p.discard.includes(a));
  assert.ok(p.supporterPlayedThisTurn);
  await api.playCard('you',b.id);
  assert.ok(p.hand.includes(b));
});
test('one Radiant per deck and shared four-copy limits across imported names',()=>{
  const {run}=match();
  const parse=raw=>run('parseDeck(list)',{list:raw});
  assert.ok(parse('1 '+radiant+' S10A 46\n1 Radiant Greninja ASR 46').issues.some(i=>i.includes('Radiant')));
  for(const list of ["3 Boss's Command MC 760\n2 Boss's Orders MC 760",'3 Horror [P] Energy SP3 6\n2 Horror Psychic Energy SP3 6']) {
    const deck=parse(list);
    assert.equal(deck.issues.length,0);
    assert.equal(deck.copyIssues.length,1);
    // Alias counting must not change instance IDs in seeded Yami replays.
    for(const c of deck.cards) assert.ok(c.id.startsWith(c.name.toLowerCase()+'-'));
  }
});
test('Yami uses Crescent Glow on a single legal target on its opening turn',async()=>{
  const {api,g,foe,energy,run}=match();
  Object.assign(g,{firstPlayer:'you',turn:'codex',turnNumber:2});
  foe.turnsTaken=0;
  foe.active.energy=[energy()];
  api.setChoices(()=>0.25,undefined,()=>true);
  api.setLocalAi(true);
  assert.ok(run("aiAttackScore(player('codex').active,player('codex').active.meta.attacks[0])")>0);
  await api.attack('codex',0);
  assert.equal(foe.deck.length,3);
  assert.ok(foe.active.energy.length===4 || foe.bench[0].energy.length===3);
});
