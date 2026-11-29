[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/sundalamoonron-ux/tumbleworks-gravity-yard/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/sundalamoonron-ux/tumbleworks-gravity-yard/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# Tumbleworks — Gravity Yard

A complete physics sandbox game that runs offline in a desktop browser from
static files. Build towers, cars, bridges and domino runs from balls, boxes,
planks, wheels, ropes and bombs — then smash them. Made for the make.fun
bounty [best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

## Play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open
http://localhost:8080). No network request, no build step.

- **Build tools:** Grab, Ball, Box, Plank (drag to place), Wheel, Rope (drag
  to string), Pin, Bomb, Erase — keys 1-9.
- **Play controls:** Space pauses, C clears, G flips gravity; Gravity and
  Wind sliders in the toolbar.
- **Demo scenes:** Tower (wrecking ball), Car jump (launch ramp), Dominoes,
  Bridge (lit bomb), and the Topple Stars challenge — knock all 5 gold
  stars down for points.
- **Physics:** a from-scratch verlet engine (`game/src/physics.js`) —
  particles, breakable sticks, rolling balls and wheels, ramps and
  platforms. Sticks snap past their strain limit, bombs blast parts apart.

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/` — the playable game: `index.html` plus one clear job per file
  under `src/` (`config`, `physics`, `parts`, `scenes`, `render`, `audio`,
  `input`, `main`).
- `screenshots/` — 4 real renders of the game's own code: the tower
  mid-collapse (cover), the car mid-flight, the domino run toppling, the
  bridge blowing up.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

0BSD — see [LICENSE](LICENSE).
