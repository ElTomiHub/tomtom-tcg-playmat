const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function layer(cards = [], decks = []) {
  const context = vm.createContext({registeredCards:cards.map(name => ({name})), registeredDecks:decks.map(name => ({name})),
    document:{documentElement:{dataset:{hubUi:'2'}}, getElementById:() => ({}), body:null}});
  context.window = context;
  vm.runInContext(read('assets/japanese-names.js'), context); vm.runInContext(read('assets/japanese.js'), context);
  const plain = (text, options = {card:true}) => context.hubJapanese.translate(text, options).replace(/<rt>.*?<\/rt>|<[^>]+>/g, '');
  return {...context.hubJapanese, plain, context};
}

test('key words are replaced and the rest of the sentence stays in English', () => {
  const {plain, translate} = layer(['Energy Search', 'Dratini', 'Lightning Energy'], ['Peter Dragonite']);
  assert.equal(plain('Search your deck for a Basic Energy card and put it into your hand.'), 'Search your 山札 for a 基本エネルギー and put it into your 手札.');
  assert.equal(plain('Switch your Active Pokémon with 1 of your Benched Pokémon.'), 'Switch your バトルポケモン with 1 of your ベンチポケモン.');
  assert.match(translate('Your hand', {card:true}), /<ruby>手札<rt>てふだ<\/rt><\/ruby>/);
});
test('names of cards and decks are not cut into words', () => {
  const {plain} = layer(['Energy Search', 'Energy Switch', 'Dratini'], ['Peter Dragonite', 'Pokémon Energy Club']);
  assert.equal(plain('Play Energy Search'), 'Play Energy Search');
  assert.equal(plain('Peter Dragonite vs Pokémon Energy Club'), 'Peter Dragonite vs Pokémon Energy Club');
  assert.equal(plain('Attached Lightning Energy to Dratini.'), 'Attached Lightning エネルギー to ミニリュウ.');
});
test('a deck list in the menus is not the draw pile', () => {
  const {plain} = layer();
  assert.equal(plain('Choose your deck', {card:false}), 'Choose your deck');
  assert.equal(plain('Your deck'), 'Your 山札');
});
test('attack names are replaced where they are used as names', () => {
  const {plain} = layer(['Dratini']);
  assert.equal(plain('Thunderous Edge'), 'サンダーエッジ');
  assert.equal(plain('Dratini took 60 damage from Chain Bolt.'), 'ミニリュウ took 60 ダメージ from チェインボルト.');
  assert.equal(plain('Psychic', {card:false}), 'Psychic');
  assert.equal(plain('Dratini · Evolution Guidance'), 'ミニリュウ · しんかのみちびき');
  assert.equal(plain('Used Evolution Guidance to reveal Dratini.'), 'Used しんかのみちびき to reveal ミニリュウ.');
  assert.equal(plain('Evolution', {card:true, heading:true}), '進化');
  assert.equal(plain('I can Knock Out Dratini.'), 'I can きぜつ ミニリュウ.');
});
test('text from cards is escaped', () => {
  assert.doesNotMatch(layer().translate('<img src=x> Energy', {card:true}), /<img/);
});
test('every attack, Ability and Pokémon of the starter library has a Japanese name', () => {
  const context = vm.createContext({}); vm.runInContext(read('assets/starter-library.js'), context);
  const {context:page} = layer(); const names = page.HUB_JAPANESE_NAMES, missing = new Set();
  const species = new Set(Object.keys(names.pokemon));
  for (const card of context.PLAYMAT_STARTER_LIBRARY.cards) {
    if (card.meta?.category !== 'Pokemon') continue;
    if (!species.has(card.name)) missing.add(card.name);
    for (const attack of card.meta.attacks || []) if (!names.attacks[attack.name]) missing.add(attack.name);
    for (const ability of card.meta.abilities || []) if (!names.abilities[ability.name]) missing.add(ability.name);
  }
  assert.deepEqual([...missing], []);
});
