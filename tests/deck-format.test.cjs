const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const {createEngineRunner,loadFixture} = require('./integration-harness.cjs');

test('regulation is chosen by Toma, or Expanded when an older Pokémon leaves no doubt',()=>{
  const runner=createEngineRunner(loadFixture(),15), run=code=>vm.runInContext(code,runner.context);
  for (const code of ['S12A','SV4A','SV2D','PAF','SVI','XY','SM11']) assert.equal(run(`printedBeforeStandard({setCode:'${code}'})`),true,code);
  for (const code of ['SV5K','SV8A','SV10','SV11W','SVHK','SVLS','M2A','MC','MEE','SVP','SVK','SVM','TWM','ASC','PR-SV','']) assert.equal(run(`printedBeforeStandard({setCode:'${code}'})`),false,code);
  const old='Pokémon: 1\\n1 Dragonite S12 72', recent='Pokémon: 1\\n1 Pikachu SV9 80';
  assert.equal(run(`deckFormat({decklist:'${old}'})`),'Expanded');
  assert.equal(run(`deckFormat({decklist:'${old}',format:'Standard'})`),'Standard');
  assert.equal(run(`deckFormat({decklist:'${recent}'})`),'');
});

test('regulation is saved with the deck, synced, and does not freeze a starter deck',()=>{
  const fixture=loadFixture(), runner=createEngineRunner(fixture,15);
  runner.api.setup(fixture,runner.random,runner.choose,()=>true);
  const run=code=>vm.runInContext(code,runner.context), id=fixture.decks.ai.id, field=runner.document.getElementById('deckBuilderFormat');
  run('for (const card of registeredCards) card.id = cardCatalogKey(card)');
  runner.context.loadDeckIntoBuilder(id);
  field.value='Standard'; runner.context.saveDeckBuilder();
  const saved=()=>runner.api.backup().data.decks.find(deck=>deck.id===id);
  assert.equal(saved().format,'Standard');
  field.value=''; runner.context.saveDeckBuilder();
  assert.equal(saved().format,undefined);
  assert.equal(run(`(()=>{
    const starter=defaultRegisteredDecks()[0], saved=readSavedDecks;
    readSavedDecks=()=>[{...starter,name:'Old name',format:'Standard',notesOnly:true}];
    const deck=loadRegisteredDecks()[0]; readSavedDecks=saved;
    return deck.name===starter.name && deck.format==='Standard';
  })()`),true);
});

test('the limits for saved decks are defined before the saved decks are read',()=>{
  const page=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
  for (const name of ['MAX_DECK_NOTES','DECK_FORMATS']) assert.ok(page.indexOf(`const ${name} =`)<page.indexOf('let registeredDecks = loadRegisteredDecks()'),name);
});
