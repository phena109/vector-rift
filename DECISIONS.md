# Decisions

| decision | why |
| --- | --- |
| Pure modules own generation, difficulty, storage, and the play step. Phaser scenes draw and read input. | Node tests and the browser then share one level and one collision rule. |
| Difficulty stays an uncapped compound curve. The generator floors gap height and column spacing. | The curve itself should keep growing, and the ship still needs a lane it can reach. |
| Level 1 openings always contain the corridor midline, with margin for the ship. | Holding still clears the first sector. Moving is how you pick up orbs and boost pads. |
| High score is localStorage key `vector-rift.highScore`. The menu reads it only after the secret gesture. | The score stays hidden until a 1.2 s title press or holding H. |
| Colours are defined in `src/palette.js`. The page background repeats void. | The letterbox matches before the module runs. A test checks HTML hexes against the palette. |
| Bursts use evenly spaced angles. | `src` does not call Math.random, so generation cannot pick it up by accident. |
| A run is one phase: play, death, or clear. | Restart, the 0.8 s timer, and the next sector share one step function. |
| Lane shifts use half the open time between columns. | A frame at 30 Hz can still reach the next opening. |
| Bars are solid slabs with an inset line. | A dark stripe would look open and still count as a hit. |
| Levels above 9999 clamp to 9999. | Past that, the compound curve overflows a float. The curve itself has no cap inside the range. |
| Portrait rotates the world view 90° clockwise in `layout.js` and scales the play corridor (lane span by travel length) into the phone. The simulation stays in travel by cross. A square view stays landscape. | Collisions, the generator, and the difficulty curve stay on one coordinate system. |
| Touch steer is a relative drag along the cross axis. The simulation still chases `targetY`. | The finger can rest anywhere, and the ship stays visible in both orientations. |
| A touch dash uses the latest cross direction, or +1 when there has been no drag, and clears the aim for the burst. | A dash with direction 0 is a no-op in the step function, and a leftover aim would pull the ship back. |
| Turning the phone reflows the canvas and keeps the run. The active drag pointer is dropped. | World state does not depend on the screen axes. |
| Menu seeds cycle the fixed list in `seeds.js`. RANDOM draws from `crypto.getRandomValues` or the clock. | `src` does not call `Math.random`, so the generator cannot pick it up. |
| The canvas uses scale mode RESIZE and `viewport-fit=cover`. HUD and buttons sit inside the safe-area insets. | The playfield fills the phone, and a notch does not cover the controls. |
| The title long-press cancels after about 48 CSS pixels of movement. | The old 20 game-pixel slop was too tight once the view was no longer a fitted 960 by 540. |
| During a sector clear, RESTART restarts that sector. Any other tap continues. | The step function already treats restart and tap as different inputs. |
| A short tap on the title does nothing. START and empty menu space start the run. | The 1.2 second hold has to finish without the tap also launching the sector. |
| The sector progress track is bone at alpha 0.2, with a mint fill. | The track has to read on the portrait corridor and on the landscape margin. |
