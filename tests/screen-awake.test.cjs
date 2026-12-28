const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createEngineRunner, loadFixture } = require('./integration-harness.cjs');

test('a phone keeps its screen on for both players, until the match ends', () => {
  const fixture = loadFixture(), r = createEngineRunner(fixture, 455);
  r.api.setup(fixture, r.random, r.choose, () => true); r.api.setLocalAi(false);
  const game = r.api.state();
  r.context.window.matchMedia = () => ({matches:true});
  r.context.document.hidden = false; r.context.document.getElementById('matchLayout').classList.remove('app-hidden');
  game.phase = 'play';
  for (const turn of ['you','codex']) { game.turn = turn; assert.equal(r.context.shouldKeepScreenOn(), true); }
  game.phase = 'finished';
  assert.equal(r.context.shouldKeepScreenOn(), false);
});
