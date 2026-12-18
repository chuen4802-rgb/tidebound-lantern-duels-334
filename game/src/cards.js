// Card catalogue for Tidebound: Lantern Duels.
// Four suits, each double-coded by colour AND shape so a card reads at
// thumbnail size: Moon (indigo crescent), Sun (gold disc), Storm (cyan bolt),
// Root (green leaf). Every card is data only; rules live in engine.js.
//
// type: 'spirit' fights on the board, 'spell' resolves once, 'lantern' stays
// lit and bends the rules while it burns. Keywords: guard (must be attacked
// first), swift (may attack the turn it arrives), drain (its attacks heal its
// hero), spark (an effect when it enters play).

export const SUITS = {
  moon:  { name: 'Moon',  shape: 'crescent', color: '#7c8cff', deep: '#2b3573',
           resonance: 'Draw a card' },
  sun:   { name: 'Sun',   shape: 'disc',     color: '#ffc94d', deep: '#7a5210',
           resonance: 'Your spirits gain +1/+1' },
  storm: { name: 'Storm', shape: 'bolt',     color: '#3fe0d4', deep: '#0d5a5e',
           resonance: 'Deal 2 damage to the enemy hero' },
  root:  { name: 'Root',  shape: 'leaf',     color: '#7fe08a', deep: '#1f5c2e',
           resonance: 'Heal your hero 3, spirits +0/+1' },
};

export const SUIT_ORDER = ['moon', 'sun', 'storm', 'root'];

// effect kinds understood by the engine:
//   damage (target 'any' | 'enemy'), damageAll, draw, heal, buff (target
//   'friendly'), buffAll, gainEnergy. spark uses the same vocabulary.
export const CARDS = [
  // ---- Moon: card draw, tricks, drain -------------------------------------
  { id: 'moon-moth', name: 'Tide Moth', suit: 'moon', cost: 1, type: 'spirit',
    atk: 2, hp: 1, kw: ['swift'], text: 'Swift. A wingbeat before the wave lands.' },
  { id: 'moon-warden', name: 'Crescent Warden', suit: 'moon', cost: 3, type: 'spirit',
    atk: 2, hp: 5, kw: ['guard'], text: 'Guard. She holds the harbour gate.' },
  { id: 'moon-fox', name: 'Moonlit Fox', suit: 'moon', cost: 4, type: 'spirit',
    atk: 3, hp: 4, kw: ['drain'], text: 'Drain. It drinks the light it steals.' },
  { id: 'moon-whale', name: 'Lantern Whale', suit: 'moon', cost: 7, type: 'spirit',
    atk: 6, hp: 8, kw: ['guard', 'drain'], text: 'Guard, Drain. The whole bay glows when it surfaces.',
    spark: { kind: 'draw', amount: 1 }, sparkText: 'Spark: draw a card.' },
  { id: 'moon-omen', name: 'Read the Omen', suit: 'moon', cost: 2, type: 'spell',
    target: 'none', effect: { kind: 'draw', amount: 2 }, text: 'Draw 2 cards.' },
  { id: 'moon-eclipse', name: 'Eclipse Veil', suit: 'moon', cost: 3, type: 'spell',
    target: 'friendly', effect: { kind: 'buff', atk: 2, hp: 2 }, text: 'Give a spirit +2/+2.' },
  { id: 'moon-lantern', name: 'Moon Lantern', suit: 'moon', cost: 3, type: 'lantern',
    aura: { spellDamage: 1 }, text: 'Lantern: your spells deal +1 damage.' },

  // ---- Sun: wide boards, buffs, honest pressure ---------------------------
  { id: 'sun-sprite', name: 'Ember Sprite', suit: 'sun', cost: 1, type: 'spirit',
    atk: 1, hp: 2, kw: [], text: 'Small, bright, impossible to ignore.',
    spark: { kind: 'damage', amount: 1, target: 'enemyHero' }, sparkText: 'Spark: deal 1 to the enemy hero.' },
  { id: 'sun-lancer', name: 'Dawn Lancer', suit: 'sun', cost: 3, type: 'spirit',
    atk: 4, hp: 3, kw: [], text: 'First light, first strike.' },
  { id: 'sun-bulwark', name: 'Solar Bulwark', suit: 'sun', cost: 5, type: 'spirit',
    atk: 3, hp: 7, kw: ['guard'], text: 'Guard. A wall that shines back.' },
  { id: 'sun-phoenix', name: 'Noon Phoenix', suit: 'sun', cost: 8, type: 'spirit',
    atk: 8, hp: 8, kw: ['swift'], text: 'Swift. It arrives already burning.' },
  { id: 'sun-flare', name: 'Solar Flare', suit: 'sun', cost: 2, type: 'spell',
    target: 'any', effect: { kind: 'damage', amount: 3 }, text: 'Deal 3 damage.' },
  { id: 'sun-anthem', name: 'Harbour Anthem', suit: 'sun', cost: 4, type: 'spell',
    target: 'none', effect: { kind: 'buffAll', atk: 1, hp: 1 }, text: 'Your spirits gain +1/+1.' },
  { id: 'sun-lantern', name: 'Sun Lantern', suit: 'sun', cost: 3, type: 'lantern',
    aura: { atk: 1 }, text: 'Lantern: your spirits have +1 Attack.' },

  // ---- Storm: burst, removal, tempo ---------------------------------------
  { id: 'storm-eel', name: 'Static Eel', suit: 'storm', cost: 2, type: 'spirit',
    atk: 3, hp: 2, kw: ['swift'], text: 'Swift. It bites before you hear it.' },
  { id: 'storm-rider', name: 'Gale Rider', suit: 'storm', cost: 4, type: 'spirit',
    atk: 5, hp: 4, kw: [], text: 'She races the weather home.' },
  { id: 'storm-leviathan', name: 'Tempest Leviathan', suit: 'storm', cost: 9, type: 'spirit',
    atk: 9, hp: 9, kw: [], text: 'The storm, given a shape and a grudge.',
    spark: { kind: 'damageAll', amount: 2 }, sparkText: 'Spark: deal 2 to all enemy spirits.' },
  { id: 'storm-bolt', name: 'Forked Lightning', suit: 'storm', cost: 1, type: 'spell',
    target: 'any', effect: { kind: 'damage', amount: 2 }, text: 'Deal 2 damage.' },
  { id: 'storm-surge', name: 'Storm Surge', suit: 'storm', cost: 5, type: 'spell',
    target: 'none', effect: { kind: 'damageAll', amount: 3 }, text: 'Deal 3 damage to all enemy spirits.' },
  { id: 'storm-second-wind', name: 'Second Wind', suit: 'storm', cost: 2, type: 'spell',
    target: 'none', effect: { kind: 'draw', amount: 1 }, also: { kind: 'gainEnergy', amount: 1 },
    text: 'Draw a card. Gain 1 energy this turn.' },
  { id: 'storm-lantern', name: 'Storm Lantern', suit: 'storm', cost: 4, type: 'lantern',
    aura: { sparkDamage: 1 }, text: 'Lantern: at the start of your turn, deal 1 to the enemy hero.' },

  // ---- Root: healing, fat guards, growing threats -------------------------
  { id: 'root-sprout', name: 'Harbour Sprout', suit: 'root', cost: 1, type: 'spirit',
    atk: 1, hp: 3, kw: [], text: 'It grows wherever the tide rests.',
    spark: { kind: 'heal', amount: 2 }, sparkText: 'Spark: heal your hero 2.' },
  { id: 'root-turtle', name: 'Mangrove Turtle', suit: 'root', cost: 4, type: 'spirit',
    atk: 2, hp: 7, kw: ['guard'], text: 'Guard. Older than the lighthouse.' },
  { id: 'root-stag', name: 'Verdant Stag', suit: 'root', cost: 6, type: 'spirit',
    atk: 6, hp: 6, kw: ['drain'], text: 'Drain. Antlers full of spring.' },
  { id: 'root-ancient', name: 'Tidewood Ancient', suit: 'root', cost: 8, type: 'spirit',
    atk: 7, hp: 10, kw: ['guard'], text: 'Guard. The forest walks to the sea.',
    spark: { kind: 'heal', amount: 5 }, sparkText: 'Spark: heal your hero 5.' },
  { id: 'root-renewal', name: 'Tidal Renewal', suit: 'root', cost: 3, type: 'spell',
    target: 'none', effect: { kind: 'heal', amount: 6 }, text: 'Heal your hero 6.' },
  { id: 'root-thorns', name: 'Thorn Lash', suit: 'root', cost: 2, type: 'spell',
    target: 'enemy', effect: { kind: 'damage', amount: 3 }, text: 'Deal 3 damage to an enemy spirit.' },
  { id: 'root-lantern', name: 'Root Lantern', suit: 'root', cost: 3, type: 'lantern',
    aura: { healTurn: 2 }, text: 'Lantern: at the start of your turn, heal your hero 2.' },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// A 30-card deck: the full 28-card catalogue plus a second copy of the two
// cheapest openers, so both duelists play the same fair, known pool and the
// decisions come from sequencing and Resonance, not from a hidden list.
export function buildDeckIds() {
  const ids = CARDS.map((c) => c.id);
  ids.push('moon-moth', 'sun-sprite');
  return ids; // 30
}

export const KEYWORD_TEXT = {
  guard: 'Guard — enemies must attack this first.',
  swift: 'Swift — can attack the turn it is played.',
  drain: 'Drain — attacking heals its hero for the damage dealt.',
  spark: 'Spark — happens when this enters play.',
};
