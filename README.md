# PROJECT PEARROT (Stage 1)

VR movement prototype for Meta Quest 3S. A-Frame 1.8.0, Three.js and WebXR. No build step: upload the files and open the page.

| File | Job |
| --- | --- |
| `index.html` | Page, loading screen, Enter VR button |
| `main.js` | Connects everything, runs each frame |
| `settings.js` | Every number worth tuning |
| `locomotion.js` | Arm movement and body collision |
| `pears.js` | Grab, throw and roll physics |
| `input.js` | Headset, controller and hand tracking input |
| `level.js` | The level: shapes, colours, lantern positions |
| `scenery.js` / `sculpt.js` / `math.js` | Mesh building and baked light |
| `bird.js` / `avatar.js` | The bird's shape / its animation |
| `materials.js` / `sky.js` | Shaders / sky, moon, shadows |
| `tests.mjs` | Physics checks: `node tests.mjs` |

Controls in VR: push off surfaces with your hands. Grip or trigger grabs. Right stick snap-turns.
VR only: there is no flat-screen mode.
Add `?debug` to the address to show the frame rate inside the headset.
