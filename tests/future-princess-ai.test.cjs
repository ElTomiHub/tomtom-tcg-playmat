const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const {createEngineRunner,loadFixture} = require('./integration-harness.cjs');

function setup() {
  const fixture = loadFixture();
  const runner = createEngineRunner(fixture,31);
  runner.api.setup(fixture,runner.random,runner.choose,()=>true);
  const make = (name,setCode,cardNumber) => {
    const card = {id:setCode+'-'+cardNumber,name,setCode,cardNumber,damage:0,energy:[],tools:[],conditions:[]};
    runner.api.repairMetadata(card);
    return card;
  };
  Object.assign(runner.context,{
    gardevoir:make('Mega Gardevoir ex','M1S','87'),
    valiant:make('Iron Valiant ex','SV4M','89'),
    flutter:make('Flutter Mane','SV8','59'),
    ralts:{id:'ralts',name:'Ralts',energy:[],tools:[],meta:{category:'Pokemon',stage:'Basic',types:['Psychic']}},
    booster:make('Future Booster Energy Capsule','SV4M','62'),
    foeCard:make("Team Rocket's Porygon",'SV10','81'),
    swap:{name:'Switch',setCode:'MEG',cardNumber:'130',language:'en',id:'switch',meta:{
      category:'Trainer',trainerType:'Item',language:'en',effect:'Switch your Active Pokémon with 1 of your Benched Pokémon.'
    }},
    psychic:{name:'Psychic Energy',id:'psychic',meta:{category:'Energy',energyType:'Psychic'}}
  });
  const run = code=>vm.runInContext(code,runner.context);
  run([
    "game.resumeManifest={codex:[gardevoir,valiant,flutter,ralts]}",
    "game.phase='play'; game.turn='codex'; game.turnNumber=4; game.firstPlayer='you'",
    "player('codex').turnsTaken=2",
    "player('codex').active=gardevoir; player('codex').bench=[valiant,flutter,ralts]",
    "player('codex').deck=Array.from({length:4},(_,i)=>({...psychic,id:'energy-'+i}))",
    "player('you').active=foeCard; player('you').bench=[]",
    "gardevoir.energy=[psychic]"
  ].join(';'));
  return {run,runner,make};
}

test('Future Princess detects exact core effects and changes board priorities by style', () => {
  const {run} = setup();
  assert.equal(run('stageTwoAiProfile()'),'future_princess');
  assert.equal(run('stageTwoAiProfile([gardevoir,flutter])'),null);
  assert.equal(run('game.yamiStyle="aggro"; stageTwoAiDevelopment(ralts,[])>stageTwoAiDevelopment(flutter,[])'),true);
  assert.equal(run('game.yamiStyle="control"; stageTwoAiDevelopment(flutter,[ralts],true)>stageTwoAiDevelopment(ralts,[ralts],true)'),true);
});

test('Yami uses Wishes to build the board and takes a Knock Out with Mega Symphonia when ready', () => {
  const {run} = setup();
  run('game.yamiStyle="balanced"; game.yamiDifficulty="competitor"');
  assert.equal(run('futureAiWishesCount()'),3);
  assert.ok(run('stageTwoAiEnergyScore(psychic,ralts,0)')>0);
  assert.equal(run('aiAttackScore(gardevoir,gardevoir.meta.attacks[0])>aiAttackScore(gardevoir,gardevoir.meta.attacks[1])'),true);
  run('flutter.energy=[{...psychic,id:"extra"}]');
  assert.equal(run('aiAttackScore(gardevoir,gardevoir.meta.attacks[1])>=1000'),true);
  assert.equal(run('player("codex").deck=player("codex").deck.slice(0,1); futureAiWishesCount()'),0);
});

test('Master uses Switch for a Tachyon Knock Out and retreats Valiant into its better attacker', () => {
  const {run} = setup();
  run('game.yamiStyle="control"; game.yamiDifficulty="master"; player("you").bench=[{...foeCard,id:"bench-foe",damage:foeCard.meta.hp-20}]; player("codex").prizes=player("codex").prizes.slice(0,1); player("codex").hand=[swap]');
  assert.equal(run('futureAiPivot()?.targetId'),run('valiant.id'));
  run('player("you").bench=[]; player("codex").active=valiant; player("codex").bench=[gardevoir,flutter,ralts]; valiant.tools=[booster]; player("codex").hand=[]; ralts.energy=[{...psychic,id:"extra"}]');
  assert.equal(run('futureAiPivot()?.type'),'retreat');
  assert.equal(run('futureAiPivot()?.target.id'),run('gardevoir.id'));
});

test('Peonia priorities adapt to the missing setup, playstyle and difficulty without reading Prize identities',()=>{
  const {run,runner,make} = setup();
  runner.context.peonia = make('Peonia','S6K','82');
  run("player('codex').active=flutter; player('codex').bench=[ralts,valiant]; player('codex').hand=[peonia]; game.yamiStyle='balanced'");
  const casual = run("game.yamiDifficulty='casual'; aiSupporterScore(peonia)");
  const competitor = run("game.yamiDifficulty='competitor'; aiSupporterScore(peonia)");
  const master = run("game.yamiDifficulty='master'; aiSupporterScore(peonia)");
  assert.ok(master>competitor && competitor>casual);
  const control = run("game.yamiStyle='control'; aiSupporterScore(peonia)");
  const aggro = run("game.yamiStyle='aggro'; aiSupporterScore(peonia)");
  assert.notEqual(control,aggro);
  const before = run('aiSupporterScore(peonia)');
  run("player('codex').prizes=player('codex').prizes.map((item,index)=>({...item,id:'hidden-'+index,name:'Unknown '+index}))");
  assert.equal(run('aiSupporterScore(peonia)'),before);
  run("player('codex').active=gardevoir; player('codex').bench=[flutter,valiant]; player('codex').hand=[peonia,swap]");
  assert.equal(run('aiSupporterScore(peonia)'),3);
});

test('Peonia replacement and Refine keep the final Psychic Energy and usable setup pieces',()=>{
  const {run,runner} = setup();
  const fixture = loadFixture();
  runner.context.candy = {...fixture.cards.find(card=>card.name==='Rare Candy'),id:'candy'};
  run("game.yamiDifficulty='master'; game.yamiStyle='control'; player('codex').active=flutter; player('codex').bench=[ralts,valiant]; player('codex').energyAttachedThisTurn=false");
  run("player('codex').hand=[gardevoir,candy,swap,psychic,{id:'junk-a',name:'Unused card',meta:{}},{id:'junk-b',name:'Other unused card',meta:{}}]");
  assert.deepEqual(Array.from(run("futureAiPrizeReturns(player('codex').hand,2).map(card=>card.id)")),['junk-a','junk-b']);
  run("player('codex').hand=[gardevoir,candy,...Array.from({length:4},(_,i)=>({...psychic,id:'psychic-'+i}))]");
  assert.equal(run("futureAiPrizeReturns(player('codex').hand,3).filter(card=>basicEnergyHasType(card,'psychic')).length"),3);
  assert.notEqual(run("futureAiRefineDiscard([psychic,gardevoir]).id"),'psychic');
});

test('Moonlight Hill conserves the last attachment and uses healing thresholds by style and difficulty',()=>{
  const {run,runner,make} = setup();
  runner.context.hill = make('Moonlight Hill','SVP','95');
  run("game.yamiDifficulty='master'; game.yamiStyle='balanced'; player('codex').hand=[psychic]; player('codex').energyAttachedThisTurn=false; gardevoir.damage=30");
  assert.equal(run('futureAiHealingPlan(hill)'),null);
  run("player('codex').energyAttachedThisTurn=true");
  assert.ok(run('futureAiHealingPlan(hill)?.score')>0);
  run("game.yamiStyle='aggro'");
  assert.equal(run('futureAiHealingPlan(hill)'),null);
  run("game.yamiStyle='control'");
  assert.ok(run('futureAiHealingPlan(hill)?.score')>0);
  run("gardevoir.damage=1; game.yamiDifficulty='casual'");
  assert.ok(run('futureAiHealingPlan(hill)?.score')>0);
  run("game.yamiDifficulty='master'");
  assert.equal(run('futureAiHealingPlan(hill)'),null);
});

test('Master attaches its only Psychic Energy before considering Refine or Moonlight Hill',()=>{
  const {run,runner,make} = setup();
  runner.context.kirlia = make('Kirlia','SVF','7');
  runner.context.hill = make('Moonlight Hill','SVP','95');
  run("game.yamiDifficulty='master'; game.yamiStyle='balanced'; player('codex').active=flutter; player('codex').bench=[kirlia,valiant,ralts]; player('codex').hand=[psychic]; player('codex').energyAttachedThisTurn=false; flutter.damage=30; game.stadium={card:hill,owner:'codex'}; player('you').active.meta.hp=500");
  assert.equal(run('chooseLocalAiAction()?.type'),'attach');
});

function laserSetup() {
  const ctx=setup(),{runner,run,make}=ctx;
  Object.assign(runner.context,{
    valiant:make('Iron Valiant','SVHM','10'), kirlia:make('Kirlia','SVF','7'), ralts:make('Ralts','M2A','69'),
    garden:make('Mystery Garden','M1S','86'), arven:make('Arven','SV4A','353'),
    signal:make('Mega Signal','M1S','83'), candy:make('Rare Candy','M1S','82'),
    fog:make('Fog Crystal','SPD','9'), ancient:make('Ancient Booster Energy Capsule','SV4K','61')
  });
  run(`
    game.resumeManifest.codex=[gardevoir,valiant,kirlia,ralts,flutter];
    game.yamiDifficulty='master'; game.yamiStyle='balanced';
    const mine=player('codex'), other=player('you');
    mine.active=valiant; mine.bench=[ralts]; mine.hand=[];
    mine.retreatedThisTurn=false; mine.energyAttachedThisTurn=false; mine.supporterPlayedThisTurn=false;
    valiant.energy=[psychic];
    const victim=hp=>({...foeCard,id:'target-'+hp,meta:{...foeCard.meta,hp,weaknesses:[],resistances:[]}});
    other.active=victim(300); other.bench=[victim(90),victim(20)];
  `);
  return ctx;
}

test('The revised list needs real attack and Refine rules and keeps subsequent edits visible',()=>{
  const {run,runner}=laserSetup();
  assert.equal(run('stageTwoAiProfile()'),'future_princess');
  assert.equal(run('futureAiUsesLaser()'),true);
  assert.equal(run('stageTwoAiProfile([gardevoir,valiant])'),null);
  assert.equal(run('stageTwoAiProfile([gardevoir,kirlia,{...valiant,cardNumber:"9"}])'),null);
  assert.equal(run('const fake=structuredClone(valiant);fake.meta.attacks[0].effect+="!";stageTwoAiProfile([gardevoir,fake,kirlia])'),null);
  assert.equal(run('game.yamiDifficulty="casual";futureAiUsesLaser()'),false);
  const text=`Pokémon: 13
4 Iron Valiant SVHM 10
3 Ralts M2a 69
3 Kirlia SVF 7
1 Mega Gardevoir ex M1S 87
2 Flutter Mane SV8 59

Trainer: 32
4 Lillie's Determination M1L 86
2 Arven SV4a 353
2 Professor Sada's Vitality SV4K 85
2 Drayton SV7a 83
2 Professor's Research S8a 29
1 Furisode Girl S11a 82
1 Peonia S6K 82
2 Switch M6a 103
2 Great Ball WCS23 18
2 Rare Candy M1S 82
2 Fog Crystal SPD 9
1 Mega Signal M1S 83
1 Sacred Ash M3 102
4 Future Booster Energy Capsule SV4M 62
2 Ancient Booster Energy Capsule SV4K 61
2 Mystery Garden M1S 86

Energy: 15
15 Psychic Energy MEE 5`;
  runner.context.rawList=text;
  const check=code=>vm.runInContext(code,runner.context);
  check(`
    const parsedList=parseDeck(rawList,{allocateIds:false});
    registeredCards=parsedList.cards.map(c=>({...c}));
  `);
  for(const card of check('registeredCards'))runner.api.repairMetadata(card);
  assert.equal(check('parsedList.total'),60);
  assert.equal(check('deckStrategyStatus({strategyBaseline:"earlier"},parsedList)'),'active');
  assert.equal(check('deckStrategyStatus({strategyBaseline:"earlier"},{...parsedList,cards:parsedList.cards.slice().reverse()})'),'active');
  assert.equal(check('deckStrategyStatus({strategyBaseline:"earlier"},parseDeck(rawList.replace("4 Iron Valiant","3 Iron Valiant").replace("15 Psychic Energy","16 Psychic Energy")))'),'modified');
});

test('Master takes a winning Bench Prize with Gemini Laser even when Zen Blade would hit harder',async()=>{
  const {run,runner}=laserSetup();
  run('valiant.energy.push({...psychic,id:"e2"},{...psychic,id:"e3"});mine.prizes=mine.prizes.slice(0,1);other.active.meta.hp=120');
  const move=run('chooseLocalAiAction()');
  assert.equal(move.name,'Gemini Laser');
  assert.equal(move.matchWinning,true);
  assert.equal(await runner.api.attack('codex',move.index),true);
  assert.equal(run('game.winner'),'codex');
  assert.equal(run('other.bench[0].damage'),0);
  assert.equal(run('other.bench.length'),1);
});

test('Master plans a two-Prize Laser, accounts for the Capsule on the Active only and respects Bench protection',()=>{
  const {run}=laserSetup();
  run('mine.prizes=mine.prizes.slice(0,2);other.active.name="Mega Gardevoir ex"');
  assert.equal(run('chooseAiPrizeLine()?.benchOnly'),true);
  assert.equal(run('aiPrizeEndsMatch(chooseAiPrizeLine())'),false);
  run('other.active=victim(40);valiant.tools=[booster];mine.prizes=mine.prizes.slice(0,2)');
  assert.equal(run('chooseAiPrizeLine().matchWinning'),true);
  run('other.bench[1]=victim(30)');
  assert.equal(run('!!chooseAiPrizeLine()?.matchWinning'),false);
  run('other.active=victim(300);other.bench[1]=victim(20);other.bench[1].basicAttackProtectionUntilTurn=game.turnNumber');
  assert.equal(run('chooseAiPrizeLine()'),null);
});

test('When Zen Blade is locked a free Capsule pivot keeps Energy for Mega Symphonia',()=>{
  const {run}=laserSetup();
  run(`valiant.energy.push({...psychic,id:"e2"},{...psychic,id:"e3"});
    other.bench=[];other.active=victim(120);
    valiant.tools=[booster];`);
  assert.equal(run('chooseAiPrizeLine().name'),'Zen Blade');
  run('valiant.namedAttackLock={name:"Zen Blade",turn:game.turnNumber};mine.bench=[gardevoir]');
  assert.equal(run('canUseAttack(valiant,valiant.meta.attacks[1])'),false);
  assert.equal(run('futureAiPivot()?.type'),'retreat');
  assert.equal(run('futureAiPivot()?.target===gardevoir'),true);
  run('mine.retreatedThisTurn=true');
  assert.equal(run('futureAiPivot()'),null);
});

test('Mystery Garden saves the attachment and enough cards for the next turn',async()=>{
  const {run}=laserSetup();
  run('mine.bench=[ralts,flutter];mine.hand=[psychic];game.stadium={card:garden,owner:"codex"};other.bench=[]');
  assert.equal(run('futureAiGardenReady(false)'),false);
  run('mine.energyAttachedThisTurn=true');
  assert.equal(run('futureAiGardenReady(false)'),true);
  run('mine.deck.pop()');
  assert.equal(run('futureAiGardenReady(false)'),false);
  run('mine.hand=[psychic,garden];mine.deck.push({...psychic,id:"last"});game.stadium=null');
  assert.equal(run('stageTwoAiSetupAction("future_princess",null)?.card===garden'),true);
});

test('Arven pairs a missing Mega or Candy piece with the Future Booster and respects the last draw',async()=>{
  for(const [held,wanted] of [['candy','signal'],['gardevoir','candy']]){
    const {run,runner}=laserSetup();
    run(`mine.hand=[arven,${held}];mine.deck=[fog,ancient,booster,${wanted},...(candy===${held}?[gardevoir]:[])];`);
    await runner.api.playCard('codex',runner.context.arven.id);
    assert.equal(run('mine.hand.includes('+wanted+') && mine.hand.includes(booster)'),true);
    assert.equal(run('mine.supporterPlayedThisTurn'),true);
    run('mine.deck=[fog]');
    assert.equal(run('aiSupporterScore(arven)'),-1);
  }
});
