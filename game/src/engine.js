// Rules engine for Tidebound: Lantern Duels. Pure state machine, no DOM:
// the same module drives the browser game, the screenshot scenes and the
// headless AI-vs-AI self test. Every mutating call returns a list of events
// ({kind, side, text, uid, amount}) that the renderer turns into floating
// numbers, log lines and sound, so rules and presentation never entangle.

import { CARD_BY_ID, buildDeckIds } from './cards.js';

export const MAX_BOARD = 6;
export const MAX_HAND = 9;
export const MAX_ENERGY = 10;
export const START_HP = 30;

// Deterministic RNG (mulberry32) so ?seed=N replays the same shuffle.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let uidCounter = 1;
export function nextUid() { return uidCounter++; }

function shuffled(ids, rng) {
  const deck = ids.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function makeSide(name, heroSuit, rng, hp) {
  return {
    name, heroSuit, hp, maxHp: hp,
    deck: shuffled(buildDeckIds(), rng),
    hand: [], board: [], lanterns: [],
    energy: 0, maxEnergy: 0, fatigue: 0,
    suitsThisTurn: {}, resonatedThisTurn: {},
  };
}

// difficulty: 'calm' | 'brisk' | 'tempest' — Keeper health and (in ai.js) wit.
export function createGame(seed = 1, difficulty = 'brisk') {
  uidCounter = 1;
  const rng = makeRng(seed);
  const keeperHp = difficulty === 'calm' ? 26 : difficulty === 'tempest' ? 34 : 30;
  const state = {
    seed, difficulty, rng, turn: 1, active: 'player', winner: null,
    player: makeSide('You', 'moon', rng, START_HP),
    keeper: makeSide('The Keeper', 'storm', rng, keeperHp),
    stats: { damageDealt: 0, cardsPlayed: 0, bestChain: 0, resonances: 0 },
    log: [],
  };
  // Opening hands: 4 each, the Keeper (going second) draws one extra. Both
  // hands are guaranteed a 1-cost card so turn one always has a real choice.
  for (let i = 0; i < 4; i++) { drawCard(state, 'player', []); drawCard(state, 'keeper', []); }
  drawCard(state, 'keeper', []);
  for (const side of ['player', 'keeper']) {
    const s = state[side];
    if (s.hand.some((c) => cardDef(c).cost <= 1)) continue;
    const deckIndex = s.deck.findIndex((id) => CARD_BY_ID[id].cost <= 1);
    if (deckIndex >= 0) {
      const [cheap] = s.deck.splice(deckIndex, 1);
      s.deck.push(s.hand[0].id);
      s.hand[0] = { uid: s.hand[0].uid, id: cheap };
    }
  }
  beginTurn(state, 'player', []);
  return state;
}

export function other(side) { return side === 'player' ? 'keeper' : 'player'; }

export function drawCard(state, side, events) {
  const s = state[side];
  if (s.deck.length === 0) {
    s.fatigue += 1;
    s.hp -= s.fatigue;
    events.push({ kind: 'fatigue', side, amount: s.fatigue,
      text: `${s.name} has no cards left — fatigue ${s.fatigue}!` });
    checkWinner(state, events);
    return null;
  }
  const id = s.deck.pop();
  if (s.hand.length >= MAX_HAND) {
    events.push({ kind: 'burn', side, text: `${s.name}'s hand is full — a card burns away.` });
    return null;
  }
  const card = { uid: nextUid(), id };
  s.hand.push(card);
  events.push({ kind: 'draw', side, uid: card.uid });
  return card;
}

export function beginTurn(state, side, events) {
  const s = state[side];
  state.active = side;
  s.maxEnergy = Math.min(MAX_ENERGY, s.maxEnergy + 1);
  s.energy = s.maxEnergy;
  s.suitsThisTurn = {};
  s.resonatedThisTurn = {};
  for (const m of s.board) m.canAttack = true;
  // Lanterns tick at the start of their owner's turn.
  for (const l of s.lanterns) {
    const def = CARD_BY_ID[l.id];
    if (def.aura.healTurn) {
      s.hp = Math.min(s.maxHp, s.hp + def.aura.healTurn);
      events.push({ kind: 'heal', side, amount: def.aura.healTurn, uid: l.uid,
        text: `${def.name} mends ${s.name} for ${def.aura.healTurn}.` });
    }
    if (def.aura.sparkDamage) {
      const foe = state[other(side)];
      foe.hp -= def.aura.sparkDamage;
      events.push({ kind: 'damage', side: other(side), amount: def.aura.sparkDamage, uid: l.uid,
        text: `${def.name} stings ${foe.name} for ${def.aura.sparkDamage}.` });
    }
  }
  if (state.turn > 1 || side !== 'player') drawCard(state, side, events);
  checkWinner(state, events);
}

export function endTurn(state, events) {
  if (state.winner) return;
  const next = other(state.active);
  if (next === 'player') state.turn += 1;
  events.push({ kind: 'turn', side: next, text: next === 'player' ? 'Your turn' : "The Keeper's turn" });
  beginTurn(state, next, events);
}

// Effective attack includes the Sun Lantern aura.
export function spiritAtk(state, side, m) {
  let atk = m.atk;
  for (const l of state[side].lanterns) atk += CARD_BY_ID[l.id].aura.atk || 0;
  return atk;
}

function spellBonus(state, side) {
  let bonus = 0;
  for (const l of state[side].lanterns) bonus += CARD_BY_ID[l.id].aura.spellDamage || 0;
  return bonus;
}

export function cardDef(card) { return CARD_BY_ID[card.id]; }

export function canPlay(state, side, handIndex) {
  if (state.winner || state.active !== side) return false;
  const s = state[side];
  const card = s.hand[handIndex];
  if (!card) return false;
  const def = cardDef(card);
  if (def.cost > s.energy) return false;
  if (def.type === 'spirit' && s.board.length >= MAX_BOARD) return false;
  if (def.type === 'lantern' && s.lanterns.length >= 3) return false;
  if (def.type === 'spell' && def.target === 'enemy' && state[other(side)].board.length === 0) return false;
  if (def.type === 'spell' && def.target === 'friendly' && s.board.length === 0) return false;
  return true;
}

// Legal targets for a targeted spell: list of {side, uid|null(hero)}.
export function spellTargets(state, side, def) {
  const foe = other(side);
  const out = [];
  if (def.target === 'any') {
    out.push({ side: foe, uid: null }, { side, uid: null });
    for (const m of state[foe].board) out.push({ side: foe, uid: m.uid });
    for (const m of state[side].board) out.push({ side, uid: m.uid });
  } else if (def.target === 'enemy') {
    for (const m of state[foe].board) out.push({ side: foe, uid: m.uid });
  } else if (def.target === 'friendly') {
    for (const m of state[side].board) out.push({ side, uid: m.uid });
  }
  return out;
}

function findSpirit(state, side, uid) {
  return state[side].board.find((m) => m.uid === uid) || null;
}

function damageSpirit(state, side, uid, amount, events, sourceName) {
  const m = findSpirit(state, side, uid);
  if (!m || amount <= 0) return;
  m.hp -= amount;
  events.push({ kind: 'damage', side, uid, amount,
    text: `${sourceName} hits ${cardDef(m).name} for ${amount}.` });
}

function damageHero(state, side, amount, events, sourceName, fromSide) {
  if (amount <= 0) return;
  state[side].hp -= amount;
  if (fromSide === 'player') state.stats.damageDealt += amount;
  events.push({ kind: 'damage', side, uid: null, amount,
    text: `${sourceName} hits ${state[side].name} for ${amount}.` });
}

function sweepDead(state, events) {
  for (const side of ['player', 'keeper']) {
    const s = state[side];
    const dead = s.board.filter((m) => m.hp <= 0);
    for (const m of dead) {
      events.push({ kind: 'death', side, uid: m.uid, text: `${cardDef(m).name} dissolves into the tide.` });
    }
    s.board = s.board.filter((m) => m.hp > 0);
  }
  checkWinner(state, events);
}

function checkWinner(state, events) {
  if (state.winner) return;
  const p = state.player.hp <= 0;
  const k = state.keeper.hp <= 0;
  if (p && k) state.winner = 'draw';
  else if (k) state.winner = 'player';
  else if (p) state.winner = 'keeper';
  if (state.winner) events.push({ kind: 'gameover', side: state.winner });
}

function applyEffect(state, side, effect, target, events, sourceName, isSpell) {
  const foe = other(side);
  const bonus = isSpell && effect.kind.startsWith('damage') ? spellBonus(state, side) : 0;
  switch (effect.kind) {
    case 'damage': {
      const amount = effect.amount + bonus;
      if (effect.target === 'enemyHero' || !target) damageHero(state, foe, amount, events, sourceName, side);
      else if (target.uid === null) damageHero(state, target.side, amount, events, sourceName, side);
      else damageSpirit(state, target.side, target.uid, amount, events, sourceName);
      break;
    }
    case 'damageAll': {
      const amount = effect.amount + bonus;
      for (const m of [...state[foe].board]) damageSpirit(state, foe, m.uid, amount, events, sourceName);
      break;
    }
    case 'draw':
      for (let i = 0; i < effect.amount; i++) drawCard(state, side, events);
      events.push({ kind: 'info', side, text: `${sourceName}: ${state[side].name} draws ${effect.amount}.` });
      break;
    case 'heal': {
      const s = state[side];
      const healed = Math.min(effect.amount, s.maxHp - s.hp);
      s.hp += healed;
      events.push({ kind: 'heal', side, amount: healed, text: `${sourceName} heals ${s.name} for ${healed}.` });
      break;
    }
    case 'buff': {
      const m = target && findSpirit(state, target.side, target.uid);
      if (m) {
        m.atk += effect.atk; m.hp += effect.hp; m.maxHp += effect.hp;
        events.push({ kind: 'buff', side: target.side, uid: m.uid,
          text: `${cardDef(m).name} grows +${effect.atk}/+${effect.hp}.` });
      }
      break;
    }
    case 'buffAll':
      for (const m of state[side].board) { m.atk += effect.atk; m.hp += effect.hp; m.maxHp += effect.hp; }
      events.push({ kind: 'buff', side, text: `${sourceName}: ${state[side].name}'s spirits gain +${effect.atk}/+${effect.hp}.` });
      break;
    case 'gainEnergy':
      state[side].energy += effect.amount;
      events.push({ kind: 'info', side, text: `${state[side].name} gains ${effect.amount} energy.` });
      break;
    default:
      break;
  }
}

// Resonance: the second card of a suit played in one turn rings the lantern.
// This is the core sequencing decision — hold a cheap same-suit card to pair
// with a big one, or spend it now for tempo.
function triggerResonance(state, side, suit, events) {
  const s = state[side];
  const foe = other(side);
  events.push({ kind: 'resonance', side, suit,
    text: `Resonance! The ${suit} lantern rings for ${s.name}.` });
  if (side === 'player') state.stats.resonances += 1;
  if (suit === 'moon') drawCard(state, side, events);
  else if (suit === 'sun') {
    for (const m of s.board) { m.atk += 1; m.hp += 1; m.maxHp += 1; }
  } else if (suit === 'storm') damageHero(state, foe, 2, events, 'Storm resonance', side);
  else if (suit === 'root') {
    s.hp = Math.min(s.maxHp, s.hp + 3);
    for (const m of s.board) { m.hp += 1; m.maxHp += 1; }
    events.push({ kind: 'heal', side, amount: 3 });
  }
}

export function playCard(state, side, handIndex, target = null) {
  const events = [];
  if (!canPlay(state, side, handIndex)) return events;
  const s = state[side];
  const [card] = s.hand.splice(handIndex, 1);
  const def = cardDef(card);
  s.energy -= def.cost;
  if (side === 'player') state.stats.cardsPlayed += 1;
  events.push({ kind: 'play', side, uid: card.uid, cardId: def.id,
    text: side === 'player' ? `You play ${def.name}.` : `${s.name} plays ${def.name}.` });

  if (def.type === 'spirit') {
    const m = { uid: card.uid, id: def.id, atk: def.atk, hp: def.hp, maxHp: def.hp,
      canAttack: def.kw.includes('swift'), justPlayed: true };
    s.board.push(m);
    if (def.spark) applyEffect(state, side, def.spark, null, events, def.name, false);
  } else if (def.type === 'lantern') {
    s.lanterns.push({ uid: card.uid, id: def.id });
    events.push({ kind: 'lantern', side, uid: card.uid, text: `${def.name} is lit.` });
  } else {
    applyEffect(state, side, def.effect, target, events, def.name, true);
    if (def.also) applyEffect(state, side, def.also, target, events, def.name, true);
  }

  s.suitsThisTurn[def.suit] = (s.suitsThisTurn[def.suit] || 0) + 1;
  const chain = s.suitsThisTurn[def.suit];
  if (side === 'player') state.stats.bestChain = Math.max(state.stats.bestChain, chain);
  if (chain === 2 && !s.resonatedThisTurn[def.suit]) {
    s.resonatedThisTurn[def.suit] = true;
    triggerResonance(state, side, def.suit, events);
  }
  sweepDead(state, events);
  return events;
}

export function attackTargets(state, side) {
  const foe = other(side);
  const guards = state[foe].board.filter((m) => cardDef(m).kw.includes('guard'));
  if (guards.length > 0) return guards.map((m) => ({ side: foe, uid: m.uid }));
  const out = [{ side: foe, uid: null }];
  for (const m of state[foe].board) out.push({ side: foe, uid: m.uid });
  return out;
}

export function canAttack(state, side, uid) {
  if (state.winner || state.active !== side) return false;
  const m = findSpirit(state, side, uid);
  return !!m && m.canAttack && spiritAtk(state, side, m) > 0;
}

export function attack(state, side, attackerUid, target) {
  const events = [];
  if (!canAttack(state, side, attackerUid)) return events;
  const legal = attackTargets(state, side)
    .some((t) => t.side === target.side && t.uid === target.uid);
  if (!legal) {
    events.push({ kind: 'blocked', side, text: 'A Guard spirit blocks the way!' });
    return events;
  }
  const foe = other(side);
  const attacker = findSpirit(state, side, attackerUid);
  const atk = spiritAtk(state, side, attacker);
  attacker.canAttack = false;
  events.push({ kind: 'attack', side, uid: attackerUid, targetUid: target.uid,
    text: `${cardDef(attacker).name} attacks.` });
  if (target.uid === null) {
    damageHero(state, foe, atk, events, cardDef(attacker).name, side);
  } else {
    const defender = findSpirit(state, foe, target.uid);
    const defAtk = spiritAtk(state, foe, defender);
    damageSpirit(state, foe, target.uid, atk, events, cardDef(attacker).name);
    if (defAtk > 0) damageSpirit(state, side, attackerUid, defAtk, events, cardDef(defender).name);
  }
  if (cardDef(attacker).kw.includes('drain') && atk > 0) {
    const s = state[side];
    const healed = Math.min(atk, s.maxHp - s.hp);
    if (healed > 0) {
      s.hp += healed;
      events.push({ kind: 'heal', side, amount: healed, uid: attackerUid,
        text: `${cardDef(attacker).name} drains ${healed} life.` });
    }
  }
  sweepDead(state, events);
  return events;
}
