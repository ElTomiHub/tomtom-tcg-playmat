const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {createEngineRunner,loadFixture}=require('./integration-harness.cjs');

const prints=[
  ['Relicanth','M5','16','Water',100,'Lightning',1,'PBL 17'],
  ['Iron Valiant','SVHM','10','Psychic',130,'Metal',2,'TEF 79']
];
const missing=prints.map(([name,setCode,cardNumber])=>({
  id:'print:'+setCode+':'+cardNumber,name,setCode,cardNumber,categoryHint:'Pokemon',
  meta:null,lookupError:'NetworkError'
}));

test('the two failed Japanese lookups recover on load with exact artwork and print metadata',async()=>{
  const r=createEngineRunner(loadFixture());
  r.api.loadSavedLibrary(missing);
  const audit=r.api.libraryAudit();
  for(const [name,set,n,type,hp,weak,retreat,source] of prints){
    const c=audit.find(row=>row.id==='print:'+set+':'+n);
    assert.equal(c.status,'implemented');
    assert.equal(c.name,name);
    assert.equal(c.lookupError,undefined);
    assert.equal(c.language,'ja');
    assert.equal(c.meta.stage,'Basic');
    assert.equal(Number(c.meta.hp),hp);
    assert.equal(c.meta.types.join(),type);
    assert.equal(c.meta.weaknesses[0].type,weak);
    assert.equal(c.meta.weaknesses[0].value,'×2');
    assert.equal(c.meta.resistances.length,0);
    assert.equal(c.meta.retreat,retreat);
    assert.equal(c.meta.translationSource,source);
    assert.equal(c.meta.sourceUrl,'https://limitlesstcg.com/cards/jp/'+set+'/'+n);
    assert.equal(c.meta.image,'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpc/'+set+'/'+set+'_'+n+'_R_JP.png');
    const details=await r.api.fetchDetails({name,setCode:set.toLowerCase(),cardNumber:n.padStart(3,'0')});
    assert.equal(details.image,c.meta.image);
    for(const change of [x=>x.name+=' ex',x=>x.language='en',x=>x.cardNumber='99',
      x=>x.meta.attacks[0].effect+='!',x=>x.meta.attacks[0].cost=['Fire'],x=>x.meta.attacks[0].damage='30',
      x=>x.meta.attacks.pop(),x=>x.meta.rules.push('Other rule')]){
      const candidate=structuredClone(c);
      change(candidate);
      r.context.candidate=candidate;
      assert.notEqual(vm.runInContext('cardImplementationState(candidate).key',r.context),'implemented');
    }
  }
  await assert.rejects(r.api.fetchDetails({...missing[0],categoryHint:'Trainer'}),/category/);
});

function setup(){
  const f=loadFixture(),r=createEngineRunner(f,22),api=r.api;
  api.setup(f,r.random,r.choose,()=>true);
  api.setLocalAi(false);
  const g=api.state(),p=g.players.you,foe=g.players.codex;
  Object.assign(g,{turn:'you',phase:'play',firstPlayer:'codex',turnNumber:7,stadium:null});
  for(const owner of [p,foe]) Object.assign(owner,{turnsTaken:3,attackedThisTurn:false,bench:[],hand:[],discard:[]});
  let id=0;
  function make(name,...energy){
    r.context.printName=name;
    const card=structuredClone(vm.runInContext('VERIFIED_NEW_PRINT_DETAILS.find(c=>c.name===printName && c.language==="ja")',r.context));
    assert.ok(card,name);
    return {...card,id:'p'+id++,tools:[],conditions:[],damage:0,evolutionStack:[],enteredTurn:1,
      energy:energy.map(type=>({name:type+' Energy',id:'e'+id++,meta:{category:'Energy',energyType:type}}))};
  }
  p.active=make('Iron Valiant','Psychic','Psychic','Water');
  foe.active=make('Iron Valiant');
  return {r,api,g,p,foe,make};
}

test('Fossil Beatdown counts current Antique names on the attacking Bench only',async()=>{
  const {api,p,foe,make}=setup();
  p.active=make('Relicanth');
  assert.equal(api.attackOptions('you').length,0);
  p.active=make('Relicanth','Fighting');
  const evolved=make('Archen');
  evolved.evolutionStack=[make('Antique Plume Fossil')];
  p.bench=[evolved,make('Relicanth')];
  foe.bench=[make('Antique Jaw Fossil')];
  p.hand=[make('Antique Sail Fossil')];
  assert.equal(api.preview('you',0).outcomes[0].damage,10);
  for(const [i,name] of ['Antique Sail Fossil','Antique Jaw Fossil','Antique Plume Fossil'].entries()){
    p.bench.push(make(name));
    assert.equal(api.preview('you',0).outcomes[0].damage,40+i*30);
    assert.equal(api.attackOptions('you')[0].damage,40+i*30);
  }
  assert.equal(await api.attack('you',0),true);
  assert.equal(foe.active.damage,100);
});

test('Gemini Laser chooses one opposing Bench target and Future Booster boosts only Active damage',async()=>{
  const {r,api,p,foe,make}=setup();
  p.active=make('Iron Valiant','Water');
  assert.equal(api.attackOptions('you').length,1);
  assert.equal(api.retreatCost(p.active),2);
  p.active.tools=[make('Future Booster Energy Capsule')];
  assert.equal(api.retreatCost(p.active),0);
  const other=make('Relicanth'),target=make('Iron Valiant');
  target.meta.weaknesses=[{type:'Psychic',value:'x2'}];
  foe.bench=[other,target];
  api.setChoices(r.random,q=>q.candidates?.includes(target)?target:r.choose(q),()=>true);
  assert.equal(await api.attack('you',0),true);
  assert.equal(foe.active.damage,40);
  assert.equal(other.damage,0);
  assert.equal(target.damage,20);
});

test('Gemini Laser deals 20 to the Active when no Bench is present',async()=>{
  const {api,foe}=setup();
  assert.equal(await api.attack('you',0),true);
  assert.equal(foe.active.damage,20);
});

test('Zen Blade locks just that attack on this Pokémon for its next turn',async()=>{
  const {api,g,p,foe,make}=setup();
  const a=p.active;
  p.bench=[make('Iron Valiant','Psychic','Psychic','Fire')];
  assert.equal(api.attackOptions('you').length,2);
  assert.equal(await api.attack('you',1),true);
  assert.equal(foe.active.damage,120);
  assert.ok(g.log.some(e=>e.message.includes('cannot use Zen Blade')));
  g.turnNumber=9;g.turn='you';p.attackedThisTurn=false;
  assert.equal(api.canUseAttack(a,a.meta.attacks[1]),false);
  assert.equal(api.canUseAttack(a,a.meta.attacks[0]),true);
  assert.equal(api.canUseAttack(p.bench[0],p.bench[0].meta.attacks[1]),true);
  g.turnNumber=11;
  assert.equal(api.canUseAttack(a,a.meta.attacks[1]),true);
});
