// Input translation: raw mouse clicks and keys become semantic intents
// ({type:'hand'|'spirit'|'hero'|'endTurn'|'key'...}) that main.js routes
// through its selection state machine. Keeping DOM archaeology here means
// main.js only ever thinks in game terms.

export function bindInput(stage, onIntent) {
  stage.addEventListener('click', (event) => {
    const el = event.target;
    const hand = el.closest('[data-hand-index]');
    if (hand) { onIntent({ type: 'hand', index: Number(hand.dataset.handIndex) }); return; }
    const board = el.closest('.board-card');
    if (board) {
      onIntent({ type: 'spirit', uid: Number(board.dataset.uid), side: board.dataset.side });
      return;
    }
    const hero = el.closest('[data-hero]');
    if (hero) { onIntent({ type: 'hero', side: hero.dataset.hero }); return; }
    if (el.closest('#end-turn')) { onIntent({ type: 'endTurn' }); return; }
    if (el.closest('#btn-play')) { onIntent({ type: 'play' }); return; }
    if (el.closest('#btn-again')) { onIntent({ type: 'again' }); return; }
    if (el.closest('#btn-title')) { onIntent({ type: 'title' }); return; }
    if (el.closest('#btn-help')) { onIntent({ type: 'help' }); return; }
    if (el.closest('#btn-close-help')) { onIntent({ type: 'closeHelp' }); return; }
    if (el.closest('#btn-mute')) { onIntent({ type: 'mute' }); return; }
    if (el.closest('#btn-restart')) { onIntent({ type: 'restart' }); return; }
    const diff = el.closest('[data-difficulty]');
    if (diff) { onIntent({ type: 'difficulty', value: diff.dataset.difficulty }); return; }
    onIntent({ type: 'background' });
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.key >= '1' && event.key <= '9') {
      onIntent({ type: 'hand', index: Number(event.key) - 1 });
    } else if (event.key === 'Enter') {
      onIntent({ type: 'endTurn' });
    } else if (event.key === 'Escape') {
      onIntent({ type: 'cancel' });
    } else if (event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      onIntent({ type: 'confirm' });
    }
  });
}
