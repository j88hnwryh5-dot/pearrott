# PROJECT PEARROT

An online VR horror game for Meta Quest 3S. No legs, no mercy.

**Play:** open the GitHub Pages address in the Quest browser and pull the trigger anywhere on the page. You are in the lobby straight away. (Web browsers do not let a page start VR without one press.) The first visit builds the areas; after that they are kept on the headset and load much faster, until the game is updated. Seven areas lead off it by tunnel: Mansion, Caves, Forest, Pizzeria, Carnival, Orchard and Circus. The lift goes to the Hospital, Harbour, Museum, Peak, Subway and Swamp, and down to the LOWER LOBBY. Walk in and touch a button. Each player rides by themselves, and not during a match.

## Controls
- **Move:** push off the ground and walls with your hands. Slam both down to jump.
- **Fly:** spread your arms and flap. Hold them out to glide. Dip a wing to steer.
- **Turn:** right stick.
- **Pears:** grip to pick up, swing and let go to throw.
- **Flashlight:** X turns it on and off (A if you are left-handed). It shines where your wing points; HEAD LIGHT on the CONTROLS page makes it follow your eyes instead. It lasts about 2 minutes and fills up while it is off. Monsters see a bird with a light from further away.
- **Buttons and keys:** touch them with the tip of your wing (the small gold dot).

## The lobby
- **Computer:** rooms, public servers (with the game and map each one is playing), games, quests, profile, name, colour, voice, players, turning, controls, comfort, view, sound, monsters, graphics and mods. The blue arrows change page.
- **Shop:** its own big round room, between the Caves and the Forest, through the opening with the striped awning. Sixteen stands hold hats, faces, neck things, whole outfits, gloves and effects. Touch something on a stand to see it at the counter, try things on the model and buy them with PEAR COINS. Buying takes two presses. MINE shows everything you own. SPECIAL has effects that float around you. Things marked LIMITED are only sold in certain months, but you keep them for good.
- **Podiums:** one each for REGULAR, BE THE MONSTER, IMPOSTER, SANDBOX, INFECTION, HOT PEAR, PEAR RUSH, FREEZE TAG and LIGHTS OUT. Touch PLAY on the desk in front. MAP picks where the match is.
- **Toys:** pear hoop, swinging targets, trampoline, and a plush monster to punch. Pears go back to their trays by themselves.
- **Quest board:** three quests a day and three harder ones each week, the same for everybody, with a bonus for all three. Collect what you earned on the shelf under the board, or on the computer's QUESTS page. Anything you forget to collect is paid when the day or week ends. Daily quests can all be done alone; some weekly ones need a game.
- **Coins:** 100 a day, 30 for escaping a chase, 15 for hitting a monster with a pear, 10 for every 30 seconds out in the areas.

## The lower lobby
Take the lift to LOWER LOBBY. It is the same lobby and every map again, but mossy, bloody and dark. Only a few lamps still work, faintly, and they flicker. You need your flashlight all the time down there. The lift on that floor goes back up. From the lower lobby the lift also goes to the dark versions of its maps.

Players upstairs and downstairs cannot see or hear each other. The shop and games are only upstairs. Blood down there follows the GORE setting; the moss stays.

**Power cuts:** now and then the lamps in an ordinary map go out for a short time. POWER CUTS on the VIEW page turns that off.

## Your own server
`server.js` is the game server. GitHub Pages cannot run it, so it lives on [Render](https://render.com), which has a free plan.

1. Upload all the files to GitHub first.
2. Open `https://render.com/deploy?repo=https://github.com/j88hnwryh5-dot/pearrott`, sign in and approve it.
3. When Render says **Live**, check the address is `pearrot-j88hnwryh5.onrender.com`. If it is different, put the real one in `settings.js` next to `server:`.

The free server sleeps after 15 quiet minutes and takes about a minute to wake. It stores nothing. Only pages on the address in `render.yaml` (`ORIGINS`) may use it: change that if the game moves.

## Online
With the server running, everything goes through it, voices too. Without it, players connect directly to each other using [PeerJS](https://peerjs.com) and its free matchmaking server, which some home and school networks block. The computer's ROOM page says which one you are using. Everybody in a room needs the same one. Up to 8 players share a room. On direct connections, players in the same room can technically find out each other's internet address. Saves are kept by the browser on each headset: clearing its data erases them. Players pass through each other on purpose, so nobody can be blocked in a doorway.

## Game modes
The room's host starts them at the podiums in the lobby, or on the computer's GAME page. If somebody else presses PLAY, the host is told.

**Back to regular:** press PLAY on the REGULAR podium, hold Y for about two seconds, press the blue panel where you start in a map (twice), or use the computer. When the host does it the match ends for everybody; anybody else just leaves.
- **Regular**: explore the maps. Each visit to a map picks a random monster, never the same one twice running in that map. The computer's MONSTERS page can fix it to one kind.
- **Be the Monster** (2+ players): one player hunts the rest for 5 minutes, after 20 seconds to hide. Birds have two hearts, and wings tire after about 7 seconds in the air.
- **Imposter** (3+): one secret shapeshifter. X changes shape. Squeeze a body to report it, or press CALL A MEETING where you start (once each). A tie votes nobody out. Birds also win after 8 minutes.
- **Infection** (2+): one monster. Everybody it catches becomes a monster too. Birds win if anybody is left after 4 minutes.
- **Hot Pear** (2+): one bird holds a burning pear. Touch somebody to pass it on before it goes off. Last one standing wins.
- **Pear Rush** (1+): 3 minutes to grab golden pears while a wild monster hunts you. Being caught costs two pears.
- **Freeze Tag** (3+): a monster freezes birds into ice. A bird that touches a frozen one thaws it.
- **Lights Out** (1+): survive 4 minutes on the lower floor of a map with a wild monster. Your flashlight runs down faster, so find the glowing batteries.

## Monsters with tools
These all give a warning first. They are in every map in regular play, on the MONSTERS page, and in the shop.

- **The Gunslinger:** a red line shows where his gun points. Move before he fires. Two hits and you are caught; a hit heals after about 20 seconds.
- **The Fry Cook:** flips you into the air with his spatula before he can catch you. Fly away before you land.
- **The Plumber:** his plunger sticks to you and pulls you in. Flap hard to tear it off.
- **The Carpenter:** when he lifts his hammer, get off the ground, or the slam dazes you for a second.
- **The Spider:** drops on you from the ceiling, and spits webs. Flap hard to shake a web off.
- **The Lumberjack:** his chainsaw cuts close to him, and he opens hiding places with it. Keep running.
- **The Stoker:** breathes fire from his arm, and the floor goes on burning. Do not run in a straight line, and keep off the flames.
- **The Beekeeper:** sends bees after you. Fly fast, or get into water.

When you ARE one of them, A (or both fists together) uses the tool.
- **Sandbox** (1+, private or offline): Y opens the menu with a BUILD page. Trigger places a shape, B removes the one you point at. 120 shapes at most; they are not saved. FURNITURE has sofas, lamps, trees and more. With nothing chosen, squeeze a shape or a piece of furniture to carry it, and let go while moving to throw it. WORLD changes the light, mist and gravity for everybody, and adds up to five monsters in the area you are standing in.

Monsters (shop, MONSTER tab): The Monster leaps with A, The Blind One sees only noise but kills with one touch, The Reaper has a scythe arm and vanishes for 6 seconds with A. The Scarecrow is fast but cannot move while a bird looks at it, and The Rotten One hops with A. The Mummy smells every bird for a few seconds with A, The Doll leaps and The Yeti charges. The Matron charges with A, and The Drowned One's light shows him every bird for 4 seconds with A. Duck for real to squeeze into low places. With bare hands, hold both fists together instead of pressing A or X.

If the host leaves, the match ends. The host's headset is the referee, so a cheating host could cheat.

## Monsters in regular play
| Monster | How to survive |
|---|---|
| The Monster | Stare to stop it, but not for long |
| The Blind One | It cannot see. Be quiet |
| The Reaper | It turns invisible. Listen for whispers |
| The Scarecrow | It only moves when nobody is looking |
| The Rotten One | It hops. Move while it gathers itself |
| The Matron | She only sees you move. Freeze, and stay quiet |
| The Drowned One | He is slow, but he hardly ever gives up. Keep moving |
| The Mummy | It smells you every few seconds, even if you are silent. Keep moving, or get in a den |
| The Doll | She stands still while everybody stands still. Do not wait too long, she cheats |
| The Yeti | He roars, then charges in a straight line. Step aside near a wall and he knocks himself out |
| The Mimic | It copies a bird. It drops the act within seconds of being alone with you, so stay with friends |

**Dens:** six to eight hiding places in every map (wardrobes, lockers, crates, booths, hollow stumps and rocks), closed by a curtain. Get in while it cannot see you and stay quiet. If it saw you go in, or hears you, it drags you out.

## Voice chat
Your microphone is off until you turn it on at the computer (VOICE page). NEARBY reaches about 20 metres; WHOLE ROOM reaches everyone. Speech travels through the game server like everything else, so it works on any network the game works on. It is squeezed to about 8 KB a second, sent only while you are talking, sent only to players who are near enough to hear it, and never recorded. In a private room you hear friends even if your own microphone is off. In a public room you hear nobody until you turn your own voice on. During a match it is always NEARBY, except in meetings. Ghosts are heard only by ghosts. On the PLAYERS page, a number mutes that player; press it again to hide them completely, and again to go back to normal. Click either thumbstick to mute yourself at any moment.

The headset has to ask for the microphone once, and it cannot ask inside VR. Pick NEARBY, press it again when the screen tells you to, and the game leaves VR. Pull the trigger and choose ALLOW.

Beaks open with how loud each person is talking, and little feathers fly out. The Mimic moves its mouth too, but no voice comes out.

## Water
The harbour, the swamp, the forest pond and the cave lakes are deep enough to swim in. You float with your eyes just above the surface. Pull your arms through the water to move; look and pull downwards to dive. To climb out, grab the edge. Monsters wade along the bottom, so water is not a safe place. The numbers are under `swim` in `settings.js`.

## Quest 2
A Quest 2 starts on LOW by itself. LOW uses simpler models and surfaces, no moving shadows and a closer mist, with exactly the same maps and walls. You can pick another level on the GRAPHICS page; close the page and open it again to finish changing to or from LOW.

## Graphics
The GRAPHICS page has low, medium, high (the start setting) and ultra. Sharpness changes the next time you enter VR; the rest changes at once. If the headset cannot keep up, the game turns some detail off by itself. The numbers are in `settings.js` under `quality`.

## Mod menu
On the computer, go to MODS, type a secret code and press ENTER. There are two: one makes you the OWNER, the other makes you an ADMIN. To change from one to the other, press OPTION 3 (lock), then type the other code. After that, Y on the left controller opens and closes the menu on your left wing; press it with your right wing tip.

Mods work when you play alone and in private rooms. They are always off in public servers. In a private room, the mods that control monsters only work if your headset is the one running them in that area.

The codes are a toy lock, not security. This website's files are public, so somebody determined could work it out.

## Owner and admin menus
The owner's code gives an OWNER page in the mod menu and a gold OWNER badge above your name. The admin code gives an ADMIN page and a blue ADMIN badge. Everybody in the room sees the badges, in public servers too. Anyone you give a code to gets what it gives.

| | Owner | Admin |
|---|---|---|
| Mod menu, soundboard, ghost menu, practice bird | Yes | Yes |
| Kick | Anybody but another owner | Ordinary players only |
| Ban and unban | Yes | No |
| Be a monster outside a match | Yes | No |

- **KICK**: removes a player. They cannot come back for a minute. **BAN**: press twice. They cannot join any room you are in until you press UNBAN. Both also work in public servers and during matches. Owners cannot remove other owners.
- **BE**: turns you into the Hunter, the Blind One or the Reaper outside a match. Alone or in private rooms only.
- **PRACTICE BIRD**: a bird only you can see, for trying out your claws.

- **SCARY SOUNDBOARD**: 15 sounds. Pick who hears them and where they come from: behind them, all around them, or from you.
- **GHOST MENU**: be invisible and fly through walls, appear behind somebody, ghost words, footsteps, a tap on the wing, flickering lights, lights out, flying pears, and a figure in the dark. Alone, everything is tested on yourself.

Haunting only works in private rooms, outside matches. Anyone can stop these tricks by hiding them on the computer's PLAYERS page. With JUMPSCARES off, sounds are quieter and the figure never appears. The lights flash under two times a second, for people sensitive to flashing.

Limits: there is no central server, so a ban only works in rooms where an owner who banned them is, or has been since the room opened. A banned player who clears their browser data looks like somebody new.

## Tearing birds apart
As the Hunter, reach out slowly and squeeze to grab a bird. Grab with the other claw as well and pull your hands apart. Swinging an open claw only cuts. The Reaper grabs with the left hand, then swings the scythe. The Blind One kills by touch. A grabbed bird has 3.5 seconds to shake its arms and get away.
Blood pools spread, run down walls and drip from ceilings. Anyone who treads in it leaves prints, a hurt bird leaves a trail, and the monster that did it stays bloody for a few minutes.

GORE can be turned off on the computer's COMFORT page. Public servers only ever show feathers, because strangers of any age may be there.

## Weapons, arms, punches and kill scenes
- Playing as a monster: **A uses the weapon**. B is the second power of the nurse (charge), the fisherman (find birds) and the Reaper (vanish). Bare hands: hold both fists together briefly for A, longer for B.
- **Tear an arm off:** squeeze on a wing and yank. The bird lives with one arm and cannot fly or glide. It grows back in the lobby, or when the match ends. Losing the second arm as well kills.
- **Head and spine:** one claw on the head, one on the body, pull apart. Both claws on the same part tears the bird in half, as before.
- **Punching another bird** opens a wound that closes after 45 seconds. It never does any damage.
- Blood only shows in private rooms and offline, and only with GORE on. Public servers get feathers.
- When a monster catches you, it lifts you up and kills you with its own weapon (`kill.js`). Turn JUMPSCARES off for a plain fade.

## Roller coaster
In the carnival. The train waits 14 seconds at the station: stand next to a car and squeeze to sit down. A jumps off. Nothing can catch you on the ride. The view turns with the track but never tips or rolls. Everybody in a room sees the same train.

## Music and places
Each place has its own background sound, and the lobby, mansion, pizzeria, carnival and circus have a piano. The tunes were written for this game and are played note by note on recordings of a real piano. Low, fast notes mean something is chasing you. The SOUND page has separate levels for everything, music, effects and other players.

## Left-handed players
Turn on LEFT HANDED on the CONTROLS page. The stick, the buttons and the menu hand swap over: where this page says A, B, X or Y, use X, Y, A or B.

## Files
| File | What it does |
|---|---|
| `index.html`, `main.js` | The page and the game loop |
| `settings.js` | Every number worth changing, including each difficulty |
| `world.js` | The lobby, the tunnels, and where each area sits |
| `level.js`, `map-*.js`, `mapkit.js`, `nav.js` | The areas, their building pieces, and where enemies can walk. `map-more.js` holds the far half of each map |
| `blind.js`, `shapes-new.js`, `shapes-deep.js` | Models for the Blind One, the Scarecrow, the Rotten One, the podium figures, the Matron and the Drowned One |
| `lift.js`, `liftcar.js`, `beam.js` | The lift's cabins, its doors and ride, and the lighthouse's light |
| `plants.js`, `furnish.js`, `map-dress.js` | Grass, leaves and ivy; furniture; and where it all goes |
| `kinds.js`, `roam.js` | How each monster behaves, and drawing the ones that are not the original |
| `map-dens.js` | Hiding places |
| `map-museum.js`, `map-peak.js`, `map-subway.js`, `map-swamp.js` | The maps you reach by lift |
| `map-deep.js` | The lower half of the Caves |
| `below.js` | The lower lobby and the dark versions of the maps |
| `power.js` | The flashlight, and power cuts |
| `shapes-wild.js`, `hazards-wild.js` | The Spider, Lumberjack, Stoker and Beekeeper, and their webs, saw, fire and bees |
| `shapes-more.js` | Models for the Mummy, the Doll and the Yeti |
| `trails.js` | Effects that float around birds, and the snow on the Peak |
| `podium.js`, `toys.js`, `quests.js` | The lobby's podiums, toys and daily quests |
| `worker.js` | Builds areas in the background while you play |
| `net.js`, `players.js`, `puppets.js` | Online rooms, other players, shared monsters |
| `owner.js`, `grip.js`, `gore.js`, `photos.js` | Owner page, grabbing rules, gore, surface photos |
| `haunt.js`, `tricks.js` | Soundboard and ghost menu, and the checks on what they send |
| `save.js`, `items.js`, `cosmetics.js`, `cosmetics-more.js` | Saving, the shop's stock, cosmetic shapes |
| `shapes-tools.js`, `specials.js`, `hazards.js` | The four monsters with tools: their models, when they use them, and what it does to you |
| `party.js` | Infection, Hot Pear and Pear Rush |
| `match.js`, `modes.js`, `hud.js` | The referee, what each headset does with it, and words in view |
| `beasts.js`, `build.js` | The playable monsters, and their size and pace |
| `blocks.js`, `furniture.js`, `sandbox.js` | Sandbox shapes and furniture; carrying, extra monsters and changing the world |
| `score.js` | Music and the sound of each place |
| `trails.js` | The effects birds can wear |
| `voice.js`, `chatter.js` | Voice chat, and squeezing speech small enough to send |
| `swim.js`, `splash.js` | Swimming, and the splashes |
| `bump.js` | Keeps monsters outside solid things |
| `lean.js` | The lighter version for Quest 2 |
| `mods.js`, `modmenu.js` | What every mod does, and the menu you hold |
| `computer.js`, `board.js` | The computer, the shop, and touch buttons |
| `hunter.js`, `hunterbody.js`, `mimic.js`, `mimicbody.js`, `game.js` | The monster, the Mimic, and the rules |
| `locomotion.js`, `flight.js`, `pears.js`, `input.js` | Movement, flying, pears, controllers |
| `avatar.js`, `bird.js` | The birds |
| `scenery.js`, `sculpt.js`, `materials.js`, `sky.js`, `extras.js`, `fade.js`, `math.js` | Graphics |
| `sound.js` | Downloads and plays recordings |
| `tests.mjs`, `tests-net.mjs`, `tests-peer.mjs` | Automated checks: `node tests.mjs` and `node tests-net.mjs` |

Add `?debug` to the address to see the frame rate.

## Surface photos
Brick, wood, rock, bark, moss, rust, plaster, linen, leather and concrete photos come from [Poly Haven](https://polyhaven.com) and are CC0 (free for any use). Each headset downloads them once, about 8 MB. If they cannot be loaded, or GRAPHICS is on LOW, the game uses its own drawn surfaces.

## Sound credits
Most sounds are from **Oculus Audio Pack 01** by Oculus VR, LLC, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), adjusted for this game. Keep this credit. The piano is the **Meta Piano** from the same collection (CC0). Wing, heartbeat, wind, owl, wolf, seagull, bell, drip and fire recordings are CC0, from authors on OpenGameArt and Freesound.
