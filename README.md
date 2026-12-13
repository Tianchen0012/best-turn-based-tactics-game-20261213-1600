# Emberfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Tianchen0012/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Tianchen0012/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics game in the browser, built for the
[make.fun](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
"best turn-based tactics game" bounty. Pure static files — open
`game/index.html` through any static server and play offline, keyboard and mouse.

Raiders burned the mill at Emberfall and fled across the river. Captain Rowan
leads five companions — a cavalier, an archer, an ember mage, a cleric and a
pegasus rider — through two maps: the river crossing, then the storming of the
Ember Keep, where the warlord Dravok holds his fort. Defeat every enemy on both
maps; if Rowan falls, the battle is lost.

## How to play

- **Your turn:** click a blue unit. Blue tiles show where it can move, red tiles
  its full attack range. Click a tile to move (the path is previewed), then click
  an enemy in range to see the **attack forecast** — damage, hit %, crit %, and
  the counterattack you would eat — before you commit. Each unit acts once per
  turn; the turn-order panel tracks who is ready, who has acted, and the enemy
  force. Press **End turn** and the enemy phase resolves unit by unit.
- **Terrain matters:** forests cost 2 movement and grant +20 evasion and +1
  defense; hills +15 evasion and +1 defense; the river blocks everyone except
  the pegasus rider, who flies over it; forts heal 3 HP a turn and grant +2
  defense. Misses tell you why ("MISS — cover!") in the battle log.
- **Unit roles:** archers strike from 2–3 tiles and cannot counter up close;
  the mage's fire pierces half a target's defense; the cavalier ranges far;
  the cleric heals an adjacent ally for 12 HP instead of attacking.
- **Enemy AI** weighs every reachable tile and target: expected damage, kills,
  finishing the wounded, hunting your captain and cleric, good ground, and the
  counterattack it would take. The warlord guards his fort until you come close.
- **Keys:** arrows/WASD move the cursor · Enter select/confirm · Tab next unit ·
  E end turn · Esc cancel · H help · M mute. Sound effects are generated with
  WebAudio — no audio files.

## Layout

- `game/index.html` + `game/src/` — the game, split by job: `config.js` (terrain,
  classes, maps), `state.js`, `rules.js` (movement/attack ranges, combat maths),
  `ai.js` (enemy decisions), `render.js` (canvas art), `audio.js`, `main.js`
  (turn flow, input, panel).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` via the kit's `vendor/makefun-game.ts`.
- `screenshots/` — four real gameplay captures.

## License

MIT — see `LICENSE`.

Built for the make.fun turn-based tactics bounty; hold the river crossing.
