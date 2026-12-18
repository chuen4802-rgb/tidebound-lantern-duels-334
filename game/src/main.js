// Assembly: owns the screen state machine (title -> table -> end), the
// player's selection (a hand card awaiting a target, or a spirit awaiting a
// victim), the Keeper's animated turn, and the translation of engine events
// into log lines, floating numbers and sound.

import {
  attack, attackTargets, canAttack, canPlay, cardDef, createGame, endTurn,
  playCard, spellTargets,
} from './engine.js';
import { nextAiStep } from './ai.js';
import { renderEnd, renderHelp, renderTable, renderTitle } from './render.js';
import { bindInput } from './input.js';
import { floatText, initFx, shake, showBanner, victorySparks } from './fx.js';
import { sfx } from './audio.js';
import { defeatScene, tableScene, victoryScene } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261218;
const shot = params.get('shot');

const stage = document.getElementById('stage');
const app = document.getElementById('app');
const overlay = document.getElementById('overlay');
initFx(document.getElementById('fx-layer'), document.getElementById('banner'));

const ui = {
  screen: 'title', difficulty: 'brisk',
  selectedHand: null, selectedAttacker: null,
  targetUids: new Set(), targetHero: null,
  hint: '', logLines: [], muted: false, showHelp: false,
};
let state = null;
let aiBusy = false;

function fitStage() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 720);
  stage.style.transform = `scale(${scale})`;
}
addEventListener('resize', fitStage);
fitStage();

function log(text) {
  if (!text) return;
  ui.logLines.push(text);
  if (ui.logLines.length > 40) ui.logLines.shift();
}

function clearSelection() {
  ui.selectedHand = null;
  ui.selectedAttacker = null;
  ui.targetUids = new Set();
  ui.targetHero = null;
  ui.hint = state && state.active === 'player'
    ? 'Play a glowing card, or click a green-ringed spirit to attack.'
    : '';
}

function draw() {
  if (ui.screen === 'title') {
    app.innerHTML = '';
    renderTitle(overlay, ui);
    return;
  }
  renderTable(app, state, ui);
  if (ui.showHelp) renderHelp(overlay);
  else if (ui.screen === 'end') renderEnd(overlay, state, ui);
  else overlay.innerHTML = '';
}

// Turn engine events into feedback. Called after draw() so anchors exist.
function present(events) {
  for (const e of events) {
    if (e.text) log(e.text);
    if (e.kind === 'damage') {
      floatText(e.uid, e.side, `-${e.amount}`, 'dmg');
      const el = e.uid
        ? document.querySelector(`[data-uid="${e.uid}"]`)
        : document.querySelector(`[data-hero="${e.side}"]`);
      if (el) { el.classList.add('hit-flash'); setTimeout(() => el.classList.remove('hit-flash'), 480); }
      if (e.side === 'player' && e.uid === null) shake(stage, e.amount >= 5);
      sfx.hurt();
    } else if (e.kind === 'heal' && e.amount > 0) {
      floatText(e.uid ?? null, e.side, `+${e.amount}`, 'heal');
      sfx.heal();
    } else if (e.kind === 'buff') {
      floatText(e.uid ?? null, e.side, 'BUFF', 'buff');
    } else if (e.kind === 'resonance') {
      floatText(null, e.side, 'RESONANCE!', 'res');
      showBanner('RESONANCE', `${e.suit.toUpperCase()} LANTERN RINGS`);
      sfx.resonance();
    } else if (e.kind === 'play') sfx.play();
    else if (e.kind === 'lantern') sfx.lantern();
    else if (e.kind === 'attack') sfx.attack();
    else if (e.kind === 'death') sfx.death();
    else if (e.kind === 'draw' && e.side === 'player') sfx.draw();
    else if (e.kind === 'fatigue') floatText(null, e.side, `-${e.amount}`, 'dmg');
  }
  draw(); // refresh the log rail with the lines just added
}

function finishIfOver() {
  if (!state.winner) return false;
  ui.screen = 'end';
  clearSelection();
  draw();
  if (state.winner === 'player') {
    sfx.victory();
    victorySparks(document.getElementById('spark-canvas'));
  } else if (state.winner === 'keeper') sfx.defeat();
  return true;
}

function newGame() {
  state = createGame(seed + Math.floor(Math.random() * 100000), ui.difficulty);
  ui.screen = 'table';
  ui.logLines = ['The lanterns are lit. Your move — pair a suit to ring Resonance.'];
  aiBusy = false;
  clearSelection();
  draw();
  showBanner('YOUR TURN', 'TURN 1');
  sfx.turn();
}

function keeperTurn() {
  if (finishIfOver()) return;
  aiBusy = true;
  clearSelection();
  ui.hint = 'The Keeper is thinking…';
  draw();
  const step = () => {
    if (!state || state.winner) { aiBusy = false; finishIfOver(); return; }
    const action = nextAiStep(state, 'keeper');
    if (!action) {
      const events = [];
      endTurn(state, events);
      aiBusy = false;
      clearSelection();
      draw();
      present(events.filter((e) => e.kind !== 'turn'));
      showBanner('YOUR TURN', `TURN ${state.turn}`);
      sfx.turn();
      finishIfOver();
      return;
    }
    const events = action.do === 'play'
      ? playCard(state, 'keeper', action.handIndex, action.target)
      : attack(state, 'keeper', action.uid, action.target);
    for (const m of state.keeper.board) m.justPlayed = false;
    draw();
    present(events);
    if (finishIfOver()) { aiBusy = false; return; }
    setTimeout(step, action.do === 'play' ? 780 : 700);
  };
  setTimeout(step, 650);
}

function playerEndTurn() {
  if (ui.screen !== 'table' || aiBusy || state.active !== 'player' || state.winner) return;
  for (const m of state.player.board) m.justPlayed = false;
  const events = [];
  endTurn(state, events);
  clearSelection();
  draw();
  present(events.filter((e) => e.kind !== 'turn'));
  if (finishIfOver()) return;
  showBanner("KEEPER'S TURN", `TURN ${state.turn}`);
  keeperTurn();
}

function selectHand(index) {
  if (ui.screen !== 'table' || aiBusy || state.active !== 'player') return;
  const card = state.player.hand[index];
  if (!card) return;
  const def = cardDef(card);
  if (!canPlay(state, 'player', index)) {
    ui.hint = def.cost > state.player.energy
      ? `${def.name} costs ${def.cost} — you have ${state.player.energy} energy.`
      : `${def.name} cannot be played right now.`;
    draw();
    return;
  }
  if (ui.selectedHand === index && def.type !== 'spell') {
    commitPlay(index, null); // second click confirms spirits & lanterns
    return;
  }
  clearSelection();
  ui.selectedHand = index;
  if (def.type === 'spell' && def.target !== 'none') {
    const targets = spellTargets(state, 'player', def);
    ui.targetUids = new Set(targets.filter((t) => t.uid !== null).map((t) => t.uid));
    const heroTarget = targets.find((t) => t.uid === null);
    ui.targetHero = heroTarget ? heroTarget.side : null;
    ui.hint = `Choose a target for ${def.name} (Esc to cancel).`;
  } else {
    ui.hint = `Click ${def.name} again, or press Space, to play it.`;
  }
  draw();
}

function commitPlay(index, target) {
  const events = playCard(state, 'player', index, target);
  clearSelection();
  draw();
  present(events);
  finishIfOver();
}

function selectSpirit(uid, side) {
  if (ui.screen !== 'table' || aiBusy || state.active !== 'player') return;
  // A targeted spell is waiting: this spirit may be its target.
  if (ui.selectedHand !== null && ui.targetUids.has(uid)) {
    commitPlay(ui.selectedHand, { side, uid });
    return;
  }
  if (side !== 'player') {
    if (ui.selectedAttacker !== null) {
      commitAttack({ side, uid });
    } else {
      ui.hint = 'Select one of your green-ringed spirits first, then its target.';
      draw();
    }
    return;
  }
  if (!canAttack(state, 'player', uid)) {
    const m = state.player.board.find((x) => x.uid === uid);
    ui.hint = m && m.justPlayed
      ? 'That spirit just arrived — it attacks next turn (Swift aside).'
      : 'That spirit has already attacked this turn.';
    draw();
    return;
  }
  clearSelection();
  ui.selectedAttacker = uid;
  const targets = attackTargets(state, 'player');
  ui.targetUids = new Set(targets.filter((t) => t.uid !== null).map((t) => t.uid));
  const heroTarget = targets.find((t) => t.uid === null);
  ui.targetHero = heroTarget ? heroTarget.side : null;
  ui.hint = ui.targetHero
    ? 'Choose a target: an enemy spirit, or the Keeper himself.'
    : 'A Guard blocks the way — it must be answered first.';
  draw();
}

function commitAttack(target) {
  const events = attack(state, 'player', ui.selectedAttacker, target);
  clearSelection();
  draw();
  present(events);
  finishIfOver();
}

function onIntent(intent) {
  sfx.unlock();
  switch (intent.type) {
    case 'difficulty':
      ui.difficulty = intent.value;
      draw();
      break;
    case 'play':
    case 'again':
    case 'restart':
      newGame();
      break;
    case 'title':
      ui.screen = 'title';
      draw();
      break;
    case 'help':
      ui.showHelp = true;
      draw();
      break;
    case 'closeHelp':
      ui.showHelp = false;
      draw();
      break;
    case 'mute':
      ui.muted = sfx.toggleMute();
      draw();
      break;
    case 'hand':
      selectHand(intent.index);
      break;
    case 'spirit':
      selectSpirit(intent.uid, intent.side);
      break;
    case 'hero':
      if (ui.selectedHand !== null && ui.targetHero === intent.side) {
        commitPlay(ui.selectedHand, { side: intent.side, uid: null });
      } else if (ui.selectedAttacker !== null && ui.targetHero === intent.side) {
        commitAttack({ side: intent.side, uid: null });
      } else if (intent.side === 'keeper' && ui.screen === 'table') {
        ui.hint = ui.targetHero === null && ui.selectedAttacker !== null
          ? 'A Guard blocks the way — it must be answered first.'
          : 'Select a spirit or a burn spell, then strike the Keeper.';
        draw();
      }
      break;
    case 'endTurn':
      if (ui.screen === 'title') newGame();
      else playerEndTurn();
      break;
    case 'confirm':
      if (ui.selectedHand !== null) {
        const def = cardDef(state.player.hand[ui.selectedHand]);
        if (def.type !== 'spell' || def.target === 'none') commitPlay(ui.selectedHand, null);
      }
      break;
    case 'cancel':
      if (ui.showHelp) { ui.showHelp = false; draw(); }
      else { clearSelection(); draw(); }
      break;
    case 'background':
      if (ui.screen === 'table' && !aiBusy) { clearSelection(); draw(); }
      break;
    default:
      break;
  }
}

bindInput(stage, onIntent);

// Screenshot scenes and the normal title boot. Shot mode freezes CSS
// animation so stills capture the settled table, not a mid-deal frame.
if (shot) stage.classList.add('shot-mode');
if (shot === 'table') {
  state = tableScene(seed);
  ui.screen = 'table';
  ui.logLines = [
    'The Keeper plays Root Lantern.',
    'Crescent Warden holds the gate.',
    'You play Forked Lightning — Storm is primed.',
    'Pair a second Storm card to ring Resonance!',
  ];
  ui.selectedHand = 1; // Gale Rider, the Resonance pair, lifted
  ui.hint = 'Gale Rider pairs with your Storm — click again to ring Resonance!';
  draw();
} else if (shot === 'victory' || shot === 'defeat') {
  state = shot === 'victory' ? victoryScene(seed) : defeatScene(seed);
  ui.screen = 'end';
  ui.logLines = ['The final lantern gutters…'];
  draw();
  if (shot === 'victory') {
    // Static sparks for the still frame (no animation loop needed).
    setTimeout(() => victorySparks(document.getElementById('spark-canvas')), 60);
  }
} else {
  draw(); // title (also covers ?shot=title)
}
