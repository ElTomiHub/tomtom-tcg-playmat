const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const {createEngineRunner} = require('./integration-harness.cjs');
const {catalog,fixture} = require('../scripts/yami-profiles.cjs');

function hisui() {
  const f = fixture('HH');
  const old = f.decks.ai;
  f.decks.ai = {...old,id:'hisui-pad',decklist:old.decklist.replace('4 Evolution Incense SGG 10','4 Poké Pad M3 103')};
  f.cards.push(catalog.get('M3 103'));
  const r = createEngineRunner(f,12);
  const run = code=>vm.runInContext(code,r.context);
  r.api.setup(f,r.random,r.choose,null,{yamiDifficulty:'master',yamiStyle:'balanced'});
  run(`
    for(const c of registeredCards)c.id=cardCatalogKey(c);
    registeredDecks[1].strategyBaseline=deckStrategyComposition(parseDeck(registeredDecks[0].decklist).cards);
    controlSide='codex'; scheduleLocalAiTurn=()=>{}; render=()=>{};
  `);
  const game = r.api.state(), p = game.players.codex;
  let id = 0;
  function make(name) {
    const card = f.cards.find(c=>c.name===name);
    assert.ok(card,name);
    return {...structuredClone(card),id:'hisui-'+id++,enteredTurn:1,energy:[],tools:[],conditions:[],evolutionStack:[],damage:0};
  }
  Object.assign(game,{phase:'play',turn:'codex',turnNumber:5,firstTurn:false,stadium:null});
  Object.assign(p,{turnsTaken:2,hand:[make('Poké Pad')],active:make('Hisuian Growlithe'),
    bench:[make('Hisuian Zorua'),make('Hisuian Qwilfish')],supporterPlayedThisTurn:true});
  game.players.you.active=make('Hisuian Arcanine');
  return {r,run,p,make};
}

test('Hisui Legends with four Poké Pads is reviewed and a later quantity edit is still flagged',()=>{
  const {run}=hisui();
  const status=()=>run('deckStrategyStatus(registeredDecks[1],parseDeck(registeredDecks[1].decklist))');
  assert.equal(run('stageTwoAiProfile()'),'free_hisui');
  assert.equal(run('deckReadiness(registeredDecks[1]).playable'),true);
  assert.equal(status(),'active');
  run(`registeredDecks[1].strategyBaseline=deckStrategyBaseline(registeredDecks[1]);
    registeredDecks[1].decklist=registeredDecks[1].decklist.replace('4 Poké Pad','3 Poké Pad').replace('2 Ultra Ball','3 Ultra Ball')`);
  assert.equal(status(),'modified');
});

test('Poké Pad gets a backup Basic when alone and a ready Hisuian Arcanine with a safe Bench',async()=>{
  for(const empty of [true,false]){
    const {p,r,make,run}=hisui();
    if(empty)p.bench=[];
    p.deck=[make('Hisuian Arcanine'),make('Hisuian Qwilfish'),make('Iscan')];
    assert.equal(r.api.aiAction().card?.name,'Poké Pad');
    await run('runLocalAiStep()');
    assert.deepEqual(Array.from(p.hand,c=>c.name),[empty?'Hisuian Qwilfish':'Hisuian Arcanine']);
  }
});

test('Hisui holds Poké Pad when there is no useful target or only the last draw remains',()=>{
  for(const names of [['Iscan','Switch'],['Hisuian Arcanine'],['Hisuian Qwilfish']]){
    const {p,r,make}=hisui();
    if(names[0]==='Hisuian Qwilfish')p.bench=[];
    p.deck=names.map(make);
    assert.notEqual(r.api.aiAction().card?.name,'Poké Pad',names.join(', '));
  }
});
