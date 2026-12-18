// Screenshot scenes (?shot=title|table|victory|defeat). Each scene is built
// by dealing a real game through the engine and then arranging a believable
// mid-duel position with the engine's own card objects — the renderer draws
// exactly what a player would see, nothing is composited.

import { CARD_BY_ID } from './cards.js';
import { createGame, nextUid } from './engine.js';

function spirit(id, opts = {}) {
  const def = CARD_BY_ID[id];
  return {
    uid: nextUid(), id,
    atk: opts.atk ?? def.atk,
    hp: opts.hp ?? def.hp,
    maxHp: opts.maxHp ?? def.hp,
    canAttack: opts.canAttack ?? true,
    justPlayed: false,
  };
}

function handOf(ids) {
  return ids.map((id) => ({ uid: nextUid(), id }));
}

// A tense turn-6 position: both boards developed, a Guard on each side, one
// lantern lit per duelist, the player holding a Storm pair that rings
// Resonance, health and energy mid-game.
export function tableScene(seed = 7) {
  const state = createGame(seed, 'brisk');
  state.turn = 6;
  state.active = 'player';

  state.player.hp = 22;
  state.player.maxEnergy = 6;
  state.player.energy = 5;
  state.player.deck = state.player.deck.slice(0, 17);
  state.player.board = [
    spirit('moon-warden', { hp: 4 }),
    spirit('sun-lancer'),
    spirit('root-sprout', { atk: 2, hp: 3, maxHp: 3 }),
    spirit('storm-eel'),
  ];
  state.player.lanterns = [{ uid: nextUid(), id: 'sun-lantern' }];
  state.player.hand = handOf([
    'storm-bolt', 'storm-rider', 'moon-fox', 'sun-flare', 'root-renewal',
  ]);
  state.player.suitsThisTurn = { storm: 1 };
  state.player.resonatedThisTurn = {};

  state.keeper.hp = 19;
  state.keeper.maxEnergy = 6;
  state.keeper.energy = 0;
  state.keeper.deck = state.keeper.deck.slice(0, 16);
  state.keeper.board = [
    spirit('root-turtle', { hp: 5 }),
    spirit('moon-fox', { hp: 3 }),
    spirit('sun-bulwark', { hp: 6 }),
  ];
  state.keeper.lanterns = [{ uid: nextUid(), id: 'storm-lantern' }];
  state.keeper.hand = handOf(['sun-phoenix', 'moon-omen', 'storm-surge', 'root-stag']);

  state.stats = { damageDealt: 11, cardsPlayed: 9, bestChain: 2, resonances: 2 };
  return state;
}

export function victoryScene(seed = 7) {
  const state = tableScene(seed);
  state.turn = 9;
  state.keeper.hp = 0;
  state.player.hp = 14;
  state.winner = 'player';
  state.stats = { damageDealt: 34, cardsPlayed: 17, bestChain: 3, resonances: 4 };
  return state;
}

export function defeatScene(seed = 7) {
  const state = tableScene(seed);
  state.turn = 11;
  state.player.hp = 0;
  state.keeper.hp = 9;
  state.winner = 'keeper';
  state.stats = { damageDealt: 23, cardsPlayed: 19, bestChain: 2, resonances: 3 };
  return state;
}
