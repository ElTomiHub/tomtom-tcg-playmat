const vm = require('node:vm');
const {createEngineRunner,loadFixture}=require('../tests/integration-harness.cjs');
require('../assets/starter-library.js');

// Public test profile. 56 observed slots plus four explicitly modeled flex slots.
const hisui={name:'Hisui Legends (proxy)',id:'hisui-reconstruction',decklist:`Pokémon: 18
3 Hisuian Growlithe S10A 32
3 Hisuian Arcanine SV5A 42
3 Hisuian Qwilfish S9A 47
3 Hisuian Overqwil S9A 48
3 Hisuian Zorua S10A 29
3 Hisuian Zoroark S10A 30

Trainer: 38
4 Lillie's Determination M1L 86
2 Zisu S10D 79
3 Iscan S10A 85
4 Great Ball WCS23 18
2 Perrin SV5A 92
4 Leftovers SV2A 160
2 Arezu S10A 86
4 Evolution Incense SGG 10
4 Gapejaw Bog S12 125
4 Ultra Ball M2A 216
2 Boss's Command S2 106
3 Switch M6A 103

Energy: 4
4 Reversal Energy SV2P 71`};
const {decks,cards}=globalThis.PLAYMAT_STARTER_LIBRARY;
const find=name=>decks.find(d=>d.name===name);
const phase2a={
  H:hisui,Z:find('Rafa Psy Zoo'),D:{...find('4 Seasons Djin'),decklist:find('4 Seasons Djin').decklist.replace('PR-SV 247','SVP 247')},I:loadFixture().decks.human,P:loadFixture().decks.ai
};
const synced=require('../tests/fixtures/yami-decks.json');
const profiles={...phase2a,...synced,D:{...synced.D,decklist:synced.D.decklist.replace('PR-SV 247','SVP 247')}};
const key=c=>[c.setCode,c.cardNumber].join(' ').toUpperCase();
const r=createEngineRunner(loadFixture());
const pool=[...cards,...loadFixture().cards,...vm.runInContext('[...VERIFIED_NEW_PRINT_DETAILS,...VERIFIED_HISUI_ELECTRIC_N_PRINTS,...registeredCards]',r.context)];
const catalog=new Map();
for(const c of pool)if(c.meta&&!catalog.has(key(c)))catalog.set(key(c),c);
function fixture(pair,legacy=false){
  const [human,ai]=[...pair].map(id=>(legacy?phase2a:profiles)[id]);
  if(!human||!ai)throw Error('Expected two deck codes H, Z, D, I or P');
  const rows=[human,ai].flatMap(deck=>deck.decklist.split(/\r?\n/)).filter(s=>/^\d+ /.test(s));
  const prints=new Set(rows.map(s=>s.trim().split(/\s+/).slice(-2).join(' ').toUpperCase()));
  return {decks:{human,ai},cards:[...prints].map(k=>{
    if(!catalog.has(k))throw Error('Missing '+k);
    return catalog.get(k);
  })};
}
module.exports={fixture,profiles,phase2a,catalog,key};
