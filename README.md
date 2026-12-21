# Vector Rift

Vector Rift is a dodge game for a phone. The ship flies a corridor, collects mint orbs, and reaches the flare gate at the end of the sector. Clearing the gate starts the next sector on the same seed.

Hold the phone upright and the rift scrolls down the screen. Hazards come from the top. The ship sits near the bottom and steers left and right. Turn the phone sideways and the corridor scrolls right to left, the way the world is stored. The ship then steers up and down. Turning the phone during a run keeps the sector, the score, and the ship's place in the corridor. The view refits. A square window uses the sideways layout.

The score rises with distance. An orb adds 100. A boost pad adds 40. Clearing a sector adds 500. The HUD shows the score, the level, the seed, and sector progress.

## Controls

Play needs only a finger.

On the menu:

- Tap START, or tap the empty space around the controls. That starts the sector.
- A short tap on the title or the emblem does nothing. Hold either one for 1.2 seconds to reveal the high score. Sliding more than about 48 pixels cancels the hold.
- The seed buttons step through a fixed list of words. RANDOM picks another word from that list.
- Minus and plus change the level.

During a run:

- Drag on the playfield. The ship follows the drag along the corridor's width. In portrait that is left and right. In landscape that is up and down. The finger can sit anywhere. The ship stays visible.
- Tap DASH. The button is the flare rectangle at the lower right. A second finger, while the first is still steering, dashes too. The burst goes in the direction of the latest drag. With no drag yet, the first dash moves toward the right in portrait and toward the bottom in landscape.
- Tap RESTART to restart the current sector. The button sits at the upper right.
- Tap MENU to return to the menu. The button sits at the upper left.
- After a hit, tap anywhere to restart at once. The sector also resets itself after about 0.8 seconds.
- After a sector clear, tap to continue. RESTART during that pause restarts the sector you just cleared.

A keyboard still works when one is attached.

- In portrait, the left arrow, A, the up arrow, and W move left. The right arrow, D, the down arrow, and S move right.
- In landscape, the up arrow, W, and A move up. The down arrow, S, and D move down.
- Space or Shift dashes.
- R restarts the sector. Esc returns to the menu.
- Enter or Space starts from the menu.
- Tap the seed label, then type. Digits edit the level when the seed is not being typed. Minus and plus step the level. Holding H for 1.2 seconds reveals the high score.

## Phone page

The page is static. Scripts use relative paths (`./vendor/phaser.min.js`, `./src/main.js`), so the game loads from a project folder as well as from a domain root.

The viewport uses `viewport-fit=cover`. The page sets `overscroll-behavior: none`, `touch-action: none`, and disables text selection and the touch callout. A long-press does not open the browser menu. HUD and buttons sit inside `env(safe-area-inset-*)`, so a notch does not cover them.

The canvas fills the window. `src/layout.js` maps the fixed world onto that canvas. Portrait scales the play corridor, from the top lane to the bottom lane, across the width, and the travel length along the height. Landscape scales the full 960 by 540 world into the safe rectangle. Buttons are at least 44 pixels tall. HUD type is about 18 pixels or larger on a 390-wide phone.

## File layout

- `index.html` loads `./vendor/phaser.min.js`, then `./src/main.js` as a module.
- `vendor/phaser.min.js` is Phaser 3.90.0.
- `src/palette.js` is the only place colours are defined. There are six.
- `src/rng.js` hashes a seed and returns a seeded number stream.
- `src/difficulty.js` maps a level to spawn rate, obstacle density, and speed.
- `src/levels.js` builds one sector from a seed and a level.
- `src/sim.js` steps a run. Collision, scoring, death, and sector advance live here.
- `src/layout.js` turns world coordinates into screen coordinates for the current orientation.
- `src/seeds.js` is the word list the menu cycles.
- `src/insets.js` reads the safe-area padding.
- `src/storage.js` stores the high score in localStorage.
- `src/scenes/menu.js` and `src/scenes/play.js` are the Phaser scenes.
- `src/main.js` creates the game at the window size with scale mode RESIZE.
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

The menu buttons cycle `RIFT`, `NOVA`, `ION`, `FLUX`, `VEIL`, `APEX`, `DRIFT`, `PULSE`, `HALO`, `ECHO`, `QUARK`, `NYX`, `BOLT`, `GLYPH`, `ORBIT`, and `SHADE`. RANDOM stays on that list and skips the word already showing. The pick comes from `crypto.getRandomValues`, or from the clock when that API is missing. Level generation keeps using the seeded stream.

Tap the seed label to type any other seed, up to 16 characters. Set the level, then start.

To replay without the menu, open the game with a query string.

```
?seed=RIFT&level=2
```

You can pass either parameter alone. The missing one stays at the default. The page starts in that sector.

## High score

The menu hides the high score until you ask for it.

Long-press the title or the emblem for 1.2 seconds. Releasing early cancels the gesture. Moving more than about 48 CSS pixels cancels it too. Holding H for 1.2 seconds on the menu does the same thing.

The menu then shows `HIGH SCORE: N`. That number is the localStorage value `vector-rift.highScore`. The next visit to the menu hides it again.

The game writes the key when you hit a hazard, clear a sector, restart, or leave for the menu. It keeps the maximum.

## Tests

Run the suite from this directory.

```
node --test
```

`npm test` runs the same command. There are no package dependencies.

The tests check that a seed and level rebuild the same sector, that other pairs differ, and that levels 1 through 500 grow by the constant compound ratio. They check that generated sectors stay inside the corridor, place orbs, and keep a gap the ship can reach. They check the portrait and landscape transform, the on-screen button sizes, and the seed list. They also check that `recordScore` writes localStorage, keeps the max, and does not touch sessionStorage.
