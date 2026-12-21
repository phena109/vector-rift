# Vector Rift

Vector Rift is a side-scrolling dodge game. The corridor scrolls right to left. You steer a ship up and down, collect mint orbs, and reach the flare gate at the end of the sector. Clearing the gate starts the next sector on the same seed.

The score rises with distance. An orb adds 100. A boost pad adds 40. Clearing a sector adds 500. The HUD shows the score, the level, the seed, and sector progress.

## Controls

- Arrows or W and S move the ship up and down. A moves up and D moves down.
- Space or Shift dashes in the current direction.
- Tap or hold on the playfield. The ship moves toward the pointer and keeps that target after you release.
- R restarts the current sector.
- Esc returns to the menu.
- Enter or Space starts a run from the menu. A tap away from the seed and level controls starts a run too.
- On the menu, click the seed and type to change it. Digits edit the level. Minus and plus step the level by one.

## File layout

- `index.html` loads `./vendor/phaser.min.js`, then `./src/main.js` as a module.
- `vendor/phaser.min.js` is Phaser 3.90.0.
- `src/palette.js` is the only place colours are defined. There are six.
- `src/rng.js` hashes a seed and returns a seeded number stream.
- `src/difficulty.js` maps a level to spawn rate, obstacle density, and speed.
- `src/levels.js` builds one sector from a seed and a level.
- `src/sim.js` steps a run. Collision, scoring, death, and sector advance live here.
- `src/storage.js` stores the high score in localStorage.
- `src/scenes/menu.js` and `src/scenes/play.js` are the Phaser scenes.
- `src/main.js` creates the game at 960 by 540 with scale mode FIT.
- `tests/` contains the node tests.

## Run locally

From this directory, start a static server.

```
python3 -m http.server 8765
```

Open http://localhost:8765/.

To mimic GitHub Pages, run the same command from the parent directory and open http://localhost:8765/vector-rift/.

Do not open `index.html` as a file. The page is an ES module and needs HTTP.

## Deploy on GitHub Pages

1. Push the `main` branch.
2. Open the repo Settings, then Pages.
3. Set the source to Deploy from a branch.
4. Choose branch `main` and folder `/ (root)`.
5. Save.

The site is https://phena109.github.io/vector-rift/.

## Difficulty

Level 1 uses these bases.

- spawn rate is 1
- obstacle density is 0.55
- speed multiplier is 1

Each later level multiplies the previous value. The growth is compound.

- spawn rate grows by 0.45% per level
- obstacle density grows by 0.50% per level
- speed grows by 0.40% per level

The formula is `base * (1 + growth) ^ (level - 1)`. The products are not capped. Levels above 9999 are treated as 9999, because a larger exponent overflows a floating-point number. Inside 1 through 9999 the formula is unchanged.

The generator still leaves a gap the ship can reach. Column spacing and gap height shrink as the curve rises, and they stop shrinking once the ship would not have time to move.

## Seeds

`generateLevel(seed, level)` does not use `Math.random`. The same seed and level always rebuild the same sector. A different seed or a different level builds a different sector. The default seed is `RIFT`. The default level is 1.

Set both on the menu, then start. To replay without the menu, open the game with a query string.

```
?seed=RIFT&level=2
```

You can pass either parameter alone. The missing one stays at the default. The page starts in that sector.

## High score

The menu hides the high score until you ask for it. The page does not show how.

Long-press the title or the emblem for 1.2 seconds. Releasing early cancels the gesture. Moving the pointer away cancels it too. Holding H for 1.2 seconds on the menu does the same thing.

The menu then shows `HIGH SCORE: N`. That number is the localStorage value `vector-rift.highScore`. The next visit to the menu hides it again.

The game writes the key when you hit a hazard, clear a sector, press R, or leave with Esc. It keeps the maximum.

## Tests

Run the suite from this directory.

```
node --test
```

`npm test` runs the same command. There are no package dependencies.

The tests check that a seed and level rebuild the same sector, that other pairs differ, and that levels 1 through 500 grow by the constant compound ratio. They check that generated sectors stay inside the corridor, place orbs, and keep a gap the ship can reach. They also check that `recordScore` writes localStorage, keeps the max, and does not touch sessionStorage.
