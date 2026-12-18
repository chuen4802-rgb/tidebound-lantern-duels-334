// Headless self test: the Keeper AI plays both sides through the real engine
// until someone falls, asserting rule invariants after every action.
// Run: node tests/engine-selftest.mjs

import assert from 'node:assert';
import {
  attack, createGame, endTurn, playCard, MAX_BOARD, MAX_HAND,
} from '../game/src/engine.js';
import { nextAiStep } from '../game/src/ai.js';
import { buildDeckIds } from '../game/src/cards.js';

assert.equal(buildDeckIds().length, 30, 'deck is 30 cards');

function checkInvariants(state) {
  for (const side of ['player', 'keeper']) {
    const s = state[side];
    assert.ok(s.board.length <= MAX_BOARD, `${side} board within cap`);
    assert.ok(s.hand.length <= MAX_HAND, `${side} hand within cap`);
    assert.ok(s.energy >= -0 && s.maxEnergy <= 10, `${side} energy sane`);
    assert.ok(s.hp <= s.maxHp, `${side} hp not above max`);
    for (const m of s.board) assert.ok(m.hp > 0, 'no dead spirits linger');
    const total = s.deck.length + s.hand.length + s.board.length + s.lanterns.length;
    assert.ok(total <= 30, `${side} never gains cards from nowhere (${total})`);
  }
}

let resonances = 0;
for (const [seed, difficulty] of [[1, 'calm'], [7, 'brisk'], [42, 'tempest'], [99, 'brisk']]) {
  const state = createGame(seed, difficulty);
  assert.equal(state.player.hand.length, 4, 'player opens with 4');
  assert.equal(state.keeper.hand.length, 5, 'keeper opens with 5 (second player)');
  let actions = 0;
  while (!state.winner && actions < 4000) {
    const side = state.active;
    const step = nextAiStep(state, side);
    let events;
    if (!step) {
      events = [];
      endTurn(state, events);
    } else if (step.do === 'play') {
      events = playCard(state, side, step.handIndex, step.target);
      assert.ok(events.length > 0, 'AI play actually resolves');
    } else {
      events = attack(state, side, step.uid, step.target);
      assert.ok(!events.some((e) => e.kind === 'blocked'), 'AI never attacks through Guard');
    }
    resonances += events.filter((e) => e.kind === 'resonance').length;
    checkInvariants(state);
    actions++;
  }
  assert.ok(state.winner, `seed ${seed} ${difficulty} reaches a winner`);
  assert.ok(state.turn < 60, `seed ${seed} finishes in ${state.turn} turns`);
  console.log(`seed ${seed} ${difficulty}: winner=${state.winner} turns=${state.turn} ` +
    `hp=${state.player.hp}/${state.keeper.hp} actions=${actions}`);
}
assert.ok(resonances > 0, 'Resonance fires in real games');
console.log(`OK — all invariants held; ${resonances} resonances rung across 4 duels.`);
