const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const {createEngineRunner,loadFixture} = require('./integration-harness.cjs');

test('deck notes are saved apart from the card list and kept when the deck is edited',()=>{
  const fixture=loadFixture(), runner=createEngineRunner(fixture,15);
  runner.api.setup(fixture,runner.random,runner.choose,()=>true);
  const run=code=>vm.runInContext(code,runner.context), id=fixture.decks.ai.id;
  run('for (const card of registeredCards) card.id = cardCatalogKey(card)');
  runner.context.loadDeckIntoBuilder(id);
  runner.document.getElementById('deckNotesInput').value='Keep Boss for the Bench.';
  run('editDeckNotes(); storeDeckNotes()');
  const saved=()=>runner.api.backup().data.decks.find(deck=>deck.id===id);
  assert.equal(saved().notes,'Keep Boss for the Bench.');
  runner.context.saveDeckBuilder();
  assert.equal(saved().notes,'Keep Boss for the Bench.');
  runner.document.getElementById('deckNotesInput').value='  ';
  run('editDeckNotes(); storeDeckNotes()');
  assert.equal(saved().notes,undefined);
});

test('a note on a starter deck does not freeze that deck',()=>{
  const runner=createEngineRunner(loadFixture(),15), run=code=>vm.runInContext(code,runner.context);
  assert.equal(run(`(()=>{
    const starter=defaultRegisteredDecks()[0], saved=readSavedDecks;
    readSavedDecks=()=>[{...starter,name:'Old name',notes:'My note',notesOnly:true}];
    const deck=loadRegisteredDecks()[0]; readSavedDecks=saved;
    return deck.name===starter.name && deck.notes==='My note';
  })()`),true);
});
