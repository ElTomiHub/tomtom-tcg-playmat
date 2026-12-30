const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createEngineRunner, loadFixture } = require('./integration-harness.cjs');

const starterSource = fs.readFileSync(path.join(__dirname,'..','assets','starter-library.js'),'utf8');
function read(r,code,data={}) { Object.assign(r.context,data); return vm.runInContext(code,r.context); }
const plain = value => JSON.parse(JSON.stringify(value));

test('every print of the three cards becomes the chosen one, and nothing else changes',()=>{
  const r = createEngineRunner(loadFixture(),1,{singlePrints:true});
  const swap = decklist => read(r,'singlePrintDecklist(decklist)',{decklist});
  assert.equal(swap("Trainer: 9\n2 Boss's Orders MEG 114\n3 Professor's Research S8A 29\n1 Judge POR 76\n3 Professor Sada's Vitality SV4K 85"),
    "Trainer: 9\n2 Boss's Command MC 760\n3 Professor's Research S8A 29\n1 Judge SV9a 83\n3 Professor Sada's Vitality SV4K 85");
  assert.equal(swap("2 Judge SV4a 342\n1 Iono SV2D 96\n1 Judge SV9a 83"),"3 Judge SV9a 83\n1 Iono SV2D 96");
  const kept = "2 Judge SV9a 83\r\n2 Boss's Command MC 760";
  assert.equal(swap(kept),kept);
  assert.equal(swap(swap("4 Boss's Command S2 106")),"4 Boss's Command MC 760");
});

test('the starter decks and the card library hold only the chosen prints, and every deck keeps its size and its plan',()=>{
  const before = vm.createContext({}); before.globalThis = before; vm.runInContext(starterSource,before);
  const r = createEngineRunner(loadFixture(),1,{starterSource,singlePrints:true});
  const old = plain(before.PLAYMAT_STARTER_LIBRARY.decks);
  const decks = plain(read(r,'defaultRegisteredDecks()'));
  assert.equal(decks.length,old.length);
  decks.forEach((deck,index)=>{
    const count = list => read(r,'parseDeck(list).cards.length',{list});
    assert.equal(count(deck.decklist),count(old[index].decklist),deck.name);
    assert.doesNotMatch(deck.decklist,/Boss's Orders|S2 106|SV4A 342|MEG 114|POR 76/i,deck.name);
    const status = value => read(r,'deckStrategyStatus(value,parseDeck(value.decklist))',{value});
    assert.equal(status(deck),status(old[index]),deck.name);
  });
  const prints = plain(read(r,`(()=>{registeredDecks=loadRegisteredDecks();return loadRegisteredCards()})()`))
    .filter(card=>/^(boss's (command|orders)|professor's research|judge)$/i.test(card.name));
  assert.deepEqual(prints.map(card=>card.id).sort(),['print:MC:760','print:S8A:29','print:SV9A:83']);
  for (const card of prints) assert.equal(read(r,'cardImplementationState(card).key',{card}),'implemented',card.name);
});

test('saved decks and cards are rewritten once, with the notes, regulation and strategy kept',()=>{
  const r = createEngineRunner(loadFixture(),1,{starterSource,singlePrints:true});
  const deck = {id:'custom-1',name:'Mine',category:'Toma',format:'Expanded',notes:'My note',decklist:"2 Boss's Command S2 106\n2 Judge SV4a 342\n56 Water Energy MEE 3",
    strategyBaseline:JSON.stringify([["print:MEE:3:water energy",56],["print:S2:106:boss s command",2],["print:SV4A:342:judge",2]])};
  const other = {id:'custom-2',name:'Other',decklist:'60 Water Energy MEE 3'};
  const card = (name,setCode,cardNumber)=>({id:`print:${setCode}:${cardNumber}`,name,setCode,cardNumber,meta:null});
  read(r,`localStorage.setItem(DECK_STORAGE_KEY,JSON.stringify(decks));localStorage.setItem(CARD_STORAGE_KEY,JSON.stringify(cards));loadRegisteredDecks()`,
    {decks:[deck,other],cards:[card('Judge','SV4A','342'),card("Boss's Orders",'PAL','172'),card('Judge','SV9A','83'),card('Iono','SV2D','96')]});
  const saved = JSON.parse(read(r,'localStorage.getItem(DECK_STORAGE_KEY)'));
  assert.deepEqual(saved[1],other);
  assert.equal(saved[0].notes,'My note');
  assert.equal(saved[0].format,'Expanded');
  assert.equal(saved[0].decklist,"2 Boss's Command MC 760\n2 Judge SV9a 83\n56 Water Energy MEE 3");
  assert.equal(read(r,'deckStrategyComposition(parseDeck(list).cards)',{list:saved[0].decklist}),saved[0].strategyBaseline);
  assert.deepEqual(JSON.parse(read(r,'localStorage.getItem(CARD_STORAGE_KEY)')).map(item=>item.id),['print:SV9A:83','print:SV2D:96']);
  const text = read(r,'localStorage.getItem(DECK_STORAGE_KEY)');
  read(r,'loadRegisteredDecks()');
  assert.equal(read(r,'localStorage.getItem(DECK_STORAGE_KEY)'),text);
});

test('a match left unfinished before the change can still be resumed',()=>{
  const fixture = loadFixture(), key = 'codexPokemonPlaymat.unfinishedMatch.v1';
  const earlier = createEngineRunner(fixture,5);
  earlier.api.setup(fixture,earlier.random,earlier.choose,()=>true);
  earlier.api.setLocalAi(false);
  assert.equal(earlier.api.saveMatch(),true);
  const raw = earlier.context.localStorage.getItem(key);
  assert.match(raw,/Judge/);
  const now = createEngineRunner(fixture,5,{singlePrints:true});
  now.api.restoreBackup(earlier.api.backup());
  assert.match(plain(now.api.backup()).data.decks.map(deck=>deck.decklist).join(),/Judge SV9a 83/);
  now.context.localStorage.setItem(key,raw);
  assert.equal(now.api.resumeMatch(),true);
  assert.deepEqual(plain(now.api.state().players),plain(earlier.api.state().players));
  assert.equal(now.api.saveMatch(),true);
});
