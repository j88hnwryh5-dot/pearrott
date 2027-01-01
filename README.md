# PROJECT PEARROT

A VR horror game for Meta Quest 3S. No legs, no mercy.

**Play:** open the GitHub Pages address in the Quest browser, choose a map, difficulty and enemy, then press **Enter VR**.

## Controls
- **Move:** push off the ground and walls with your hands. Slam both down to jump.
- **Fly:** spread your arms and flap. Hold them out to glide. Dip a wing to steer.
- **Turn:** flick the right stick.
- **Pears:** grip to pick up, swing and let go to throw.

## What hunts you
- **The monster** stops when you look at it, searches hiding places, lunges, and burrows. A pear stuns it.
- **The Mimic** looks and moves like another player. It follows, hides, waves back and waits until you look away. Pears rattle it. If you hit it once it is unmasked, it runs.

## Files
| File | What it does |
|---|---|
| `index.html`, `main.js` | The page, title screen and game loop |
| `settings.js` | Every number worth changing, including each difficulty |
| `level.js` | Loads the chosen map |
| `map-*.js` | The seven maps |
| `mapkit.js`, `nav.js` | Building pieces for maps, and where enemies can walk |
| `hunter.js`, `hunterbody.js` | The monster's mind and body |
| `mimic.js`, `mimicbody.js` | The Mimic's mind and bodies |
| `game.js` | The rules |
| `locomotion.js`, `flight.js`, `pears.js`, `input.js` | Movement, flying, pears, controllers |
| `avatar.js`, `bird.js` | The player |
| `scenery.js`, `sculpt.js`, `materials.js`, `sky.js`, `extras.js`, `fade.js`, `math.js` | Graphics |
| `sound.js` | Downloads and plays recordings |
| `tests.mjs` | Automated checks: `node tests.mjs`, or `node tests.mjs mansion` for one map |

Add `?debug` to the address to see the frame rate, or `?map=mansion` to go straight to a map.

## Sound credits
Most sounds are from **Oculus Audio Pack 01** by Oculus VR, LLC, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), adjusted for this game. Keep this credit. Wing, heartbeat and wind recordings are CC0.
