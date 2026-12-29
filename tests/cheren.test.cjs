const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createEngineRunner, loadFixture } = require('./integration-harness.cjs');

const saved = {
  id: 'me02.5-258', tcgdexId: 'me02.5-258', name: 'Cheren', setCode: 'ASC', cardNumber: '258',
  language: 'en', categoryHint: 'Trainer', implementationStatus: 'registered',
  meta: { source: 'TCGdex', language: 'en', category: 'Trainer', trainerType: 'Supporter',
    effect: 'Draw 3 cards.', attacks: [], abilities: [], rules: [] }
};

test('Cheren ASC 258 upgrades the saved TCGdex record without rewriting its text', async () => {
  const { api } = createEngineRunner(loadFixture());
  api.loadSavedLibrary([saved]);
  await api.checkLibrary();
  const card = api.libraryAudit().find(c => c.id === saved.id);
  assert.equal(card.status, 'implemented');
  assert.equal(card.meta.effect, saved.meta.effect);
  assert.equal(card.meta.source, 'TCGdex');
  assert.equal(api.supporterStatus(card).handler, 'draw_cards');
  const withMeta = fields => ({ meta: { ...card.meta, ...fields } });
  for (const change of [
    { name: 'Cheren!' }, { setCode: 'SVI' }, { cardNumber: '259' }, { language: 'ja' },
    { tcgdexId: 'me02.5-259' }, withMeta({ trainerType: 'Item' }), withMeta({ effect: 'Draw 3 cards' }),
    withMeta({ effect: 'Draw 2 cards.' }), withMeta({ effect: 'Draw 3 cards. Then discard a card.' }),
    withMeta({ rules: ['Extra rule'] })
  ]) assert.equal(api.supporterStatus({ ...card, ...change }).handler, null, JSON.stringify(change));
});

function match(side = 'you') {
  const fixture = loadFixture(), runner = createEngineRunner(fixture, 43);
  const { api } = runner;
  api.setup(fixture, runner.random, runner.choose);
  api.setLocalAi(side === 'codex');
  const game = api.state(), owner = game.players[side];
  game.turn = side;
  owner.turnsTaken = 1;
  owner.deck.push(...owner.hand);
  const card = structuredClone(saved);
  owner.hand = [card];
  return { api, game, owner, card };
}

for (const side of ['you', 'codex']) {
  test('Cheren draws the top three cards and spends one Supporter for ' + side, async () => {
    const { api, game, owner, card } = match(side);
    const expected = Array.from(owner.deck.slice(-3).reverse(), c => c.id);
    if (side === 'codex') await api.aiStep();
    else await api.playCard(side, card.id);
    assert.deepEqual(owner.hand.map(c => c.id), expected);
    assert.ok(owner.discard.includes(card));
    assert.ok(owner.supporterPlayedThisTurn);
    assert.ok(game.log.some(entry => entry.message.includes('Resolved Cheren: draw 3 cards.')));
    assert.equal(game.turn, side);
  });
}

test('Cheren draws only the remaining cards from a short deck', async () => {
  const { api, game, owner, card } = match();
  owner.discard.push(...owner.deck.splice(2));
  await api.playCard('you', card.id);
  assert.equal(owner.hand.length, 2);
  assert.equal(owner.deck.length, 0);
  assert.equal(game.phase, 'play');
  assert.ok(game.log.some(entry => entry.message.includes('Resolved Cheren: draw 2 cards.')));
});

test('illegal Cheren plays leave the hand, deck, discard and Supporter allowance unchanged', async () => {
  for (const setup of [
    ({ owner }) => owner.discard.push(...owner.deck.splice(0)),
    ({ owner }) => owner.supporterPlayedThisTurn = true,
    ({ game, owner }) => { game.firstPlayer = 'you'; owner.turnsTaken = 0; },
    ({ card }) => card.meta.effect = 'Draw 3 cards!'
  ]) {
    const state = match();
    setup(state);
    const before = JSON.stringify(state.owner);
    await state.api.playCard('you', state.card.id);
    assert.equal(JSON.stringify(state.api.state().players.you), before, String(setup));
  }
});
