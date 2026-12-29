# thawline-curling-club

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Ethan-Zen/thawline-curling-club/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Ethan-Zen/thawline-curling-club/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Thawline Curling Club** is an original, top-down curling game for the desktop browser. The Aurora Anchors and the Ember Foxes meet under the harbour rink's lights for four ends of four stones: aim with the mouse, drag back to pick your weight, release, and hold Space while the stone runs to sweep it further and straighten its curl. Stones slide, curl and collide on real sheet metres; the house, hammer, end-by-end scoreboard and skip's calls sit on screen around the sheet.

## Run it

```sh
# 1) hand the entry in: copies game/ and screenshots/, writes dossier.json
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

# 2) play it locally from the static files (no build step, no network)
node serve.ts            # then open http://localhost:8080
```

## How to play

- **Aim** - move the mouse over the ice. The dotted line is the delivery line; the dotted thread and dashed ring show the curl preview and where the stone will come to rest.
- **Weight** - hold the left button, drag back (further is heavier) and release. The gauge on the right shows the zones: guard, draw, normal and takeout.
- **Sweep** - hold Space while your stone runs. Sweeping carries it further and holds the line, and drains the sweep bar until the next stone.
- **Curl** - press C or right-click to switch between left and right curl.
- **Score** - closest stone to the button scores one for each of its club's stones nearer than the other club's best. Hammer throws last; the club that conceded takes the hammer to the next end. Four ends, extra ends on a tie.
- Other keys: **R** restarts the match, **M** mutes the synthesised sound.

## Layout

| Path | What it is |
| --- | --- |
| `game/index.html` | the page Chrome opens; loads `game/src/main.js` as a module |
| `game/src/config.js` | sheet dimensions, physics constants, weight zones, club colours |
| `game/src/sheet.js` | sheet-to-screen geometry, rings, house test |
| `game/src/physics.js` | friction, curl, collisions, hog/back/side rules, swept trails |
| `game/src/rules.js` | throw order, hammer, end scoring, skip's calls, match flow |
| `game/src/ai.js` | the Ember skip: searches candidate draws, guards and takeouts |
| `game/src/render.js` | the ice, house, stones, trails, broom, aim preview, particles |
| `game/src/hud.js` | scoreboard, hammer, shot log, weight, curl, sweep, overlays, title |
| `game/src/audio.js` | Web Audio sound effects synthesised at run time (no audio files) |
| `game/src/input.js` | pointer and keyboard in the fixed 1280x720 frame |
| `game/src/shots.js` | deterministic `?shot=cover|sweep|end|title` screenshot scenes |
| `screenshots/` | the four real renders submitted with the entry |
| `main.ts` | copies `game/` and `screenshots/` to `/output` and builds `dossier.json` |
| `vendor/makefun-game.ts` | the kit's dossier library, unchanged |
| `serve.ts` | a tiny static server for playing locally |

Everything the page loads is a file under `game/`; nothing is fetched from the network. The game is written from scratch (no engine, no vendored library) and ships no borrowed art: the ice, rings, stones, broom and panels are drawn on a 2D canvas, and every sound is synthesised.

---

<sub>Entered on [make.fun](https://make.fun/?ref=rywn2b8e&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
