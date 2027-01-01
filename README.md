# PROJECT PEARROT (Stage 4)

VR horror game for Meta Quest 3S. A-Frame 1.8.0, Three.js and WebXR. No build step: upload the files and open the page.

| File | Job |
| --- | --- |
| `index.html` | Page, loading screen, Enter VR button |
| `main.js` | Connects everything, runs each frame |
| `settings.js` | Every number worth tuning |
| `locomotion.js` | Arm movement and body collision |
| `flight.js` | Flapping and gliding |
| `game.js` | The rules: decoys, omens, being caught |
| `hunter.js` / `hunterbody.js` | The hunter's brain / its look |
| `fade.js` | Fade to black |
| `sound.js` | Loads and plays the recorded sounds |
| `extras.js` | Comfort tunnel, far horizon |
| `pears.js` | Grab, throw and roll physics |
| `input.js` | Headset, controller and hand tracking input |
| `level.js` | The level: shapes, colours, lantern positions |
| `scenery.js` / `sculpt.js` / `math.js` | Mesh building and baked light |
| `bird.js` / `avatar.js` | The bird's shape / its animation |
| `materials.js` / `sky.js` | Shaders / sky, moon, shadows |
| `tests.mjs` | Physics checks: `node tests.mjs` |

Controls in VR: push off surfaces with your hands. Hold your arms out and sweep both down to flap. Keep them out to glide, and dip one to steer. Grip or trigger grabs. Right stick snap-turns.
VR only: there is no flat-screen mode.
Add `?debug` to the address to show the frame rate inside the headset.

## Sound credits

- "Oculus Audio Pack 01" by Oculus VR, LLC (https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Files renamed to the UCS naming convention; OGG previews transcoded from the original WAVs. Pitch and volume are adjusted in this game. Keep this credit if you share the game.
- Wing flap, heartbeat and wind: CC0 recordings by OpenGameArt authors, collected at https://github.com/ChrisWu132/game-sfx
