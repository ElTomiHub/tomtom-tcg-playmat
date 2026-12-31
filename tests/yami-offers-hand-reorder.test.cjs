const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const {createEngineRunner,loadFixture} = require('./integration-harness.cjs');

function setup(answer) {
  const fixture = loadFixture(), runner = createEngineRunner(fixture,29), choices = [];
  runner.api.setup(fixture,runner.random,request=>{
    if (['yami-finish-offer','yami-concede-request'].includes(request.kind)) { choices.push(request); return answer; }
    return runner.choose(request);
  },()=>true);
  const run = code => vm.runInContext(code,runner.context);
  run([
    "game.phase='play'; game.turn='codex'; game.turnNumber=6; game.pendingCheckup=null; game.pendingStartDrawSide=null",
    "player('codex').turnsTaken=2; player('you').turnsTaken=2",
    "player('codex').attackedThisTurn=false; controlSide='you'"
  ].join(';'));
  const game = runner.api.state();
  const make = (name,setCode,cardNumber) => {
    const card = {id:setCode+'-'+cardNumber,name,setCode,cardNumber,damage:0,energy:[],tools:[],conditions:[]};
    runner.api.repairMetadata(card);
    return card;
  };
  const staryu = make('Staryu','M3','20'), snorunt = make('Snorunt','M2A','200');
  staryu.energy = [{id:'water',name:'Water Energy',meta:{category:'Energy',energyType:'Water'}}];
  return {runner,run,game,choices,staryu,snorunt};
}

// One side has a full, powered board; the other has two Pokémon and no Energy.
function lopsided(answer, strong, turn = 9) {
  const h = setup(answer), {game,runner,run} = h, weak = strong==='you' ? 'codex' : 'you';
  let id = 0;
  const mon = energy => {
    const card = {id:'mon-'+(++id),name:'Staryu',setCode:'M3',cardNumber:'20',damage:0,tools:[],conditions:[],
      energy:Array.from({length:energy},()=>({id:'water-'+(++id),name:'Water Energy',meta:{category:'Energy',energyType:'Water'}}))};
    runner.api.repairMetadata(card);
    return card;
  };
  Object.assign(game.players[strong],{active:mon(2),bench:[1,2,3,4,5].map(()=>mon(2))});
  Object.assign(game.players[weak],{active:mon(0),bench:[mon(0)],hand:[]});
  game.players[strong].prizes = game.players[strong].prizes.slice(0,3);
  game.turnNumber = turn;
  run("saveMatchCheckpoint=()=>{}");
  return h;
}
const endOfTurn = "offerYamiMatchFinish({type:'end_turn'})";

test('Yami no longer offers a win when his next attack ends the match', async () => {
  const {run,game,choices,staryu,snorunt} = setup(true);
  game.players.codex.active = staryu;
  game.players.you.active = snorunt;
  game.players.you.bench = [];
  snorunt.damage = 50;
  game.turnNumber = 9;
  assert.equal(await run('offerYamiMatchFinish()'),false);
  assert.equal(choices.length,0);
  assert.equal(game.phase,'play');
});

test('cornered without cards or backup, Yami concedes and the player win is recorded', async () => {
  const {run,game,choices,staryu,snorunt} = setup(true);
  game.players.you.active = staryu;
  game.players.codex.active = snorunt;
  game.players.codex.bench = [];
  game.players.codex.hand = [];
  snorunt.damage = 50;
  assert.equal(await run(endOfTurn),true);
  assert.equal(game.phase,'finished');
  assert.equal(game.winner,'you');
  assert.equal(game.finishReason,'Yami conceded');
  assert.equal(choices.length,1);
});

test('Yami offers to concede against a full powered Bench when he has nothing, at the end of his turn', async () => {
  const {run,game,choices} = lopsided(false,'you');
  assert.equal(await run('offerYamiMatchFinish()'),false);
  assert.equal(choices.length,0,'not before he has played his cards');
  assert.equal(await run(endOfTurn),false);
  assert.equal(choices.length,1);
  assert.equal(game.phase,'play');
  game.turnNumber += 2;
  await run(endOfTurn);
  assert.equal(choices.length,1,'a refusal is respected for three rounds');
  game.turnNumber += 4;
  await run(endOfTurn);
  assert.equal(choices.length,2);
});

test('Yami never gives up in the first turns or in an even match', async () => {
  const early = lopsided(true,'you',8);
  assert.equal(await early.run(endOfTurn),false);
  const even = lopsided(true,'you');
  Object.assign(even.game.players.codex,{active:{...even.game.players.you.active,id:'x'},
    bench:even.game.players.you.bench.map((card,i)=>({...card,id:'b'+i})),hand:even.game.players.you.hand.map((card,i)=>({...card,id:'h'+i})),
    prizes:even.game.players.codex.prizes.slice(0,3)});
  assert.equal(await even.run(endOfTurn),false);
  assert.equal(await even.run('offerYamiMatchFinish()'),false);
  assert.equal(early.choices.length+even.choices.length,0);
});

test('Yami proposes to stop at the start of his turn when the player cannot come back', async () => {
  const {run,game,choices} = lopsided(true,'codex');
  assert.equal(await run('offerYamiMatchFinish()'),true);
  assert.equal(choices.length,1);
  assert.equal(game.winner,'codex');
  assert.equal(game.finishReason,'Toma accepted Yami’s offered win');
});

test('the player can ask Yami to concede on his own turn, and Yami judges', async () => {
  const lost = lopsided(true,'you');
  assert.equal(await lost.run('askYamiToConcede()'),false,'not during Yami’s turn');
  lost.game.turn = 'you';
  assert.equal(await lost.run('askYamiToConcede()'),true);
  assert.equal(lost.game.winner,'you');
  assert.equal(lost.game.finishReason,'Yami conceded');
  const ahead = lopsided(true,'codex');
  ahead.game.turn = 'you';
  assert.equal(await ahead.run('askYamiToConcede()'),false);
  assert.equal(ahead.choices.length,0);
  assert.equal(ahead.game.phase,'play');
});

test('judging the position changes nothing on the board and a refused offer survives a save', async () => {
  const {run,runner,game} = lopsided(false,'you');
  const before = JSON.stringify(game);
  const chance = run("yamiWinningChance('codex')");
  assert.ok(chance>0 && chance<.08);
  assert.ok(run("yamiWinningChance('you')")>.5);
  assert.equal(JSON.stringify(game),before);
  const full = setup(false);
  full.game.yamiFinishOffers = {you:5};
  const save = offers => { full.game.yamiFinishOffers = offers; return full.run('({schemaVersion:1,engineVersion:ENGINE_VERSION,savedAt:new Date().toISOString(),aiEnabled:true,game})'); };
  const outcome = offers => { try { full.runner.api.validateMatch(save(offers)); return 'ok'; } catch (error) { return error.message; } };
  assert.equal(outcome({you:5}),outcome({you:true}));
  assert.equal(outcome({you:5}),outcome(undefined));
});

test('hand reordering changes just the order and works on Yami’s turn', () => {
  const {run,game} = setup(false);
  const p = game.players.you;
  const cards = p.hand.slice();
  assert.ok(cards.length>=3);
  assert.equal(run("reorderHandCard('you',player('you').hand[0],player('you').hand[2])"),true);
  assert.deepEqual(Array.from(p.hand),[cards[1],cards[2],cards[0],...cards.slice(3)]);
  assert.equal(p.attackedThisTurn,false);
  assert.equal(game.turn,'codex');
});
