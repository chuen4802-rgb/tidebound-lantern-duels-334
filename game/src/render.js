// DOM renderer. Rebuilds the table from engine state on every change; CSS
// animations (deal-in, flip, hit-shake, death-fade) key off classes and the
// data-uid anchors that fx.js uses for floating numbers. All artwork is
// inline SVG: four suit emblems double-coded by colour and shape.

import { SUITS, SUIT_ORDER } from './cards.js';
import { canAttack, canPlay, cardDef, spiritAtk } from './engine.js';
import { keeperIntent } from './ai.js';

export function suitIcon(suit, size = 22) {
  const c = SUITS[suit].color;
  const paths = {
    moon: `<path d="M20 3a9 9 0 1 0 6 15.5A11 11 0 0 1 20 3z" fill="${c}"/><circle cx="21" cy="7" r="1.8" fill="#fff3c4"/>`,
    sun: `<circle cx="13" cy="13" r="5.5" fill="${c}"/>` +
      Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        const x1 = 13 + Math.cos(a) * 8, y1 = 13 + Math.sin(a) * 8;
        const x2 = 13 + Math.cos(a) * 11.5, y2 = 13 + Math.sin(a) * 11.5;
        return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`;
      }).join(''),
    storm: `<path d="M15 2 6 15h6l-2.5 9L20 10h-6.5z" fill="${c}"/>`,
    root: `<path d="M21 4C12 4 5 9 4.5 19.5 14 20 21 14 21 4z" fill="${c}"/><path d="M5 20C8 14 13 9 20 5.5" stroke="#0d3d1a" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  };
  return `<svg class="suit-icon" width="${size}" height="${size}" viewBox="0 0 26 26" aria-hidden="true">${paths[suit]}</svg>`;
}

function heroPortrait(side) {
  if (side === 'keeper') {
    return `<svg viewBox="0 0 80 80" class="portrait-svg" aria-hidden="true">
      <circle cx="40" cy="40" r="38" fill="#12303e"/>
      <path d="M40 8c13 8 18 18 17 34l-4 30H27l-4-30C22 26 27 16 40 8z" fill="#1d4e5e"/>
      <ellipse cx="40" cy="34" rx="11" ry="13" fill="#0a1c26"/>
      <circle cx="35.5" cy="33" r="2.2" fill="#3fe0d4"/><circle cx="44.5" cy="33" r="2.2" fill="#3fe0d4"/>
      <rect x="55" y="44" width="13" height="17" rx="3" fill="#ffc94d"/>
      <rect x="58.5" y="48" width="6" height="9" rx="2" fill="#fff3c4"/>
      <path d="M57 44c1-4 9-4 10 0" stroke="#ffc94d" stroke-width="2.4" fill="none"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 80 80" class="portrait-svg" aria-hidden="true">
    <circle cx="40" cy="40" r="38" fill="#232a5e"/>
    <path d="M52 14a24 24 0 1 0 12 30A28 28 0 0 1 52 14z" fill="#aebaff"/>
    <circle cx="58" cy="18" r="3" fill="#fff3c4"/><circle cx="66" cy="30" r="2" fill="#fff3c4"/>
    <path d="M18 66c8-8 36-8 44 0-6 4-38 4-44 0z" fill="#3fe0d4" opacity=".75"/>
    <rect x="34" y="42" width="12" height="15" rx="3" fill="#ffc94d"/>
    <rect x="37.5" y="46" width="5" height="7" rx="1.6" fill="#fff3c4"/>
  </svg>`;
}

function keywordBadges(def) {
  const labels = { guard: 'GUARD', swift: 'SWIFT', drain: 'DRAIN' };
  const kw = (def.kw || []).map((k) => `<span class="kw kw-${k}">${labels[k]}</span>`).join('');
  const spark = def.spark ? '<span class="kw kw-spark">SPARK</span>' : '';
  return kw + spark;
}

function cardFace(def, opts = {}) {
  const suit = SUITS[def.suit];
  const stats = def.type === 'spirit'
    ? `<div class="stat atk" title="Attack">${opts.atk ?? def.atk}</div>
       <div class="stat hp ${opts.hurt ? 'hurt' : ''}" title="Health">${opts.hp ?? def.hp}</div>`
    : def.type === 'lantern'
      ? '<div class="stat lantern-mark" title="Lantern">LIT</div>'
      : '<div class="stat spell-mark" title="Spell">SPELL</div>';
  const text = [def.text, def.sparkText].filter(Boolean).join(' ');
  return `
    <div class="card-top">
      <div class="cost" title="Energy cost"><span>${def.cost}</span></div>
      <div class="card-name">${def.name}</div>
      <div class="card-suit">${suitIcon(def.suit, 24)}</div>
    </div>
    <div class="card-art" style="--suit:${suit.color};--deep:${suit.deep}">
      <div class="art-emblem">${suitIcon(def.suit, opts.bigArt ? 64 : 52)}</div>
      <div class="art-waves"></div>
    </div>
    <div class="card-type">${suit.name} ${def.type === 'spirit' ? 'Spirit' : def.type === 'spell' ? 'Spell' : 'Lantern'} ${keywordBadges(def)}</div>
    <div class="card-text">${text}</div>
    ${stats}`;
}

function handCard(state, card, index, ui) {
  const def = cardDef(card);
  const playable = ui.screen === 'table' && state.active === 'player' && canPlay(state, 'player', index);
  const selected = ui.selectedHand === index;
  const pairHint = playable && (state.player.suitsThisTurn[def.suit] || 0) === 1;
  const el = document.createElement('button');
  el.className = `card hand-card suit-${def.suit}${playable ? ' playable' : ' dim'}${selected ? ' selected' : ''}`;
  el.dataset.handIndex = index;
  el.dataset.uid = card.uid;
  el.style.setProperty('--i', index);
  el.style.zIndex = selected ? 40 : index + 1;
  el.innerHTML = cardFace(def, { bigArt: true })
    + `<div class="key-hint">${index + 1}</div>`
    + (pairHint ? '<div class="resonance-tag">RESONANCE!</div>' : '');
  el.title = `${def.name} — ${def.text}`;
  return el;
}

function boardSpirit(state, side, m, ui) {
  const def = cardDef(m);
  const atk = spiritAtk(state, side, m);
  const ready = side === 'player' && ui.screen === 'table' && canAttack(state, 'player', m.uid);
  const exhausted = side === 'player' && state.active === 'player' && !m.canAttack;
  const el = document.createElement('button');
  el.className = `card board-card suit-${def.suit}`
    + (ready ? ' ready' : '') + (exhausted ? ' exhausted' : '')
    + (ui.selectedAttacker === m.uid ? ' selected' : '')
    + (ui.targetUids && ui.targetUids.has(m.uid) ? ' targetable' : '')
    + (m.justPlayed ? ' just-played' : '');
  el.dataset.uid = m.uid;
  el.dataset.side = side;
  el.innerHTML = cardFace(def, { atk, hp: m.hp, hurt: m.hp < m.maxHp });
  el.title = `${def.name} — ${atk} attack, ${m.hp} health. ${def.text}`;
  return el;
}

function lanternCard(state, side, l) {
  const def = cardDef(l);
  const el = document.createElement('div');
  el.className = `card lantern-card suit-${def.suit}`;
  el.dataset.uid = l.uid;
  el.dataset.side = side;
  el.innerHTML = `
    <div class="lantern-glow">${suitIcon(def.suit, 34)}</div>
    <div class="lantern-name">${def.name}</div>
    <div class="lantern-text">${def.text.replace('Lantern: ', '')}</div>`;
  el.title = `${def.name} — ${def.text}`;
  return el;
}

function cardBack(index, total) {
  const el = document.createElement('div');
  el.className = 'card-back';
  el.style.setProperty('--i', index);
  el.style.zIndex = index + 1;
  el.innerHTML = `<div class="back-lantern"></div><div class="back-moon"></div>`;
  el.title = `The Keeper holds ${total} cards`;
  return el;
}

function heroBlock(state, side, ui) {
  const s = state[side];
  const isTarget = ui.targetHero === side;
  const low = s.hp <= 8;
  const el = document.createElement('button');
  el.className = `hero hero-${side}${isTarget ? ' targetable' : ''}${low ? ' low-hp' : ''}`;
  el.dataset.hero = side;
  const pips = Array.from({ length: s.maxEnergy }, (_, i) =>
    `<span class="pip${i < s.energy ? ' on' : ''}"></span>`).join('');
  el.innerHTML = `
    <div class="hero-portrait">${heroPortrait(side)}
      <div class="hero-hp" title="Health">${s.hp}</div>
    </div>
    <div class="hero-meta">
      <div class="hero-name">${s.name}</div>
      <div class="hero-energy" title="Energy ${s.energy}/${s.maxEnergy}">${pips}<span class="energy-num">${s.energy}/${s.maxEnergy}</span></div>
      <div class="hero-deck" title="Cards left in deck">Deck ${s.deck.length}${s.fatigue ? ` · fatigue ${s.fatigue}` : ''}</div>
    </div>`;
  return el;
}

function resonanceTracker(state) {
  const played = state.player.suitsThisTurn;
  return SUIT_ORDER.map((suit) => {
    const n = played[suit] || 0;
    const lit = state.player.resonatedThisTurn[suit];
    return `<div class="res-pip suit-${suit}${n ? ' started' : ''}${lit ? ' lit' : ''}"
      title="${SUITS[suit].name} resonance: ${SUITS[suit].resonance}">
      ${suitIcon(suit, 20)}<span>${lit ? 'RUNG' : `${n}/2`}</span></div>`;
  }).join('');
}

export function renderTable(root, state, ui) {
  root.innerHTML = '';
  const intent = keeperIntent(state);

  const main = document.createElement('div');
  main.className = 'table-main';

  // --- Keeper row: hero, intent, hidden hand ------------------------------
  const top = document.createElement('div');
  top.className = 'row row-top';
  top.appendChild(heroBlock(state, 'keeper', ui));
  const intentEl = document.createElement('div');
  intentEl.className = `intent mood-${intent.mood}`;
  intentEl.textContent = intent.label;
  top.appendChild(intentEl);
  const keeperHand = document.createElement('div');
  keeperHand.className = 'keeper-hand';
  state.keeper.hand.forEach((c, i) => keeperHand.appendChild(cardBack(i, state.keeper.hand.length)));
  const khLabel = document.createElement('div');
  khLabel.className = 'hand-count';
  khLabel.textContent = `${state.keeper.hand.length}`;
  keeperHand.appendChild(khLabel);
  top.appendChild(keeperHand);
  main.appendChild(top);

  // --- Boards ---------------------------------------------------------------
  const mkBoard = (side) => {
    const row = document.createElement('div');
    row.className = `board board-${side}`;
    const lanterns = document.createElement('div');
    lanterns.className = 'lanterns';
    for (const l of state[side].lanterns) lanterns.appendChild(lanternCard(state, side, l));
    if (state[side].lanterns.length === 0) {
      lanterns.innerHTML = '<div class="lantern-empty">no lantern lit</div>';
    }
    row.appendChild(lanterns);
    const spirits = document.createElement('div');
    spirits.className = 'spirits';
    if (state[side].board.length === 0) {
      spirits.innerHTML = `<div class="board-empty">${side === 'keeper' ? "The Keeper's spirits gather here" : 'Your spirits gather here — play a card below'}</div>`;
    }
    for (const m of state[side].board) spirits.appendChild(boardSpirit(state, side, m, ui));
    row.appendChild(spirits);
    return row;
  };
  main.appendChild(mkBoard('keeper'));

  const mid = document.createElement('div');
  mid.className = 'midline';
  mid.innerHTML = `
    <div class="turn-label">Turn ${state.turn} · ${state.active === 'player' ? 'Your move' : "Keeper's move"}</div>
    <div class="res-tracker"><span class="res-title">Resonance</span>${resonanceTracker(state)}</div>
    <div class="hint">${ui.hint || ''}</div>`;
  main.appendChild(mid);
  main.appendChild(mkBoard('player'));

  // --- Player row: hero, hand fan, end turn --------------------------------
  const bottom = document.createElement('div');
  bottom.className = 'row row-bottom';
  bottom.appendChild(heroBlock(state, 'player', ui));
  const hand = document.createElement('div');
  hand.className = 'player-hand';
  state.player.hand.forEach((c, i) => hand.appendChild(handCard(state, c, i, ui)));
  if (state.player.hand.length === 0) {
    hand.innerHTML = '<div class="hand-empty">No cards in hand — end your turn to draw.</div>';
  }
  bottom.appendChild(hand);
  const endBtn = document.createElement('button');
  endBtn.className = 'end-turn';
  endBtn.id = 'end-turn';
  endBtn.disabled = ui.screen !== 'table' || state.active !== 'player' || !!state.winner;
  endBtn.innerHTML = state.active === 'player'
    ? 'END TURN<span class="end-sub">Enter</span>'
    : 'KEEPER…<span class="end-sub">thinking</span>';
  bottom.appendChild(endBtn);
  main.appendChild(bottom);
  root.appendChild(main);

  // --- Rail: log + controls --------------------------------------------------
  const rail = document.createElement('aside');
  rail.className = 'rail';
  rail.innerHTML = `
    <div class="rail-title">TIDEBOUND<span>Lantern Duels</span></div>
    <div class="rail-score">
      <div><b>${state.player.hp}</b><span>your health</span></div>
      <div><b>${state.keeper.hp}</b><span>keeper health</span></div>
    </div>
    <div class="log" id="log">${ui.logLines.slice(-9).map((l) => `<div class="log-line">${l}</div>`).join('')}</div>
    <div class="rail-legend">${SUIT_ORDER.map((s) =>
      `<div class="legend-row">${suitIcon(s, 18)}<span><b>${SUITS[s].name}</b> resonance: ${SUITS[s].resonance}</span></div>`).join('')}
    </div>
    <div class="rail-btns">
      <button id="btn-mute" class="rail-btn">${ui.muted ? 'Sound: off' : 'Sound: on'}</button>
      <button id="btn-help" class="rail-btn">How to play</button>
      <button id="btn-restart" class="rail-btn">New duel</button>
    </div>
    <div class="rail-keys">Keys 1–9 select · Enter end turn · Esc cancel</div>`;
  root.appendChild(rail);
}

export function renderTitle(root, ui) {
  const diffBtn = (id, label, sub) =>
    `<button class="diff-btn${ui.difficulty === id ? ' chosen' : ''}" data-difficulty="${id}">
       <b>${label}</b><span>${sub}</span></button>`;
  root.innerHTML = `
  <div class="overlay title-overlay">
    <div class="title-lanterns">${SUIT_ORDER.map((s) =>
      `<div class="title-lantern suit-${s}">${suitIcon(s, 44)}</div>`).join('')}</div>
    <h1 class="game-title">TIDEBOUND</h1>
    <div class="game-subtitle">— Lantern Duels —</div>
    <p class="title-rule">Out-duel <b>The Keeper</b>: summon spirits, light lanterns, and pair
      two cards of one suit in a turn to ring its <b>Resonance</b>. First hero to fall loses.</p>
    <div class="title-suits">${SUIT_ORDER.map((s) =>
      `<div class="suit-chip suit-${s}">${suitIcon(s, 26)}<div><b>${SUITS[s].name}</b>
       <span>Resonance: ${SUITS[s].resonance}</span></div></div>`).join('')}
    </div>
    <div class="diff-row">
      ${diffBtn('calm', 'Calm', 'Keeper 26 HP · gentle')}
      ${diffBtn('brisk', 'Brisk', 'Keeper 30 HP · sharp')}
      ${diffBtn('tempest', 'Tempest', 'Keeper 34 HP · ruthless')}
    </div>
    <button id="btn-play" class="play-btn">LIGHT THE LANTERNS — PLAY</button>
    <div class="howto">
      <div><b>Play</b> spirits &amp; lanterns, cast spells. Energy grows +1 each turn.</div>
      <div><b>Attack</b> with ready spirits — <b>Guard</b> must be answered first.</div>
      <div><b>Resonance</b>: 2nd card of a suit each turn triggers its bonus. Sequence matters!</div>
      <div><b>Watch</b> the Keeper's intent bar, and strike before your deck runs dry.</div>
    </div>
  </div>`;
}

export function renderEnd(root, state, ui) {
  const won = state.winner === 'player';
  const draw = state.winner === 'draw';
  const s = state.stats;
  root.innerHTML = `
  <div class="overlay end-overlay ${won ? 'victory' : 'defeat'}">
    <div class="end-lanterns">${SUIT_ORDER.map((suit) =>
      `<div class="title-lantern suit-${suit}">${suitIcon(suit, 40)}</div>`).join('')}</div>
    <h1 class="end-title">${draw ? 'STALEMATE' : won ? 'VICTORY' : 'DEFEAT'}</h1>
    <p class="end-flavour">${won
      ? 'The harbour lanterns burn for you tonight. The Keeper bows into the mist.'
      : draw
        ? 'Both heroes fall as the tide turns. The lanterns gutter, undecided.'
        : 'The Keeper snuffs your last lantern. The tide will bring another chance.'}</p>
    <div class="end-stats">
      <div><b>${state.turn}</b><span>turns</span></div>
      <div><b>${s.damageDealt}</b><span>damage dealt</span></div>
      <div><b>${s.cardsPlayed}</b><span>cards played</span></div>
      <div><b>${s.resonances}</b><span>resonances rung</span></div>
      <div><b>${Math.max(s.bestChain, s.resonances ? 2 : s.bestChain)}</b><span>best suit chain</span></div>
      <div><b>${Math.max(0, state.player.hp)} – ${Math.max(0, state.keeper.hp)}</b><span>final health</span></div>
    </div>
    <button id="btn-again" class="play-btn">PLAY AGAIN</button>
    <button id="btn-title" class="ghost-btn">Back to title</button>
  </div>`;
}

export function renderHelp(root) {
  root.innerHTML = `
  <div class="overlay help-overlay">
    <div class="help-card">
      <h2>How to play Tidebound</h2>
      <p>Both heroes start at 30 health with a 30-card deck from the same known
      pool. Each turn you gain an energy crystal (up to 10), refill, and draw.</p>
      <ul>
        <li><b>Spirits</b> fight for you. They cannot attack the turn they arrive
          unless they have <b>Swift</b>. <b>Guard</b> spirits must be attacked first;
          <b>Drain</b> heals your hero; <b>Spark</b> fires when played.</li>
        <li><b>Spells</b> resolve once: burn, draw, heal, buff, or sweep the board.</li>
        <li><b>Lanterns</b> stay lit and bend the rules until the duel ends.</li>
        <li><b>Resonance</b> is the heart of the game: the second card of a suit you
          play each turn rings that suit's lantern for a bonus. Hold cheap cards to
          pair them, or spend them for tempo — every hand is that choice.</li>
        <li>The <b>intent bar</b> reads the Keeper's hand: burn, guards, heavy
          spirits, or a Resonance pair. Play around it.</li>
        <li>Empty deck? Fatigue bites harder every draw. Finish the duel.</li>
      </ul>
      <p class="help-keys">Mouse: click a card, then a target. Keys: 1–9 select a card,
      Enter ends the turn, Esc cancels.</p>
      <button id="btn-close-help" class="play-btn small">BACK TO THE DUEL</button>
    </div>
  </div>`;
}
