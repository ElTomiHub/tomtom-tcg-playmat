const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createEngineRunner, loadFixture } = require('./integration-harness.cjs');

function ready() {
  const fixture = loadFixture(), r = createEngineRunner(fixture, 455);
  r.api.setup(fixture, r.random, r.choose, () => true); r.api.setLocalAi(false); r.api.clearVisuals();
  const game = r.api.state(); game.phase = 'play';
  return {r, you:game.players.you.active, yami:game.players.codex.active};
}

test('an attack without damage has nothing to hit; one with damage aims at its target', () => {
  const {r, you, yami} = ready();
  const show = (attack, info) => { r.api.clearVisuals(); r.context.queueAttackVisualEffect('you', you, attack, yami, false, info); return r.api.visualState().active; };
  const search = show({name:'Call for Family', effect:'Search your deck for a Basic Pokémon.'}, {damage:0, type:'search_basic_pokemon_to_bench'});
  assert.equal(search.targetId, null); assert.equal(search.point, null); assert.equal(search.effectType, 'search_basic_pokemon_to_bench');
  assert.equal(show({name:'Hit', effect:''}, {damage:30, type:'none'}).targetId, yami.id);
});

test('a Special Condition is shown only on the real board and during a move', () => {
  const {r, yami} = ready(), queued = () => [r.api.visualState().active, ...r.api.visualState().queued].filter(effect => effect?.kind === 'condition').length;
  r.context.applyPokemonCondition(yami, {type:'asleep'});
  assert.equal(queued(), 0);
  const batch = r.context.beginPlaymatEffectBatch();
  r.context.applyPokemonCondition({...yami, conditions:[]}, {type:'confused'});
  r.context.applyPokemonCondition(yami, {type:'confused'});
  r.context.settlePlaymatEffectBatch(batch, true);
  assert.equal(queued(), 1);
});
