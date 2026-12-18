// The Keeper's brain. It plays the same public card pool as the player and
// decides from the visible board plus its own hand: spend the curve, pair a
// suit for Resonance when it can, remove threats with spells, hide behind
// Guard, and push face when the race favours it. Difficulty changes how far
// it looks: Calm plays the first affordable card, Tempest also holds burn
// for lethal and never wastes removal on a 1-health spirit.
//
// planTurn returns a list of steps ({do:'play', handIndex, target} |
// {do:'attack', uid, target}) computed against a live state; the caller
// applies one step, then asks again, so mid-turn draws are handled.

import {
  attackTargets, canAttack, canPlay, cardDef, other, spellTargets, spiritAtk,
} from './engine.js';

function boardValue(state, side) {
  return state[side].board.reduce(
    (sum, m) => sum + spiritAtk(state, side, m) + m.hp, 0);
}

function handBySuit(state, side) {
  const counts = {};
  for (const c of state[side].hand) {
    const suit = cardDef(c).suit;
    counts[suit] = (counts[suit] || 0) + 1;
  }
  return counts;
}

// Score a playable card: curve efficiency first, Resonance pairing next,
// removal valued by what it kills, lanterns valued by board size.
function scorePlay(state, side, handIndex, difficulty) {
  const s = state[side];
  const foe = other(side);
  const def = cardDef(s.hand[handIndex]);
  let score = def.cost * 2;
  const played = s.suitsThisTurn[def.suit] || 0;
  const inHand = handBySuit(state, side)[def.suit] || 0;
  if (played === 1) score += 7;                       // rings Resonance now
  else if (played === 0 && inHand >= 2 && difficulty !== 'calm') score += 2.5;
  if (def.type === 'spirit') {
    score += def.atk + def.hp * 0.8;
    if (def.kw.includes('guard') && state[foe].board.length > boardValue(state, side) / 6) score += 3;
    if (def.kw.includes('swift') && state[foe].hp <= def.atk + 4) score += 4;
    if (def.kw.includes('drain') && s.hp < 16) score += 3;
  } else if (def.type === 'lantern') {
    score += 3 + s.board.length * 1.2;
    if (s.lanterns.some((l) => l.id === def.id)) score -= 6; // don't double-light
  } else if (def.effect) {
    const e = def.effect;
    if (e.kind === 'damage') {
      const kills = state[foe].board.filter((m) => m.hp <= e.amount);
      const best = kills.sort((a, b) => spiritAtk(state, foe, b) - spiritAtk(state, foe, a))[0];
      if (best) score += 4 + spiritAtk(state, foe, best);
      else if (state[foe].hp <= e.amount) score += 30;          // lethal burn
      else if (difficulty === 'tempest' && state[foe].board.length > 0) score -= 2; // hold it
      else score += 2;
    } else if (e.kind === 'damageAll') {
      const hits = state[foe].board.filter((m) => m.hp <= e.amount).length;
      score += hits * 4 + state[foe].board.length;
      if (state[foe].board.length === 0) score -= 8;
    } else if (e.kind === 'draw') score += 5;
    else if (e.kind === 'heal') score += s.hp < 18 ? 6 : -3;
    else if (e.kind === 'buffAll') score += s.board.length * 2.2;
    else if (e.kind === 'buff') score += s.board.length ? 4 : -8;
  }
  return score;
}

function chooseSpellTarget(state, side, def) {
  const foe = other(side);
  const targets = spellTargets(state, side, def);
  if (targets.length === 0) return null;
  if (def.effect && def.effect.kind === 'damage') {
    const amount = def.effect.amount;
    // Kill the scariest spirit the spell can finish; else go face.
    const killable = state[foe].board
      .filter((m) => m.hp <= amount)
      .sort((a, b) => spiritAtk(state, foe, b) - spiritAtk(state, foe, a))[0];
    if (killable) return { side: foe, uid: killable.uid };
    if (def.target === 'enemy') {
      const biggest = [...state[foe].board]
        .sort((a, b) => spiritAtk(state, foe, b) - spiritAtk(state, foe, a))[0];
      return biggest ? { side: foe, uid: biggest.uid } : null;
    }
    return { side: foe, uid: null };
  }
  if (def.effect && def.effect.kind === 'buff') {
    const best = [...state[side].board]
      .sort((a, b) => spiritAtk(state, side, b) - spiritAtk(state, side, a))[0];
    return best ? { side, uid: best.uid } : null;
  }
  return targets[0];
}

function chooseAttack(state, side, uid, difficulty) {
  const foe = other(side);
  const attacker = state[side].board.find((m) => m.uid === uid);
  const atk = spiritAtk(state, side, attacker);
  const targets = attackTargets(state, side);
  const guardOnly = targets.every((t) => t.uid !== null)
    && state[foe].board.some((m) => cardDef(m).kw.includes('guard'));
  // Lethal check: total ready attack vs enemy health.
  const readyDamage = state[side].board
    .filter((m) => canAttack(state, side, m.uid))
    .reduce((sum, m) => sum + spiritAtk(state, side, m), 0);
  const racing = readyDamage >= state[foe].hp
    || (difficulty !== 'calm' && boardValue(state, side) > boardValue(state, foe) + 6);

  let best = null;
  let bestScore = -Infinity;
  for (const t of targets) {
    let score;
    if (t.uid === null) {
      score = racing ? 20 + atk : 4 + atk * 0.6;
      if (cardDef(attacker).kw.includes('drain')) score += 2;
    } else {
      const defender = state[foe].board.find((m) => m.uid === t.uid);
      const defAtk = spiritAtk(state, foe, defender);
      const kills = atk >= defender.hp;
      const dies = defAtk >= attacker.hp;
      score = kills ? 6 + defAtk : 1;
      if (kills && !dies) score += 5;               // clean trade
      if (dies && !kills) score -= 6;               // suicidal poke
      if (guardOnly) score += 3;                    // no choice anyway
      if (racing && !guardOnly) score -= 8;         // face is the place
    }
    if (score > bestScore) { bestScore = score; best = t; }
  }
  // Calm sometimes just goes face, like a friendly sparring partner.
  if (difficulty === 'calm' && !guardOnly && state.rng() < 0.4) {
    return { side: foe, uid: null };
  }
  return best;
}

// One decision at a time so the UI can animate each Keeper action.
export function nextAiStep(state, side = 'keeper') {
  if (state.winner || state.active !== side) return null;
  const difficulty = state.difficulty;
  const s = state[side];

  // 1) Play cards while something scores well enough to spend on.
  let bestIndex = -1;
  let bestScore = difficulty === 'calm' ? 0 : 3.2;
  for (let i = 0; i < s.hand.length; i++) {
    if (!canPlay(state, side, i)) continue;
    const score = difficulty === 'calm'
      ? cardDef(s.hand[i]).cost
      : scorePlay(state, side, i, difficulty);
    if (score > bestScore) { bestScore = score; bestIndex = i; }
  }
  if (bestIndex >= 0) {
    const def = cardDef(s.hand[bestIndex]);
    const target = def.type === 'spell' && def.target !== 'none'
      ? chooseSpellTarget(state, side, def) : null;
    if (def.type === 'spell' && def.target !== 'none' && !target) {
      // No legal target slipped through; fall through to attacks.
    } else {
      return { do: 'play', handIndex: bestIndex, target };
    }
  }

  // 2) Attack with every ready spirit, biggest first.
  const ready = s.board
    .filter((m) => canAttack(state, side, m.uid))
    .sort((a, b) => spiritAtk(state, side, b) - spiritAtk(state, side, a));
  if (ready.length > 0) {
    const uid = ready[0].uid;
    return { do: 'attack', uid, target: chooseAttack(state, side, uid, difficulty) };
  }
  return null; // done: caller ends the turn
}

// A readable hint at what the Keeper is holding, so the player can play
// around it: burn in hand reads as danger, guards as a wall coming.
export function keeperIntent(state) {
  const hand = state.keeper.hand.map(cardDef);
  const burn = hand.filter((d) => d.type === 'spell' && d.effect
    && (d.effect.kind === 'damage' || d.effect.kind === 'damageAll'))
    .reduce((sum, d) => sum + (d.effect.amount || 0), 0);
  const guards = hand.filter((d) => d.kw && d.kw.includes('guard')).length;
  const big = hand.filter((d) => d.cost >= 6).length;
  const pairs = Object.values(handBySuit(state, 'keeper')).some((n) => n >= 2);
  if (state.player.hp <= burn + 2 && burn > 0) {
    return { label: 'Keeper intends: BURN — you are in lethal range', mood: 'burn' };
  }
  if (burn >= 5) return { label: 'Keeper intends: burn — keep spirits above 3 health', mood: 'burn' };
  if (guards >= 1 && state.keeper.hp < 18) {
    return { label: 'Keeper intends: defend — a Guard is coming', mood: 'defend' };
  }
  if (big >= 1 && state.keeper.maxEnergy >= 5) {
    return { label: 'Keeper intends: a heavy spirit soon — save removal', mood: 'pressure' };
  }
  if (pairs) return { label: 'Keeper intends: Resonance — expect a paired suit', mood: 'resonance' };
  if (boardValue(state, 'keeper') > boardValue(state, 'player')) {
    return { label: 'Keeper intends: pressure — trade before it snowballs', mood: 'pressure' };
  }
  return { label: 'Keeper intends: build — develop your own lanterns', mood: 'build' };
}
