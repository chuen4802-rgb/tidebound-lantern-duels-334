# tidebound-lantern-duels-334

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/chuen4802-rgb/tidebound-lantern-duels-334/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/chuen4802-rgb/tidebound-lantern-duels-334/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Tidebound: Lantern Duels** is a complete, original card battler for the
desktop browser. You duel **The Keeper** across a night-harbour table:
summon spirits, cast spells, light lanterns that bend the rules — and pair
two cards of the same suit in one turn to ring that suit's **Resonance**.
Every hand is the same delicious choice: spend a cheap card now for tempo,
or hold it to pair with a bigger play and ring the lantern.

## The duel

- Both heroes start at **30 health** with a **30-card deck** drawn from the
  same known 28-card pool, so decisions come from sequencing, not secrecy.
  Opening hand 4 (the Keeper, going second, draws one extra); energy grows
  +1 each turn up to 10 and refills.
- **Four suits**, double-coded by colour and shape so cards read at a glance:
  Moon (indigo crescent), Sun (gold disc), Storm (cyan bolt), Root (green leaf).
- **Spirits** fight on the board (summoning sickness unless **Swift**);
  **Guard** must be attacked first, **Drain** heals its hero, **Spark** fires
  on entry. **Spells** burn, draw, heal, buff and sweep. **Lanterns** stay
  lit with lasting auras.
- **Resonance**: the second card of a suit you play each turn triggers its
  bonus — Moon draws, Sun buffs your board +1/+1, Storm burns the enemy hero
  for 2, Root heals and toughens. The tracker above your board shows each
  suit's progress, and a card that would ring Resonance is tagged in hand.
- The Keeper is a real opponent: it curves out, pairs suits for its own
  Resonance, removes your threats, hides behind Guard and pushes face when
  the race favours it. Its **intent bar** reads its hand aloud — burn, a
  Guard coming, a heavy spirit, a Resonance pair — so you can play around it.
- Empty deck means escalating **fatigue**. Three difficulties (Calm / Brisk /
  Tempest) change the Keeper's health and ruthlessness.

## Controls

Mouse: click a glowing hand card, then click its target (or click again to
confirm spirits and lanterns); click a green-ringed spirit, then its victim.
Keyboard: **1–9** select a card, **Space** confirms, **Enter** ends the turn,
**Esc** cancels. Synthesised WebAudio sound (no audio files) with a mute
button in the side rail.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

No build step, no dependencies, no network: `game/index.html` plus ES
modules and one stylesheet. `?seed=N` fixes the shuffle;
`?shot=title|table|victory|defeat` opens the screenshot scenes.

Hand-in check: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies
`game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

## Screenshots

`screenshots/1-table.jpg` — a turn-6 mid-duel: both boards developed, a
lantern lit per side, the Keeper's intent showing, and a Storm pair ready to
ring Resonance. `2-title.jpg` — title screen with suit legend and difficulty
choice. `3-victory.jpg` / `4-defeat.jpg` — the settlement screens with duel
statistics.

## Layout

- `game/src/cards.js` — the 28-card catalogue and suit definitions (data only)
- `game/src/engine.js` — pure rules state machine (also runs headless in tests)
- `game/src/ai.js` — the Keeper's decisions and intent reading
- `game/src/render.js` — DOM rendering, inline SVG suit emblems and portraits
- `game/src/fx.js` / `audio.js` — floating numbers, banners, sparks; synth SFX
- `game/src/input.js` / `shots.js` / `main.js` — input intents, screenshot
  scenes built through the real engine, and screen/selection assembly
- `main.ts` / `serve.ts` — dossier hand-in and the local static server

MIT licensed.
