const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const {createEngineRunner,loadFixture} = require('./integration-harness.cjs');

test('a deck is placed before or after another one, and hidden decks keep their place',()=>{
  const runner=createEngineRunner(loadFixture(),15), run=code=>JSON.parse(vm.runInContext('JSON.stringify('+code+')',runner.context));
  vm.runInContext("registeredDecks=['a','b','c','d'].map(id=>({id,name:id,decklist:'',category:'Toma'}))",runner.context);
  const order=()=>run('decksInManagerOrder().map(deck=>deck.id)');
  assert.equal(run("placeLibraryDeck('a',{before:'d'})"),true); assert.deepEqual(order(),['b','c','a','d']);
  assert.equal(run("placeLibraryDeck('b',{after:'d'})"),true); assert.deepEqual(order(),['c','a','d','b']);
  assert.equal(run("placeLibraryDeck('c',{before:'missing'})"),false); assert.deepEqual(order(),['c','a','d','b']);
});
