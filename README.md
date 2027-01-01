# PROJECT PEARROT

An online VR horror game for Meta Quest 3S. No legs, no mercy.

**Play:** open the GitHub Pages address in the Quest browser and press **Enter VR**. You start in the lobby. Seven areas lead off it: Mansion, Caves, Forest, Pizzeria, Carnival, Orchard and Circus.

## Controls
- **Move:** push off the ground and walls with your hands. Slam both down to jump.
- **Fly:** spread your arms and flap. Hold them out to glide. Dip a wing to steer.
- **Turn:** right stick.
- **Pears:** grip to pick up, swing and let go to throw.
- **Buttons and keys:** touch them with the tip of your wing (the small gold dot).

## The lobby
- **Computer:** rooms, public servers, name, colour, turning, monsters, sound, comfort, graphics, players and mods. The blue arrows change page.
- **Shop:** try cosmetics on the model and buy them with PEAR COINS.
- **Coins:** 100 a day, 30 for escaping a chase, 15 for hitting a monster with a pear, 10 for every 30 seconds out in the areas.

## Online
Players connect directly to each other using [PeerJS](https://peerjs.com) and its free matchmaking server. Nothing needs setting up. Up to 8 players share a room. Because connections are direct, players in the same room can technically find out each other's internet address. Saves are kept by the browser on each headset: clearing its data erases them.

## Graphics
The GRAPHICS page has low, medium, high (the start setting) and ultra. Sharpness changes the next time you enter VR; the rest changes at once. If the headset cannot keep up, the game turns some detail off by itself. The numbers are in `settings.js` under `quality`.

## Mod menu
On the computer, go to MODS, type the secret code and press ENTER. After that, Y on the left controller opens and closes the menu on your left wing; press it with your right wing tip.

Mods work when you play alone and in private rooms. They are always off in public servers. In a private room, the mods that control monsters only work if your headset is the one running them in that area.

The code is a toy lock, not security. This website's files are public, so somebody determined could work it out.

## Files
| File | What it does |
|---|---|
| `index.html`, `main.js` | The page and the game loop |
| `settings.js` | Every number worth changing, including each difficulty |
| `world.js` | The lobby, the tunnels, and where each area sits |
| `level.js`, `map-*.js`, `mapkit.js`, `nav.js` | The areas, their building pieces, and where enemies can walk |
| `worker.js` | Builds areas in the background while you play |
| `net.js`, `players.js`, `puppets.js` | Online rooms, other players, shared monsters |
| `save.js`, `items.js`, `cosmetics.js` | Saving, the shop's stock, cosmetic shapes |
| `mods.js`, `modmenu.js` | What every mod does, and the menu you hold |
| `computer.js`, `board.js` | The computer, the shop, and touch buttons |
| `hunter.js`, `hunterbody.js`, `mimic.js`, `mimicbody.js`, `game.js` | The monster, the Mimic, and the rules |
| `locomotion.js`, `flight.js`, `pears.js`, `input.js` | Movement, flying, pears, controllers |
| `avatar.js`, `bird.js` | The birds |
| `scenery.js`, `sculpt.js`, `materials.js`, `sky.js`, `extras.js`, `fade.js`, `math.js` | Graphics |
| `sound.js` | Downloads and plays recordings |
| `tests.mjs`, `tests-net.mjs`, `tests-peer.mjs` | Automated checks: `node tests.mjs` and `node tests-net.mjs` |

Add `?debug` to the address to see the frame rate.

## Sound credits
Most sounds are from **Oculus Audio Pack 01** by Oculus VR, LLC, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), adjusted for this game. Keep this credit. Wing, heartbeat and wind recordings are CC0.
