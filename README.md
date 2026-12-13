# Lanternfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/z1ef/lanternfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/z1ef/lanternfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game for the desktop browser: five
lantern-bearers (Blade, Archer, Lancer, Acolyte, Pyre Mage) fight husk packs,
wraiths and a brute warband across three maps that end — clear every foe to
advance, lose every lantern and the dark wins.

- **Grid & ranges:** blue tiles show where the active unit can move (terrain
  costs included), red tiles show where it can strike, a gold line previews the
  route, and the panel previews damage, hit chance, lethality and the counter
  before you commit.
- **Turn order:** an initiative queue (speed order) is always on screen; the
  fastest unit acts first each round, friend or foe.
- **Depth:** woods give cover, hills extend ranged reach, shrine forts heal,
  rivers block (wraiths phase over them), lancers charge for +3 after moving
  3+ tiles, pyre mages splash embers, acolytes mend, blades riposte at range 2.
- **Controls:** mouse click to move/strike/mend; arrows or WASD move the
  cursor, Enter confirms, Space waits, U undoes a move, Tab recentres, R restarts.

## Play

Static files, no build step, no network requests. Serve `game/` with any
static server, or run `node serve.ts` and open http://localhost:8080.

## Layout

- `game/src/config.js` — tuning, terrain and class stats
- `game/src/maps.js` — the three campaign maps
- `game/src/rules.js` — movement, ranges, previews, combat, initiative
- `game/src/ai.js` — the enemy mind (scores tiles, hunts kills, keeps range)
- `game/src/render.js` — all drawing (board, overlays, panel, screens)
- `game/src/main.js` — input, campaign flow, enemy pacing
- `game/src/shots.js` — the seeded scenes behind the screenshots
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via the kit's `vendor/makefun-game.ts`
