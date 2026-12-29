const assert = require('node:assert/strict');
const {test} = require('node:test');
const sync = require('../assets/pokedex-sync.js');
globalThis.deletePokedexCard = sync.deletePokedexCard;
const {holoKind,holoSuggestions,moveToBinder,undoMove,plainPokemonName,exName} = require('../assets/pokedex.js');

const card = (id,pokemonId,variant,name = '') => ({id,pokemonId,pokemonKey:String(pokemonId),name,variant,set:'SV2a',number:'1'});
const collection = () => ({
  cards:[card('a',6,'normal'),card('b',6,'holo'),card('c',25,'holo'),card('d',6,'normal')],
  binder:[{id:'e',name:'Salamence ex',variant:'holo',tags:['30 Collection']},{id:'f',name:'Lillie',variant:'holo'}],
  preferences:[{id:'featured:6',cardId:'a'}]
});
let count = 0;
const newId = () => 'new:'+ ++count;

test('names are read as printed',()=>{
  for (const name of ['Salamence ex','サーナイトex','Pikachu VMAX','Mewtwo-GX']) assert.equal(exName(name),true,name);
  for (const name of ['Toxtricity','Metapod','Dedenne','Eevee']) assert.equal(exName(name),false,name);
  assert.equal(plainPokemonName('Team Rocket’s Mewtwo ex'),'Mewtwo');
  assert.equal(plainPokemonName('ナンジャモのカイデン'),'カイデン');
  assert.equal(plainPokemonName('Mega Rayquaza ex'),'Rayquaza');
  assert.equal(holoKind({name:"Iono's Wattrel",variant:'holo'}),'Trainer’s Pokémon');
  assert.equal(holoKind({name:"Boss's Orders",variant:'holo'},false),'Trainers & Energy');
});
test('only shiny extras and ex cards are proposed',()=>{
  assert.deepEqual(holoSuggestions(collection()).map(row=>row.card.id),['e','b']);
});
test('moving and undoing never loses a card, also through a sync',()=>{
  const start = collection(), picks = holoSuggestions(start);
  const {next,moved} = moveToBinder(start,picks,'holo',newId);
  assert.equal(next.cards.length+next.binder.length,6);
  assert.deepEqual(next.binder.filter(row=>row.shelf==='holo').map(row=>row.variant),['holo','holo']);
  assert.deepEqual(next.binder.find(row=>row.id==='e').tags,['30 Collection']);
  const synced = sync.mergePokedexCollections(start,next,{cards:[],binder:['e'],preferences:[]});
  assert.deepEqual([synced.cards.length,synced.binder.length],[3,3]);
  const back = undoMove(next,moved,'holo',newId);
  assert.deepEqual([back.cards.length,back.binder.length],[4,2]);
  assert.equal(back.binder.some(row=>row.shelf),false);
  const merged = sync.mergePokedexCollections(synced,back,{cards:[],binder:['e'],preferences:[]});
  assert.deepEqual([merged.cards.length,merged.binder.length],[4,2]);
});
