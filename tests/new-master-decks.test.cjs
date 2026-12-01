const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createEngineRunner,loadFixture}=require('./integration-harness.cjs');
const vm=require('node:vm');
function position(){
  const f=loadFixture(),r=createEngineRunner(f,3);r.api.setup(f,r.random,r.choose,()=>true);
  const g=r.api.state();g.phase='play';g.turn='codex';g.turnNumber=6;g.firstPlayer='you';
  let id=0;
  const card=(name,setCode,cardNumber)=>{
    const c={name,setCode,cardNumber:String(cardNumber),language:'ja',id:'master-'+(++id),energy:[],tools:[],conditions:[],evolutionStack:[],damage:0};
    assert.ok(r.api.repairMetadata(c),name);return c;
  };
  const run=(code,vars={})=>{Object.assign(r.context,vars);return vm.runInContext(code,r.context)};
  return {r,g,card,run,p:g.players.codex,foe:g.players.you};
}
test('all imported master prints repair offline with artwork and automatic rules',()=>{
  const {card,run}=position();
  const prints=[["MC's Excitement","M6","100"],["Inkay","M6","85"],["Mega Malamar ex","M6","94"],["Toxel","MP","47"],["Sableye","M6","46"],["Toxtricity","M2","89"],["Performance Flute","SV6","91"],["Dangerous Ruins","M1L","63"],["Joltik","SV6A","1"],["Unfair Stamp","SV5A","53"],["Galvantula","SV6A","2"],["Galvantula ex","SV7","128"],["Hisuian Voltorb","S12A","173"],["Grubbin","M5","2"],["Hisuian Electrode","S10P","3"],["Vikavolt","MC","747"],["Charjabug","SV7","34"],["Gardenia's Vigor","S10D","78"],["Bug Catching Set","SV6","94"],["Energy Duster","M3","67"],["Repel","M1L","60"],["Delicious Onigiri","M6","63"],["Aarune","M6","101"],["Talonflame ex","M6","96"],["Legendary Lava Cave","M6","76"],["Counter Gain","M2A","218"],["Hero's Cape","SV5M","64"],["Legendary Lava Cave","M6","75"],["Mist Energy","SV5M","71"],["Spike Energy","MC","737"]];
  for(const [name,set,num] of prints){const c=card(name,set,num);assert.equal(c.language,'ja',name);assert.match(c.meta.image,/_JP.png$/);assert.equal(run('effectSupportFor(c)',{c}),'automatic',name);}
});
test('Malamar values the opposing Bench and Yami plays the Flute for that attacker',()=>{
  const {card,g,p,foe,run}=position();p.active=card('Mega Malamar ex','M6',94);p.bench=[card('Toxtricity','M2',89)];p.hand=[card('Performance Flute','SV6',91)];p.deck=[];foe.bench=[card('Toxel','MP',47),card('Inkay','M6',85)];g.resumeManifest={codex:[p.active,...p.bench]};
  assert.equal(run('stageTwoAiProfile()'),'mega_malamar');
  assert.equal(run("newDeckAttackDamage('codex',p.active,p.active.meta.attacks[0],attackEffectRuleFor(p.active,p.active.meta.attacks[0]).effect)",{p}),140);
  assert.equal(run("stageTwoAiSetupAction('mega_malamar',null)").card,p.hand[0]);
});
test('Yami uses Exciting Dive only once a Colorless Mega is in play and seeks distinct Cave halves',()=>{
  const {card,g,p,run}=position();const bird=card('Talonflame ex','M6',96),a=card('Legendary Lava Cave','M6',75),b=card('Legendary Lava Cave','M6',76);
  p.hand=[bird,a];p.active=card('Inkay','M6',85);p.bench=[];g.resumeManifest={codex:[bird]};g.stadiumPlayedThisTurn=false;
  assert.equal(run('stageTwoAiProfile()'),'talonflame');assert.equal(run("canDiveFromHand('codex',bird)",{bird}),false);
  p.active=card('Mega Kangaskhan ex','M1S',89);assert.equal(run("stageTwoAiSetupAction('talonflame',null)").card,bird);
  assert.equal(run("canPlayTrainerEffect(a,'codex')",{a}),false);p.hand.push(b);assert.ok(run("canPlayTrainerEffect(a,'codex')"));
});

test('Flute exposes only the top five and benches at most the number of open slots',async()=>{
  const {p,foe,card,r,run}=position();
  const basics=Array.from({length:7},()=>card('Inkay','M6',85));
  foe.deck=[...basics];foe.bench=basics.slice(0,4).map((c,i)=>({...c,id:'already-'+i}));
  p.hand=[card('Performance Flute','SV6',91)];r.api.setLocalAi(false);
  let saw=false;
  r.api.setChoices(r.random,request=>{
    if(request.kind==='cards'){saw=true;assert.equal(request.visibleCards.length,5);assert.equal(request.maxCount,1);return [basics[6].id];}
    return r.choose(request);
  },()=>true);
  assert.equal(await run("resolveBuiltInItem(p.hand[0],'codex')",{p}),true);
  assert.ok(saw);assert.equal(foe.bench.length,5);assert.equal(foe.bench[4],basics[6]);assert.equal(foe.deck.length,6);
});
test('Cave halves enter together, suppress evolution Abilities, and leave together',()=>{
  const {p,g,card,run}=position();const left=card('Legendary Lava Cave','M6',75),right=card('Legendary Lava Cave','M6',76);
  const ruins=card('Dangerous Ruins','M1L',63);p.hand=[left,right,ruins];p.bench=[card('Toxtricity','M2',89)];g.stadium=null;g.stadiumPlayedThisTurn=false;
  run("controlSide='codex';selected={side:'codex',zone:'hand',id:left.id};placeSelected('stadium')",{left});
  assert.equal(g.stadium.card,left);assert.equal(g.stadium.partner,right);
  assert.equal(run('livePokemonAbilities(p.bench[0]).length',{p}),0);
  g.stadiumPlayedThisTurn=false;run("selected={side:'codex',zone:'hand',id:ruins.id};placeSelected('stadium')",{ruins});
  assert.ok(p.discard.includes(left) && p.discard.includes(right));assert.equal(run('livePokemonAbilities(p.bench[0]).length'),1);
});
