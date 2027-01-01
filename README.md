# PROJECT PEARROT (Stage 1)

VR movement prototype for Meta Quest 3S. A-Frame 1.8.0, Three.js and WebXR. No build step: upload the files and open the page.

| File | Job |
| --- | --- |
| `index.html` | Page, loading screen, touch buttons |
| `main.js` | Connects everything, runs each frame |
| `settings.js` | Every number worth tuning |
| `locomotion.js` | Arm movement and body collision |
| `pears.js` | Grab, throw and roll physics |
| `input.js` / `touch.js` / `simhands.js` | Headset input / iPad input / simulated arms |
| `level.js` | The level: shapes, colours, lantern positions |
| `scenery.js` / `sculpt.js` / `math.js` | Mesh building and baked light |
| `bird.js` / `avatar.js` | The bird's shape / its animation |
| `materials.js` / `sky.js` | Shaders / sky, moon, shadows |
| `tests.mjs` | Physics checks: `node tests.mjs` |

Controls in VR: push off surfaces with your hands. Grip or trigger grabs. Right stick snap-turns.
Controls on a keyboard: WASD, Space to hop, E to grab, drag to look.
Add `?debug` to the address to show frame rate.
