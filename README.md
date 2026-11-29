[![best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=physics-sandbox-game)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/indra260/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=physics-sandbox-game)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/indra260/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=physics-sandbox-game)

# Tumbleworks — a physics sandbox game

A complete, original, playable 2D physics sandbox built for the [make.fun best physics sandbox game competition](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=physics-sandbox-game). Build structures and machines from parts, knock things down, launch things across gaps — all with a physics engine written from scratch in plain JavaScript, no libraries, no network.

## How to play

Serve `game/` with any static server and open `index.html` in desktop Chrome:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

No install, no network, no build step — every script and sound is a file under `game/`, and the sounds are generated live with the Web Audio API.

## The game

Pick a part on the left toolbar and click to place it; drag parts with the Move tool; rotate the ghost with **R** before placing. Parts combine: planks stack into towers, ropes tie machines together, pins weld things in place, balloons lift, rockets push, bombs clear a path.

- **Parts:** plank, crate, ball, wheel, balloon, rope, pin, bomb, rocket — in wood, metal, rubber and glass.
- **Challenges (bottom bar):** Tower Topple (knock every ★ crate off its perch), Bridge Gap (get the ball into the glowing goal), Rocket Run (drive the rocket car to the flag), or Free Play.
- **Presets:** Tower, Bridge, Catapult, Rocket Car — one click drops a working build in.
- **Controls:** **1–0** tools, **R** rotate, **G** gravity on/off, **Space** slow-mo, **B** detonate bombs, **C** restart the challenge, **M** mute.

Score is shown live in the top bar, with targets down, time and best score; clearing a challenge raises a banner and a fanfare.

## Files

- `game/index.html` — the page: one canvas, one module script.
- `game/src/main.js` — boot and the one loop: input, fixed steps, paint.
- `game/src/config.js` — tunables: materials, tools, presets, challenges.
- `game/src/physics.js` — the engine: circles and oriented boxes, impulses, ropes, pins, rockets, bombs.
- `game/src/world.js` — the sandbox: spawning, presets, challenges, scoring.
- `game/src/render.js` — everything seen: sky, parts, toolbar, HUD, banners.
- `game/src/input.js` — mouse, touch and keyboard; toolbar hit-testing; dragging.
- `game/src/sound.js` — the synth: thuds, booms, blips and a fanfare.
- `game/src/shots.js` — the four posed moments the screenshots are taken from.
- `game/src/random.js` — the seeded generator behind staged scenes.
- `main.ts` — the hand-in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts` library.
- `screenshots/` — four real renders of the game: catapult launch, tower collapse, rocket car mid-flight, challenge clear.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
