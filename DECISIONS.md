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
