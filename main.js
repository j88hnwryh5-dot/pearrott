// PROJECT PEARROT. Connects A-Frame, input, physics, the world, other players and visuals.
import { SETTINGS } from './settings.js';
import { World, SPOTS, HUB, SHOP, from } from './world.js';
import { Nav } from './nav.js';
import { Locomotion } from './locomotion.js';
import { Flight } from './flight.js';
import { lean, setLean, slowHeadset } from './lean.js';
import { Swim } from './swim.js';
import { Hazards } from './hazards.js'; import { giveTorn } from './gore.js'; import { giveInsides } from './wounds.js'; import { KillScene, LENGTH } from './kill.js'; import { Ride } from './ride.js'; import { EFFECTS } from './specials.js';
import { Splash } from './splash.js';
import { PearPhysics } from './pears.js';
import { makePear } from './bird.js';
import { worldMaterial, actorMaterial, toGeometry, NearestLamp, lanternLight, worldTime, fineDetail, makeGlows, setGlow, usePhotos, wantPhotos } from './materials.js';
import { loadPhotos } from './photos.js';
import { makeSky, addGlass, addWater } from './sky.js';
import { Avatar } from './avatar.js';
import { Sound, fetchSounds } from './sound.js';
import { makeHorizon, ComfortTunnel } from './extras.js';
import { Game, tuned, danger } from './game.js';
import { Wardrobe } from './roam.js';
import { giveParts } from './beasts.js';
import { KINDS, KIND, cleanWhich, roll } from './kinds.js';
import { denAt } from './map-dens.js';
import { Podiums } from './podium.js';
import { Toys } from './toys.js';
import { LiftCar } from './liftcar.js';
import { Beam } from './beam.js';
import { QUEST_WALL } from './lobby.js';
import { MimicBody } from './mimicbody.js';
import { Fade } from './fade.js';
import { XRInput } from './input.js';
import { Save } from './save.js';
import { Net } from './net.js';
import { Server } from './relay.js';
import { Computer } from './computer.js';
import { ComputerDesk, Shop, Board, QuestBoard } from './board.js';
import { Mods } from './mods.js';
import { Modes } from './modes.js';
import { MODES } from './match.js';
import { Voice } from './voice.js';
import { Score } from './score.js';
import { Torch } from './power.js';
import { Below, isLow } from './below.js';
import { Trails, Snowfall } from './trails.js';
import { Owner } from './owner.js';
import { ModMenu } from './modmenu.js';
import { NameTag, RemotePlayer, packPose } from './players.js';
import { PuppetHunter, PuppetMimic, packHunter, packMimic } from './puppets.js';

const $ = id => document.getElementById(id), DEBUG = new URLSearchParams(location.search).has('debug');
const say = text => { $('status').textContent = text; }, PRESS = 'Pull the trigger to play';
const fail = e => { console.error(e); say('Something went wrong: ' + (e && e.message ? e.message : e)); $('loader').className = 'error'; $('loader').hidden = false; };
addEventListener('error', e => fail(e.error || e.message)); addEventListener('unhandledrejection', e => fail(e.reason));
/** A line under each place's name as you walk in. */
/** Once the graphics chip has a map's corners, the headset need not keep a second copy. Nine maps would fill its memory. */
function forget() { this.array = null; }
const PLACE = { orchard: 'IT WAS BEAUTIFUL ONCE', circus: 'THE SHOW NEVER ENDED', pizzeria: 'SOMEBODY IS STILL COOKING', mansion: 'NOBODY HAS LEFT SINCE 1911', forest: 'STAY NEAR THE LAMPS', carnival: 'THE RIDES STILL TURN AT NIGHT', subway: 'THE LAST TRAIN NEVER CAME OUT', swamp: 'DO NOT FOLLOW THE LIGHTS', caves: 'SOMETHING IS BREATHING DOWN HERE', hospital: 'VISITING HOURS ARE OVER', harbour: 'THE SEA GIVES THEM BACK', museum: 'PLEASE DO NOT WAKE THE EXHIBITS', peak: 'THE LAST LIFT LEFT YEARS AGO' };
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

AFRAME.registerComponent('pearrot-game', {
  init() { this.ready = false; this.time = 0; this.start().catch(fail); },

  /** VR only: without a headset there is nothing to play, so nothing is loaded. */
  async start() {
    const ok = navigator.xr && await navigator.xr.isSessionSupported('immersive-vr').catch(() => false);
    if (!ok) { $('track').hidden = true; say('PEARROT is a VR game. Open this page in the browser on your Meta Quest.'); return; }
    await this.build();
  },

  async build() {
    this.soundFiles = fetchSounds(); this.save = new Save(); const save = this.save.data; if (slowHeadset() && !save.settings.fitted) { save.settings.graphics = 'low'; save.settings.fitted = 1; this.save.write(); } setLean(SETTINGS.quality[save.settings.graphics].light); // a Quest 2 starts on LOW. You can still choose another level
    const scene = (this.scene = this.el.object3D), g = SETTINGS.graphics, renderer = this.el.renderer; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    const world = (this.world = new World()); for (const z of world.zones) z.open = false; // each tunnel opens once its area has been built
    this.lamp = new NearestLamp(world.lanterns); this.ground = worldMaterial({ lamp: this.lamp }); this.blades = worldMaterial({ grain: false, doubleSided: true }); this.sky = makeSky(scene, g, renderer); this.grasses = []; this.flows = [];
    this.horizon = makeHorizon(); scene.add(this.horizon); this.hubGroup = new THREE.Group(); scene.add(this.hubGroup); this.lowerGroup = new THREE.Group(); this.lowerGroup.visible = false; scene.add(this.lowerGroup); this.groups = world.zones.map(z => { const q = new THREE.Group(); q.position.set(z.at[0], 0, z.at[1]); q.rotation.set(0, z.yaw, 0); q.visible = false; scene.add(q); return q; });
    loadPhotos().then(usePhotos).catch(e => console.warn('Keeping the drawn surfaces:', e.message));
    const lobby = this.grow(); // works in the background while everything else is made

    // Mirrors: one in the lobby, one in the orchard.
    const [mx, mz] = from(SPOTS.mirror, HUB - 0.06), face = from(SPOTS.mirror, -1), orchard = world.zones.find(z => z.id === 'orchard'), M = orchard.map.mirror, w = world.turnWorld(orchard, [1, 0, 0]), mirrors = [{ at: [mx, 0, mz], facing: face, width: 1.7, height: 2.05 }, { at: world.toWorld(orchard, [M.x, 0, M.z]), facing: [w[0], w[2]], width: M.width, height: M.height }]; mirrors.forEach(m => addGlass(scene, m));
    this.avatar = new Avatar(scene, this.lamp, { mirrors }); this.avatar.dress(this.save.look);
    this.body = new Locomotion((this.solidAll = (x, y, z) => { let d = world.solid(x, y, z); const b = this.modes && this.modes.blocks; if (b && b.size) d = Math.min(d, b.solid(x, y, z)); return this.lift && this.lift.shut > 0.5 ? Math.min(d, this.lift.solid(x, y, z)) : d; }), { ...SETTINGS.move }, SETTINGS.speed); this.body.flight = new Flight({ ...SETTINGS.fly, ceiling: 4 }, SETTINGS.speed);
    this.body.swim = new Swim(SETTINGS.swim, SETTINGS.speed); this.body.waterAt = p => world.waterAt(p); this.splash = new Splash(scene);
    const spots = world.hub.pears.map(([x, z, y]) => [x, y, z]); this.pearZone = spots.map(() => -1); for (const z of world.zones) for (const [x, q, y] of z.map.pears) { spots.push(world.toWorld(z, [x, y, q])); this.pearZone.push(z.index); } this.base = SETTINGS; this.pears = new PearPhysics(this.solidAll, spots, SETTINGS.hands); this.pears.list.forEach((p, i) => { if (this.pearZone[i] >= 0) p.still = 9; }); // waits for its area to open
    const pearGeo = toGeometry(makePear()), pearSkin = actorMaterial(this.lamp, { roughness: 0.5 }); this.pearMeshes = this.pears.list.map((p, i) => { const m = new THREE.Mesh(pearGeo, pearSkin); m.castShadow = m.receiveShadow = true; m.rotation.set(0, i * 1.7, i % 2 ? 1.3 : 0.15); scene.add(m); return m; });

    // Online
    this.server = new Server(SETTINGS.server, window.Peer); this.net = new Net(window.Peer || this.server.Relay, { choose: say => this.server.choose(say), look: () => this.save.look, rules: () => ({ level: save.settings.level, which: save.settings.which }), card: () => ({ device: save.device, key: save.key, bans: save.bans }) }); this.net.what = () => ({ m: MODES.indexOf(this.modes.v.m) + 1, z: this.modes.v.p === 'idle' || this.modes.sandbox ? -1 : this.modes.v.z }); this.others = new Map(); this.puppets = world.zones.map(z => ({ hunter: new PuppetHunter(z.map.solid), mimic: new PuppetMimic(z.map.solid) })); world.zones.forEach((z, i) => { this.puppets[i + 20] = { hunter: new PuppetHunter(z.map.solid), mimic: new PuppetMimic(z.map.solid) }; }); this.monClock = 0; this.sendEvents = [];
    // Machines in the lobby
    this.computer = new Computer(this.save, this.net, what => this.changed(what)); this.trails = new Trails(scene); this.torch = new Torch(this); this.snowfall = new Snowfall(scene, lean.on ? 110 : 240); this.desk = new ComputerDesk(this.hubGroup, this.computer); this.shop = new Shop(this.hubGroup, this.save, this.lamp, () => this.changed('look')); this.signs();
    this.mods = this.computer.mods = new Mods(this.save, this.net, (id, mod) => this.modAction(id, mod)); this.menu = new ModMenu(scene, this.mods);
    this.bodies = new Wardrobe(scene); this.hunterBody = this.bodies.get('hunter'); this.was = {}; /* what lived in each area last time */ this.mimicBody = new MimicBody(scene, this.lamp); this.scare = -1; this.zone = null; this.game = null;
    this.xr = new XRInput(SETTINGS); this.rig = $('rig').object3D; this.camera = $('camera').object3D; this.tunnel = new ComfortTunnel(this.camera, SETTINGS.comfort); this.fade = new Fade(this.camera); this.mode = 'menu'; this.pose = { head: [0, 0.6, 0], headQuat: new THREE.Quaternion(), velocity: [0, 0, 0], hands: [0, 1].map(() => ({ pos: [0, 0, 0], quat: new THREE.Quaternion(), grip: 0, visible: false })) };
    this.q = new THREE.Quaternion(); this.axis = new THREE.Vector3(); this.q2 = new THREE.Quaternion(); this.changed('turn'); this.changed('comfort'); this.setQuality(); this.tips = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd070, fog: false })); m.visible = false; scene.add(m); return m; });
    this.el.addEventListener('exit-vr', () => { this.mode = 'menu'; this.save.write(); this.net.leave(); this.voice.set(0); if (this.sound) this.sound.context.suspend(); this.wait(); }); addEventListener('pagehide', () => { this.save.write(); this.net.leave(); });
    this.hazards = new Hazards(this); this.kill = new KillScene(this); this.ride = new Ride(this); this.voice = this.computer.voice = new Voice(this.net); this.modes = this.computer.modes = new Modes(this); this.mods.owner = new Owner(this); NameTag.badgeOf = n => { const q = [...this.net.players.values()].find(p => p.look.n === n); return q ? this.net.roleOf(q.id) : n === this.save.data.name ? this.mods.role : ''; };
    this.podiums = new Podiums(this, this.hubGroup); this.toys = new Toys(this, this.hubGroup); this.lift = new LiftCar(this); this.questBoard = new QuestBoard(this.hubGroup, this.save, QUEST_WALL, () => this.changed('paid')); this.modes.pick = Math.min(save.settings.mode, MODES.length - 1); this.modes.hud.quiet = () => !this.save.data.settings.words && !this.modes.playing && this.mode === 'xr'; this.changed('view'); if (this.figures) this.give(this.figures);
    await lobby; const solidThings = new Set(this.hubTiles); this.below = new Below(this, solidThings); this.ready = true; for (const e of ['click', 'keydown']) addEventListener(e, () => this.go());
    const now = navigator.userActivation && navigator.userActivation.isActive, app = 'getDigitalGoodsService' in window; this.wait(); if (now || app) this.go(); // pressed while loading, or opened as an installed app: straight in
  },

  /** Outside VR the page is just a window into the lobby. */
  wait() {
    $('loader').className = 'live'; $('loader').hidden = false; $('track').hidden = true; say(this.pressText || PRESS); this.pressText = ''; this.rig.position.set(...SETTINGS.window.at); this.rig.rotation.set(0, 0, 0); this.avatar.conceal(); this.fade.dark = this.fade.want = 0; this.fade.update(0);
    this.mic = null; if (navigator.permissions) navigator.permissions.query({ name: 'microphone' }).then(p => { this.mic = p; }, () => {});
  },
  /** Any press, anywhere. Browsers refuse to start VR, sound or the microphone without one. */
  async go() {
    if (!this.ready || this.going || this.el.is('vr-mode') || $('loader').className === 'error') return; this.going = true;
    try {
      this.startSound(); const o = this.save.data.settings;
      if (o.voice && !this.voice.mode) { const on = this.voice.set(o.voice); if (!this.mic || this.mic.state !== 'granted') { say('Choose ALLOW so your friends can hear you'); await on; } } // the question is only visible outside VR
      const r = this.el.renderer.xr; if (r.setFramebufferScaleFactor) r.setFramebufferScaleFactor(this.level().sharp); // must happen before VR starts
      await this.el.enterVR();
    } catch (e) { console.warn('VR did not start:', e.message); say(PRESS); } finally { this.going = false; }
  },

  /** Builds the lobby, then every area, in the background while you play. Resolves when the lobby is ready. */
  grow() {
    const world = this.world, order = ['hub', 'body-figures', 'body-scare', 'mansion', 'body-rotten', 'body-reaper', 'body-blind', 'body-matron', 'body-drowned', 'body-gunner', 'body-cook', 'body-plumber', 'body-joiner', 'body-mummy', 'body-doll', 'body-yeti', 'body-spider', 'body-logger', 'body-stoker', 'body-keeper', 'body-torn', 'body-insides', 'lower', 'orchard', 'pizzeria', 'circus', 'carnival', 'hospital', 'caves', 'harbour', 'museum', 'peak', 'subway', 'swamp', 'forest']; let next = 0;
    return new Promise((done, bad) => { const start = () => { const k = new Worker('./worker.js', { type: 'module' }), go = () => { if (next < order.length) k.postMessage({ id: order[next++], cell: SETTINGS.graphics.worldCell, version: window.PEARROT_VERSION, light: lean.on }); else k.postMessage({ done: true }); };
      k.onerror = e => { const err = new Error(e.message || 'The world could not be built'); this.ready ? console.error(err) : bad(err); }; k.onmessage = ({ data: d }) => { if (d.error) { const e = new Error(d.error); this.ready ? console.error(e) : bad(e); return go(); } if (d.progress !== undefined) { if (d.id === 'hub') $('bar').style.width = Math.round(d.progress * 100) + '%'; return; } if (d.meshes) this.give(d); else this.place(d); if (d.id === 'hub') { done(); start(); } go(); }; go(); }; start(); }); // a second worker joins in once the lobby is done
  },
  /** A monster's body or the carved figures have been built. */
  give(d) { const kind = d.id.slice(5); if (kind === 'torn') return giveTorn(d.meshes); if (kind === 'insides') return giveInsides(d.meshes); if (kind !== 'figures') return giveParts(kind, d.meshes); if (!this.toys) { this.figures = d; return; } this.podiums.figures(d.meshes); this.toys.plush(d.meshes.plush); },
  /** An area has been built: put it in the world and open its tunnel. */
  place({ id, made, nav }) {
    const z = this.world.zones.find(q => q.id === id), group = z ? this.groups[z.index] : id === 'lower' ? this.lowerGroup : this.hubGroup, fixed = (mesh, material) => { const g = toGeometry(mesh), m = new THREE.Mesh(g, material); for (const k of [...Object.values(g.attributes), g.index]) if (k && k.onUpload) k.onUpload(forget); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); return m; };
    const tiles = made.tiles.map(t => fixed(t, this.ground)); if (id === 'hub') this.hubTiles = tiles; if (z) z.tiles = tiles.map((m, i) => { const p = made.tiles[i].pos, lo = [1e9, 0, 1e9], hi = [-1e9, 0, -1e9]; for (let k = 0; k < p.length; k += 3) for (const a of [0, 2]) { lo[a] = Math.min(lo[a], p[k + a]); hi[a] = Math.max(hi[a], p[k + a]); } return { m, r: Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) / 2, at: this.world.toWorld(z, [(lo[0] + hi[0]) / 2, 0, (lo[2] + hi[2]) / 2]) }; }); for (const t of made.grass) { const m = fixed(t, this.blades); if (z) { const p = t.pos, lo = [1e9, 0, 1e9], hi = [-1e9, 0, -1e9]; for (let k = 0; k < p.length; k += 3) for (const a of [0, 2]) { lo[a] = Math.min(lo[a], p[k + a]); hi[a] = Math.max(hi[a], p[k + a]); } z.tiles.push({ m, green: true, r: Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) / 2, at: this.world.toWorld(z, [(lo[0] + hi[0]) / 2, 0, (lo[2] + hi[2]) / 2]) }); } m.visible = (this.quality || 0) < 4; this.grasses.push(m); } if (made.lanterns) fixed(made.lanterns, this.blades); const lamps = (z ? z.map : id === 'lower' ? { lanterns: [] } : this.world.hub).lanterns; if (lamps.length) group.add(makeGlows(lamps)); if (!z) return;
    if (z.map.beam) this.beam = new Beam(group, z.map.beam);
    if (z.map.water) this.flows.push(addWater(group, z.map.water, z.map.lanterns, lanternLight)); const n = Object.assign(Object.create(Nav.prototype), nav); z.map.getNav = () => n; z.open = true; if (this.pears) this.wakePears(z); if (this.doors && this.doors[z.index]) this.doors[z.index].visible = false;
  },
  wakePears(z) { this.pears.list.forEach((p, i) => { if (this.pearZone[i] === z.index) p.still = 0; }); },

  /** Name boards over the tunnels, and a shutter across any that are still being built. */
  signs() {
    const t = new Board(this.hubGroup, { deg: 1.4, r: HUB - 0.85, y: 3.5, w: 2.5, h: 0.62, px: 420, clear: true }); t.draw = (g, k) => { g.clearRect(0, 0, 9999, 9999); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${0.5 * k}px ui-rounded, system-ui, sans-serif`; g.lineJoin = 'round'; g.lineWidth = 0.05 * k; g.strokeStyle = '#150d08'; g.strokeText('PEARROT', 1.25 * k, 0.33 * k, 2.4 * k); g.fillStyle = '#c9e07c'; g.fillText('PEARROT', 1.25 * k, 0.33 * k, 2.4 * k); }; t.paint(); const n = new Board(this.hubGroup, { deg: SHOP.deg, r: HUB - 0.3, y: 2.86, w: 1.8, h: 0.38, px: 300 }); n.draw = (g, k) => { g.fillStyle = '#f0e2bf'; g.fillRect(0, 0, 999, 999); g.fillStyle = '#b5482f'; g.font = `800 ${0.25 * k}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SHOP', 0.9 * k, 0.2 * k); }; n.paint();
    this.signBoards = []; this.doors = this.world.zones.map(z => {
      if (z.lift) return { visible: false };
      const s = new Board(this.hubGroup, { deg: z.turn, r: HUB - 0.3, y: 2.86, w: 1.8, h: 0.38, px: 300 }); s.draw = (g, k) => { g.fillStyle = '#f0e2bf'; g.fillRect(0, 0, 999, 999); g.fillStyle = '#5b3a1e'; g.font = `800 ${0.23 * k}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(z.name.toUpperCase(), 0.9 * k, 0.2 * k); }; s.paint(); this.signBoards.push(s);
      const d = new Board(this.hubGroup, { deg: z.turn, r: z.end - 0.45, y: 1.25, w: 2.2, h: 2.5, px: 200 }); d.draw = (g, k) => { g.fillStyle = '#8a6540'; g.fillRect(0, 0, 999, 999); g.fillStyle = '#6b4b2d'; for (let y = 0; y < 2.5; y += 0.25) g.fillRect(0, y * k, 999, 0.02 * k); g.fillStyle = '#fff1cf'; g.font = `800 ${0.2 * k}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center'; g.fillText('OPENING SOON', 1.1 * k, 1.2 * k); }; d.paint(); d.mesh.visible = !z.open; return d.mesh; });
  },

  /** Something was changed on the computer or in the shop. */
  changed(what) {
    const o = this.save.data.settings; if (what === 'look') { this.avatar.dress(this.save.look); this.net.send({ t: 'look', look: this.save.look }); } if (what === 'turn') this.xr.turning = { kind: o.turn, amount: o.turnAmount }; if (what === 'paid' && this.sound) { this.sound.play('coins', { level: 0.8 }); this.sound.play('levelup', { level: 0.4 }); } if (what === 'view') { this.xr.lefty = o.lefty; this.xr.calm = !o.touch; this.modes.hud.setUp(o); this.menu.hand = o.lefty ? 1 : 0; this.menu.scale = [0, 0.8, 1, 1.3][o.menu]; for (const q of this.others.values()) q.tagged = o.tags; } if (what === 'sound' && this.sound) this.sound.mix(o, SETTINGS.sound.volume * 1.15); if (what === 'comfort') this.tunnel.calm = o.narrow ? SETTINGS.comfort.calmView : 0; if (what === 'graphics') this.setQuality(); if (what === 'allowMic') { this.pressText = 'Pull the trigger, then choose ALLOW for the microphone'; this.el.exitVR(); } if (what === 'rules') { this.net.send({ t: 'rules', rules: { level: o.level, which: o.which } }); this.zone = undefined; }
  },
  /** Difficulty and monsters: the host's choice when you are online. */
  theRules() { const o = this.save.data.settings, r = this.net.online && !this.net.host && this.net.roomRules; return r && SETTINGS.difficulty[r.level] && typeof r.which === 'string' ? { level: r.level, which: cleanWhich(r.which) } : { level: o.level, which: o.which }; },

  /** Browsers only allow sound to begin from a real button press. */
  startSound() {
    const Context = window.AudioContext || window.webkitAudioContext; if (!Context) return;
    try { if (!this.sound) this.sound = new Sound(new Context(), SETTINGS.sound.volume, this.soundFiles); if (!this.score) { this.score = new Score(this.sound); this.changed('sound'); } this.sound.context.resume(); } catch (e) { console.warn('Sound unavailable', e); this.sound = null; }
  },

  level() { return SETTINGS.quality[this.save.data.settings.graphics] || SETTINGS.quality.high; },
  /** Applies the GRAPHICS page. Everything except sharpness changes straight away. */
  setQuality() {
    const q = this.level(), r = this.el.renderer; this.quality = 0; this.slowFor = 0; this.average = 0; this.reach = 1; this.computer.slowed = false; if (r.xr.setFoveation) r.xr.setFoveation(q.edges); this.sky.setShadows(q.shadows, q.range); r.shadowMap.autoUpdate = true; fineDetail.value = q.fine ? 1 : 0; this.glowing = q.glow; wantPhotos(q !== SETTINGS.quality.low || lean.on); this.grasses.forEach(m => { m.visible = true; });
  },

  enterVR() {
    const session = this.el.renderer.xr.getSession && this.el.renderer.xr.getSession(); if (!session) return;
    this.startSound(); this.mode = 'waiting'; this.xr.trackedOnce = false; $('loader').hidden = true;
    this.setQuality();
    const want = SETTINGS.graphics.targetFrameRate, rates = session.supportedFrameRates;
    if (rates && Array.from(rates).includes(want) && session.updateTargetFrameRate) session.updateTargetFrameRate(want).catch(() => {});
  },

  /** Everyone starts in the lobby, facing into the middle. */
  respawn(trackedHead, quat) {
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(quat), facing = Math.atan2(-f.x, -f.z), a = this.net.me * 1.3, x = Math.sin(a) * 0.8, z = 1.95 + Math.cos(a) * 0.7; this.body.teleport([x, 0.65, z], -facing, trackedHead);
  },

  tick(time, delta) {
    if (!this.ready) return; const dt = Math.min(Math.max(delta / 1000, 0.001), 0.05); this.time += dt;
    if (this.mode === 'menu') { if (this.el.is('vr-mode')) this.enterVR(); if (this.mode === 'menu') return; } // waits until the headset session is truly running
    const frame = this.el.frame, space = this.el.renderer.xr.getReferenceSpace(), xr = this.xr; if (!frame || !space || !frame.session) return;
    xr.read(frame, space, dt); if (!xr.trackedOnce) return;
    if (this.mode === 'waiting') { this.respawn(xr.head, xr.headQuat); this.zone = null; this.game = null; this.fade.to(0, 0.5); this.mode = 'xr'; this.changed('sound'); }
    if (xr.turn) this.body.turn(xr.turn, xr.head, xr.turning.kind === 'smooth');
    const tracked = { head: xr.head, hands: xr.hands.map((h, i) => (h.tracked && !this.modes.armless(i) ? h.pos : null)) }; if (xr.menu) this.mods.toggleMenu(); if (xr.shift && !(this.modes.playing && this.modes.role === 'shifter')) this.torch.toggle(); if (xr.mute && this.voice.mode) { this.modes.hud.say(this.voice.hushUp(), 1.6, this.voice.hushed ? '#ff8a70' : '#b9e07c'); xr.pulse(0, 0.6, 60); xr.pulse(1, 0.6, 60); } this.save.data.stats.minutes += dt / 60; this.save.dirty = true; this.mods.tune(this.body, SETTINGS); if (this.body.waterAt(this.body.head) !== null) { const f = this.axis.set(0, 0, -1).applyQuaternion(xr.headQuat); tracked.look = [f.x, f.y, f.z]; } if (this.body.float) tracked.push = this.jetPush(xr.hands); this.pose.headQuat.copy(xr.headQuat); if (SETTINGS.graphics.autoQuality) this.watchSpeed(delta);
    if (this.scare >= 0) { this.body.still = true; this.body.settle = false; this.body.rig[1] += this.kill.rise(dt); this.body.step(dt, tracked); this.ride.carry(dt, tracked); } else if (!this.ride.carry(dt, tracked)) { this.body.still = this.modes.held; this.body.step(dt, tracked); } // it has hold of you
    if (this.body.head[1] < -6) this.respawn(xr.head, xr.headQuat);
    this.present(dt, xr.hands); this.save.update(dt); if (DEBUG) this.report(delta);
  },

  /** If the headset keeps missing frames, give up a little detail. Smooth beats pretty in VR. */
  watchSpeed(delta) {
    if (delta > 200) return; // a pause, not slowness
    const r = this.el.renderer, limit = (1000 / SETTINGS.graphics.targetFrameRate) * 1.15; this.average = this.average ? this.average + (delta - this.average) * 0.02 : delta; this.slowFor = this.average > limit ? (this.slowFor || 0) + delta : 0;
    this.fastFor = this.average < limit * 0.96 ? (this.fastFor || 0) + delta : 0; const q = this.quality || 0;
    if (this.slowFor > (lean.on ? 1500 : 2500) && q < 4) { this.trim(q + 1); this.restUntil = this.time + 20 * (1 + (this.gaveBack || 0)); } else if (q && this.fastFor > 8000 && this.time > (this.restUntil || 0)) { this.trim(q - 1); this.gaveBack = Math.min((this.gaveBack || 0) + 1, 9); } // gives detail back when things run well again, but less and less eagerly
    if (this.quality >= 2) { this.tickCount = ((this.tickCount || 0) + 1) % 3; if (!this.tickCount) r.shadowMap.needsUpdate = true; }
  },

  /** How much is being saved, from 0 (nothing) to 4. The textures you chose are never touched: only edges, shadows and distance. */
  trim(n) {
    const r = this.el.renderer, q = this.level(); this.quality = n; this.slowFor = this.fastFor = 0; this.computer.slowed = n > 0; if (r.xr.setFoveation) r.xr.setFoveation(n >= 1 ? 1 : q.edges); if (!lean.on && q.shadows) this.sky.setShadows(n >= 2 ? Math.min(1024, q.shadows) : q.shadows, n >= 2 ? Math.min(4, q.range) : q.range); r.shadowMap.autoUpdate = n < 2; this.reach = n >= 4 ? 0.6 : n >= 3 ? 0.76 : 1;
  },

  /** Copies physics results onto everything you can see. */
  present(dt, hands) {
    const b = this.body, pose = this.pose, world = this.world, yaw = this.q.setFromAxisAngle(this.axis.set(0, 1, 0), b.yaw); this.rig.position.set(...b.rig); this.rig.rotation.set(0, b.yaw, 0);
    pose.headQuat.premultiply(yaw); pose.head = b.head; pose.velocity = b.velocity; pose.glide = b.flight.glide; pose.mouth = Math.max(this.voice.own, this.modes.gasp(this.modes.me)); const beat = b.flight.power;
    pose.hands.forEach((h, i) => { h.visible = b.hands[i].active; h.pos = b.hands[i].pos; h.touching = b.hands[i].touching; h.normal = b.hands[i].normal; h.quat.copy(hands[i].quat).premultiply(yaw); h.grip = hands[i].grip; const t = this.modes.tugOf(this.modes.me, i); if (t && h.visible) h.pos = t; if (!h.visible && this.modes.armless(i)) h.pos = b.toWorld(hands[i].pos); });
    // Where are you? That decides the light, the mist, how high you can fly and what is worth drawing.
    const lit = this.mods.get('bright'), air = this.modes.air(Splash.murk(world.air(b.head), b)); this.splash.update(dt, b, this.sound); if (lit) { air.ambient = Math.max(air.ambient, 3.4); air.fog *= 0.35; } const near = world.zones.map(z => z.open && world.visible(z, b.head)), outdoor = world.low ? undefined : world.zones.find((z, i) => near[i] && !z.map.indoor); b.flight.s.ceiling = air.ceiling; this.far = [1, 0.68, 1, 1.35][this.save.data.settings.far]; if (lean.on) air.fog = Math.max(air.fog, (this.zone ? 0.068 : 0.02) / this.reach); air.fog /= this.far; this.sky.setAir(air, !!outdoor); this.groups.forEach((g, i) => { g.visible = near[i]; }); this.hubGroup.visible = Math.hypot(b.head[0], b.head[2]) < HUB + 26 && (!this.zone || gap(b.head, [this.zone.gate[0], 1, this.zone.gate[1]]) < (lean.on ? 9 : 20));
    if ((this.sweep = (this.sweep || 0) + 1) % 5 === 0) { const all = Math.min(2.25 / air.fog + 2, 78); const here = world.zoneAt(b.head); world.zones.forEach((z, i) => { const sight = (lean.on && z !== here ? (here ? 0 : 12) : all) * this.far; if (near[i] && z.tiles) for (const t of z.tiles) t.m.visible = Math.hypot(t.at[0] - b.head[0], t.at[2] - b.head[2]) - t.r < (t.green ? Math.min(sight, lean.on ? 13 : 26 * this.reach) : sight); }); } // beyond this the mist is solid
    if (this.beam && this.beam.mesh && world.low) this.beam.mesh.visible = false; this.horizon.visible = !!outdoor; if (outdoor && this.horizonAt !== outdoor) { this.horizonAt = outdoor; const k = ((outdoor.map.radius || 12) + 9 + outdoor.long / 2) / 21, mid = world.toWorld(outdoor, [0, 0, -outdoor.long / 2]); this.horizon.scale.set(k, 1, k); this.horizon.position.set(...mid); this.horizon.updateMatrix(); } if (world.zones.some((z, i) => near[i] && z.map.water)) this.flows.forEach(f => f(this.time));

    const fresh = this.save.fresh.splice(0); if (fresh.length && this.modes) this.toast = { n: (this.toast && this.toast.t > 0 ? this.toast.n : 0) + fresh.reduce((a, q) => a + q.n, 0), why: fresh[fresh.length - 1].why, t: 2.6 }; if (this.toast && this.toast.t > 0) { this.toast.t -= dt; }
    const held = pose.hands.map(h => { this.axis.set(0, -0.055, -0.045).applyQuaternion(h.quat); return { pos: h.pos, grab: [h.pos[0] + this.axis.x, h.pos[1] + this.axis.y, h.pos[2] + this.axis.z], grip: h.grip, active: h.visible }; }), bumps = this.pears.step(dt, held);
    b.hands.forEach((h, i) => { if (h.impact > 0.5) this.xr.pulse(i, 0.15 + h.impact * 0.14, 35); else if (bumps[i]) this.xr.pulse(i, 0.25, 20); else if (beat > 0.2) this.xr.pulse(i, Math.min(beat * 0.16, 0.5), 18); });
    if (b.flight.glide > 0.4) { this.glided = (this.glided || 0) + Math.hypot(b.velocity[0], b.velocity[2]) * dt; if (this.glided > 2) { this.quest('glide', this.glided); this.glided = 0; } } const airborne = b.airTime > 0.08 && b.swim.depth < 0.3, motion = { velocity: b.velocity, glide: b.flight.glide, flap: beat, airborne }, s = this.sound; if (s) { b.hands.forEach((h, i) => { if (h.impact > 0.5) s.touch(i ? 1 : -1, h.impact); if (bumps[i]) s.grab(i ? 1 : -1); }); s.update(dt, motion); }
    this.pears.list.forEach((p, i) => { const m = this.pearMeshes[i], spin = Math.hypot(...p.spin); m.visible = this.pearZone[i] < 0 ? this.hubGroup.visible || p.heldBy >= 0 : gap(p.pos, b.head) < (lean.on ? 11 : 26) && world.zones[this.pearZone[i]].open; if (!m.visible) return; m.position.set(...p.pos); if (p.heldBy >= 0) m.quaternion.slerp(pose.hands[p.heldBy].quat, 0.3); else if (spin > 0.05) m.quaternion.premultiply(this.q.setFromAxisAngle(this.axis.set(p.spin[0] / spin, p.spin[1] / spin, p.spin[2] / spin), Math.min(spin * dt, 0.5))); });
    const loud = Math.max(Math.max(...b.hands.map(h => h.impact)) > 1 ? Math.max(...b.hands.map(h => h.impact)) / 5 : 0, beat * 0.45); this.lamp.update(b.head, dt); this.avatar.update(dt, pose); this.sky.update(this.time, b.head);
    const heard = Math.max(loud, Math.min(this.voice.level * 5, 0.9)); this.modes.update(dt); this.machines(dt); this.online(dt, heard); this.runGame(dt, pose, heard); // your voice makes noise too: monsters can hear it
    this.voice.sound = this.sound; this.voice.update(dt, b.head, id => { const o = this.others.get(id); return o && o.seen ? o.pose.head : null; }, (id, m) => this.modes.hears(id, m)); this.tunnel.update(dt, b.velocity, airborne, this.chased);
  },

  /** The computer and the shop: pressed with the tips of your wings. */
  machines(dt) {
    const h = this.body.head, close = d => { const [x, z] = from(SPOTS[d], (d === 'shop' ? SHOP.back : HUB) - 0.6); return Math.hypot(h[0] - x, h[2] - z); }, c = close('computer'), p = this.shop.inside(h) ? Math.min(close('shop'), 2) : 9, any = (!this.world.low && Math.min(c, p) < 2.3) || (Math.hypot(h[0], h[2]) < HUB && (this.podiums.near(h) || this.questBoard.near(h))) || this.mods.open || this.modes.wantTips || (this.lift && this.lift.near), tips = this.pose.hands.map((q, i) => { const m = this.tips[i]; m.visible = any && q.visible; if (!m.visible) return null; this.axis.set(0, 0, -0.1).applyQuaternion(q.quat); m.position.set(q.pos[0] + this.axis.x, q.pos[1] + this.axis.y, q.pos[2] + this.axis.z); return [m.position.x, m.position.y, m.position.z]; }), click = hand => { this.xr.pulse(hand, 0.5, 25); if (this.sound) this.sound.play('press', { level: 0.7, rate: 1.2, pan: hand ? 0.4 : -0.4 }); };
    this.computer.rules = this.theRules(); if (!this.world.low && Math.hypot(h[0], h[2]) < SHOP.back + 1) { this.desk.update(dt, c < 2.3 ? tips : [null, null], click); this.shop.eye = h; this.shop.update(dt, p < 2.3 ? tips : [null, null], click, Math.hypot(h[0] - this.shop.mid[0], h[2] - this.shop.mid[1]) < 12); this.podiums.update(dt, h, tips, click); this.questBoard.update(dt, this.questBoard.near(h) ? tips : [null, null], click); if (this.shop.bought) { this.shop.bought = false; this.changed('paid'); } } if (!this.world.low) this.toys.update(dt); this.lift.update(dt); this.ride.update(dt); if (this.beam) this.beam.update(this.time);
    const L = this.menu.hand || 0; this.menu.update(dt, h, this.pose.hands[L], tips[1 - L], this.body.arms, click); if (this.mods.open) this.tips[L].visible = any && (Math.min(c, p) < 2.3 || this.podiums.near(h)) && this.pose.hands[L].visible; this.glitter(dt);
  },

  /** The effects people wear. Your own float beside and behind you, so they never get in your eyes. */
  glitter(dt) {
    const list = [], M = this.modes, hide = id => M.beastly(id) || M.isGhost(id) || M.veiled(id), d = this.save.data, h = this.body.head, yaw = this.axis.set(0, 0, 1).applyQuaternion(this.pose.headQuat); if (d.worn.special && !hide(M.me) && !M.spirit) list.push({ id: 0, fx: d.worn.special, head: [h[0] + yaw.x * 0.22, h[1] - 0.28, h[2] + yaw.z * 0.22] });
    for (const [id, q] of this.others) { const p = this.net.players.get(id); if (p && q.seen && q.group.visible && p.look.w.special && !hide(id) && !M.dead(id)) list.push({ id, fx: p.look.w.special, head: q.pose.head }); } if (this.shop.inside(h)) for (const q of this.shop.stands) if (q.fx) list.push({ id: q.id, fx: q.id, head: [q.at[0], q.at[1] + 0.1, q.at[2]] }); if (this.shop.trying && this.shop.inside(h)) list.push({ id: -1, fx: this.shop.trying, head: this.shop.pose.head }); this.trails.update(dt, list, d.settings.bits ? 1 : 0); this.snowfall.update(dt, h, this.zone, this.world, 1);
  },
  /** Anybody who is talking spits feathers, and the louder they are the more of them fly. */
  chatter(dt) {
    if (!this.save.data.settings.bits) return;
    const spit = (id, loud, pose, geo, own) => { const t = (this.spits || (this.spits = new Map())), was = t.get(id) || { due: 0 }; t.set(id, was); if (loud < 0.16 || !geo || !geo.body) { was.due = 0; return; } was.due -= dt * (2 + loud * 11); if (was.due > 0) return; was.due = 1; const f = this.axis.set(0, -0.12, -1).applyQuaternion(pose.headQuat), d = [f.x, f.y, f.z], h = pose.head, k = own ? 0.24 : 0.17; this.modes.gore.puff([h[0] + d[0] * k, h[1] + d[1] * k - 0.07, h[2] + d[2] * k], d, loud > 0.6 ? 2 : 1, geo, 1 + loud * 1.6); };
    spit(0, this.voice.own, this.pose, this.avatar.geo, true); for (const [id, o] of this.others) if (o.seen && !this.net.hidden.has(id)) spit(id, this.voice.mouth(id), o.pose, o.avatar.geo);
  },
  /** Sends where you are, and draws everyone else where they are. */
  online(dt, loud) {
    const net = this.net, me = this.body.head, zone = this.world.zoneAt(me); net.update(dt, packPose(this.pose, zone ? this.below.code(zone.index) : this.below.hubCode, loud));
    for (const e of net.takeEvents()) {
      if (e.t === 'v') { this.voice.hear(e.id, e.d); continue; } if (e.t === 'clock') { this.ride.hear(e.v); continue; } this.modes.event(e); if (e.t === 'add') this.voice.tell(true);
      if (e.t === 'joined' || e.t === 'left') { for (const o of this.others.values()) o.remove(); this.others.clear(); this.zone = undefined; if (e.t === 'joined') for (const id of net.players.keys()) this.meet(id); }
      if (e.t === 'add') this.meet(e.id); if (e.t === 'gone' && this.others.has(e.id)) { this.others.get(e.id).remove(); this.others.delete(e.id); } if (e.t === 'look' && this.others.has(e.id)) this.others.get(e.id).dress(net.players.get(e.id).look, net.roleOf(e.id)); if (e.t === 'owners') for (const [id, o] of this.others) if (net.players.has(id)) o.tag.set(net.players.get(id).look.n, net.roleOf(id)); if (e.t === 'rules') this.zone = undefined;
      if (e.t === 'mon' && this.puppets[e.z] && this.ownerOf(e.z) === e.id) { const p = this.puppets[e.z]; if (e.h) p.hunter.take(e.h); if (e.m) p.mimic.take(e.m, e.k); if (this.zone && this.below.code(this.zone.index) === e.z) for (const v of e.ev) if (v && typeof v.type === 'string') this.react(v, this.zone, false); }
      if (e.t === 'pear') { const [i, x, y, z, u, v, w, carried] = e.v, p = this.pears.list[i]; if (p && p.heldBy < 0) { p.pos = [x, y, z]; p.vel = [u, v, w]; p.still = 0; p.carried = !!carried; p.away = carried ? 0.5 : 0; p.mine = 0; } }
      if (e.t === 'act' && this.game && this.zone && e.z === this.below.code(this.zone.index)) { if (e.a === 'caughtH' || e.a === 'caughtM') this.game.caughtSomeone(e.a === 'caughtM' ? 'mimic' : 'hunter'); const h = this.game.hunter; if (e.a === 'hitH' && e.v && h.hittable && h.stagger(e.v, this.near(e.id))) this.shout({ type: 'hurt', at: [...h.head] }); if (e.a === 'hitM' && e.v && this.game.mimic) { const r = this.game.mimic.hit(e.v); if (r) this.shout({ type: r === 'hurt' ? 'mimicHurt' : 'flinch', at: [...this.game.mimic.head] }); } }
    }
    for (const [id, o] of this.others) { const p = net.players.get(id); if (p) o.update(dt, p, net.hidden.has(id) || this.modes.hides(id) || !this.below.same(o), me, this.voice.talking(id), Math.max(this.voice.mouth(id), this.modes.gasp(id))); }
    this.chatter(dt);
    // Pears you are holding or have just thrown
    this.pearClock = (this.pearClock || 0) + dt; if (net.online && this.pearClock > 0.09) { this.pearClock = 0; this.pears.list.forEach((p, i) => { const have = p.heldBy >= 0; if (have || p.mine > 0) { p.mine = have ? 3 : p.still > 0.3 ? 0 : p.mine - 0.09; net.send({ t: 'pear', v: [i, ...p.pos, ...p.vel, have ? 1 : 0].map(v => Math.round(v * 1000) / 1000) }); } }); }
  },
  meet(id) { if (this.others.has(id)) return; const o = new RemotePlayer(this.scene, this.world.lanterns); o.dress(this.net.players.get(id).look, this.net.roleOf(id)); o.tagged = this.save.data.settings.tags; this.others.set(id, o); },
  near(id) { const o = this.others.get(id); return this.zone && o ? this.world.toLocal(this.zone, o.pose.head) : [0, 0, 0]; },
  /** The player whose headset runs the monsters in an area: whoever there has been in the room longest. */
  ownerOf(z) { let best = this.zone && this.below.code(this.zone.index) === z ? this.net.me : Infinity; for (const [id, o] of this.others) if (o.zone === z && id < best) best = id; return best; },
  shout(e) { this.react(e, this.zone, true); this.sendEvents.push(e); },

  /** Runs the monsters in the area you are in, or follows along if another player's headset is running them. */
  runGame(dt, pose, loud) {
    const net = this.net, world = this.world, head = this.body.head, s = this.sound, zone = this.scare >= 0 ? this.zone : world.zoneAt(head); if (zone !== this.zone) { if (this.chasedBy && this.zone && !zone && this.scare < 0) this.reward('escape'); this.zone = zone; this.game = null; this.chasedBy = false; this.introduced = false; this.denTime = 0; if (zone && !this.modes.playing) this.quest('visit', 1, zone.id); if (zone && !this.modes.playing && this.scare < 0 && this.named !== zone) { this.named = zone; this.modes.hud.say(`${zone.name.toUpperCase()}\n${PLACE[zone.id]}`, 3.6, '#f3c77c'); } if (!zone) this.named = null; }
    let h = null, m = null; this.chased = false; const at = zone ? this.below.code(zone.index) : -1, run = zone && zone.open && (!net.online || this.ownerOf(at) === net.me), v = this.axis.set(0, 0, -1).applyQuaternion(pose.headQuat), look = [v.x, v.y, v.z]; if (zone && !this.scareOn()) {
      const local = p => world.toLocal(zone, p), hands = pose.hands.map(q => (q.visible ? local(q.pos) : null)), moving = this.pears.list.filter((p, i) => this.pearZone[i] === zone.index && p.heldBy < 0 && !p.carried && p.still < 0.3), copies = moving.map(p => ({ heldBy: -1, pos: local(p.pos), vel: world.turnLocal(zone, p.vel), from: p })), impacts = this.pears.impacts.filter(i => world.zoneAt(i.pos) === zone).map(i => ({ pos: local(i.pos), speed: i.speed }));
      const den = this.modes.beastly(this.modes.me) ? -1 : denAt(zone.map, local(head)); this.den = den;
      if (run) {
        if (!this.game) { const t = this.cast(zone); this.called = false; this.game = new Game(zone.map.solid, t.hunter, t.mimic, zone.map); if (this.game.mimic) this.game.mimic.borrow = () => this.borrow(at); } const others = []; for (const [id, o] of this.others) if (o.zone === at && o.seen && !this.modes.beastly(id) && !this.modes.isGhost(id)) { const now = Math.hypot(...(o.pose.velocity || [1])) < 0.35 && !(o.loud > 0.15); o.calm = now ? Math.min((o.calm || 0) + dt / 1.5, 1) : 0; others.push({ id, lit: this.torch.shown(o.torch), still: o.calm, hidden: denAt(zone.map, local(o.pose.head)) >= 0, head: local(o.pose.head), look: world.turnLocal(zone, o.look), loud: o.loud, hands: o.pose.hands.map(q => local(q.pos)) }); }
        if (this.modes.sandbox && !this.called) { this.game.calm = Math.max(this.game.calm, 99); if (this.game.mimic && !this.game.mimic.here) this.game.mimic.back = 99; } const kin = this.modes.beastly(this.modes.me) || this.modes.isGhost(this.modes.me) || this.modes.falling > 0; /* they leave their own kind alone */ this.game.safe = this.mods.get('safe') || kin || this.ride.riding || this.hazards.grace > 0; this.game.unseen = this.mods.get('unseen') || kin || this.ride.riding; this.game.frozen = this.mods.get('freeze'); const was = copies.map(c => c.vel), events = this.game.update(dt, { id: net.me, lit: this.torch.shown(this.torch.on), hidden: den >= 0, head: local(head), look: world.turnLocal(zone, look), loud, hands, pears: { list: copies, impacts } }, others); copies.forEach((c, i) => { if (c.vel !== was[i]) c.from.vel = world.turnWorld(zone, c.vel); }); h = this.game.hunter; m = this.game.mimic; for (const e of events) { this.react(e, zone, true); if (e.type !== 'caught' && e.type !== 'resume' && e.type !== 'omen') this.sendEvents.push(e); }
        if (net.online && (this.monClock += dt) > 0.085) { this.monClock = 0; if (others.length || (this.others.size && !net.room.open)) net.send({ t: 'mon', z: at, h: packHunter(h), m: m ? packMimic(m) : null, k: m ? m.guise : null, ev: this.sendEvents.map(e => ({ type: e.type, kind: e.kind, at: e.at && e.at.map(n => Math.round(n * 100) / 100), who: e.who, speed: e.speed, to: e.to && e.to.map(n => Math.round(n * 100) / 100) })) }); this.sendEvents = []; }
      } else if (zone.open) {
        this.game = null; const p = this.puppets[at], me = local(head); h = p.hunter.update(dt); m = p.mimic.update(dt); for (const c of copies) if (c.from.mine > 0 && Math.hypot(...c.vel) > 2.5) { const act = h.hittable && h.gap(c.pos, 0.12, true) < 0 ? 'hitH' : m.here && m.gapTo3(c.pos) < 0.07 ? 'hitM' : ''; if (act) { net.send({ t: 'act', a: act, z: at, v: c.vel }); c.from.vel = c.from.vel.map(q => q * -0.25); this.reward('hit'); } }
        if (this.ride.riding || this.hazards.grace > 0 || (h.s && h.s.special === 'flip' && !(this.hazards.flipped > 0)) || this.mods.get('safe') || this.modes.beastly(this.modes.me) || this.modes.isGhost(this.modes.me) || this.modes.falling > 0) { /* nothing can catch you */ } else if (h.state === 'hunt' && (den < 0 || h.knows) && (den < 0 ? h.touches(me) && h.clear(h.head, me) : gap(h.pos, me) < 1.7 && (this.drag = (this.drag || 0) + dt) > 0.7)) this.react({ type: 'caught', by: 'hunter' }, zone, false); else if (m.state === 'attack' && m.reveal >= 1 && m.gap(me) < 0 && m.clear(m.head, me)) this.react({ type: 'caught', by: 'mimic' }, zone, false);
      }
      this.chased = !!(h && h.state === 'hunt' && (!net.online || gap(h.pos, local(head)) < 12)) || !!(m && m.state === 'attack'); this.stay = (this.stay || 0) + dt; if (this.stay > 30) { this.stay = 0; this.reward('time'); } // braving it pays, slowly
      this.hideAway(dt, h, m, local(head)); if (!this.modes.playing) this.quest('outside', dt, zone.id);
    } else this.den = -1;
    const kind = (h && h.kind) || 'hunter', body = this.bodies.only(h && this.scare < 0 ? kind : ''); this.hunterBody = this.bodies.get(kind); for (const b of [body, this.mimicBody]) if (zone && b && this.scare < 0) { b.group.position.set(zone.at[0], 0, zone.at[1]); b.group.rotation.set(0, zone.yaw, 0); }
    this.hazards.update(dt, h, this.hunterBody); if (this.scare >= 0) this.playScare(dt, pose, zone); else { const me = zone ? world.toLocal(zone, head) : null; if (h) this.hunterBody.update(dt, h, me); if (m && m.here) { this.mimicBody.update(dt, m, me); if (s) s.footfalls({ here: true, vel: m.vel, reveal: m.reveal, hands: m.hands.map(q => ({ touching: q.touching, pos: world.toWorld(zone, q.pos) })) }); } else this.mimicBody.group.visible = false; }
    this.menu.mark(this.mods.get('markers') && zone && this.scare < 0 ? [h && h.state !== 'buried' && h.pos[1] > -3 ? world.toWorld(zone, h.head) : null, m && m.here ? world.toWorld(zone, m.head) : null] : [null, null], head);
    const lamps = this.torch.update(dt, this.mods.get('bright') ? null : zone), risk = this.mods.get('bright') ? 0 : zone && h && this.scare < 0 ? danger(world.toLocal(zone, head), h, m) : 0, dim = (1 - risk * (0.72 + 0.1 * Math.sin(this.time * 4.5))) * ((this.modes.haunt && this.modes.haunt.light) ?? 1) * lamps * (1 - 0.93 * (this.game && !this.mods.get('bright') ? this.game.dark : 0)); worldTime.value = this.time; setGlow(lanternLight.value, this.glowing && !this.modes.blindNow); lanternLight.value += (dim - lanternLight.value) * (1 - Math.exp(-5 * dt)); // dims slowly: never a fast flash
    if (this.score) { const close = this.modes.sand.near ? 0.5 : this.chased && h && zone ? Math.max(0, 1 - gap(h.state === 'hunt' ? h.pos : m.head, world.toLocal(zone, head)) / 12) : 0; if (s) s.inside = zone ? !!zone.map.indoor : true; this.score.update(dt, zone ? zone.id : 'hub', this.scare < 0 && (this.chased || this.modes.sand.near) ? 0.05 + close : 0, this.scare >= 0 || this.modes.playing); }
    if (s) { const up = this.camUp || (this.camUp = new THREE.Vector3()); s.listen(head, this.axis.set(0, 0, -1).applyQuaternion(pose.headQuat), up.set(0, 1, 0).applyQuaternion(pose.headQuat)); s.dread(dt, risk, h && h.state !== 'buried' && zone ? world.toWorld(zone, h.head) : null, h ? h.frozen : false, world.air(head).warm || 0); }
    this.below.update(dt); this.lowerGroup.visible = this.below.on && this.hubGroup.visible; this.fade.update(dt);
  },
  /** Chooses who lives in an area this time, and mixes their numbers. Returns { hunter, mimic } for a new Game. */
  cast(zone) {
    const r = this.modes.rules(this.theRules()), old = this.puppets[this.below.code(zone.index)].hunter, fresh = old.age < 2 && old.body.s && old.body.s.kind; let kind = cleanWhich(r.which), which = kind;
    if (kind === 'random') { kind = fresh || roll(Math.random, this.bodies.ready(KINDS), this.was[zone.id]); which = kind === 'mimic' ? 'mimic' : r.guest || Math.random() < 0.2 ? 'both' : 'monster'; } else if (kind !== 'mimic' && kind !== 'none') which = 'monster'; this.was[zone.id] = kind; // one time in five the Mimic has slipped in as well
    return tuned(SETTINGS, r.level, which, KINDS.includes(kind) ? kind : 'hunter');
  },
  /** Something a daily quest might be counting. */
  quest(on, n = 1, what = '') { this.save.quest(on, n, what); for (const q of this.save.finished.splice(0)) { this.modes.hud.say(`${q.week ? 'WEEKLY QUEST DONE!' : 'QUEST DONE!'}\n${q.text}. COLLECT ${q.pay} IN THE LOBBY`, 4.5, '#b9e07c'); if (this.sound) this.sound.play('levelup', { level: 0.5 }); this.xr.pulse(0, 0.6, 200); this.xr.pulse(1, 0.6, 200); } },
  /** In a den. Hiding while something prowls nearby counts once for each time you climb in. */
  hideAway(dt, h, m, at) {
    const inside = this.den >= 0, near = h && h.hittable && ['hunt', 'search', 'stalk'].includes(h.state) && !h.knows && gap(h.pos, at) < 7; if (!inside) { this.denTime = 0; this.drag = 0; this.wasDen = false; return; } if (!this.wasDen) { this.wasDen = true; this.xr.pulse(0, 0.3, 60); this.xr.pulse(1, 0.3, 60); if (this.sound) this.sound.play('cloth', { level: 0.6 }); } if (near && !h.sees) { const was = this.denTime || 0; this.denTime = was + dt; if (was < 3 && this.denTime >= 3) this.quest('hide'); }
  },
  /** A line for the strip at the bottom of your view while you hide. */
  get hiding() { const h = this.game ? this.game.hunter : this.zone && this.puppets[this.below.code(this.zone.index)].hunter.body; return this.den >= 0 && this.scare < 0 ? (h && h.knows ? 'IT KNOWS YOU ARE IN THERE!' : 'HIDDEN. STAY QUIET') : ''; },
  // ---- Mod menu ----
  jetPush(hands) { const yaw = this.q.setFromAxisAngle(this.axis.set(0, 1, 0), this.body.yaw); return hands.map(h => { if (!h.tracked || h.grip < 0.15) return null; const v = this.axis.set(0, 0, -1).applyQuaternion(h.quat).applyQuaternion(yaw); return [v.x * h.grip, v.y * h.grip, v.z * h.grip]; }); },
  /** The things a mod cannot do by itself. Returns a message for the menu. */
  modAction(id, mod) {
    const zone = this.zone, g = this.game; if (mod.place) return this.goTo(mod.place);
    if (id.startsWith('build-')) { const r = this.modes.tools(id); this.mods.tool = this.modes.tool; return r; } if (id.startsWith('call')) this.called = true; if (id === 'banish') this.called = false;
    if (this.net.online && zone && this.ownerOf(this.below.code(zone.index)) !== this.net.me) return 'ANOTHER PLAYER RUNS THEM HERE'; if (id === 'check') return ''; if (!zone || !g) return 'GO INTO AN AREA FIRST';
    if (id === 'banish') { g.hunter.bury(); g.calm = 120; if (g.mimic) g.mimic.leave(120); this.chasedBy = false; return 'GONE FOR TWO MINUTES'; }
    if (id === 'callMonster') { if (this.theRules().which === 'none') return 'TURNED OFF ON THE COMPUTER'; if (this.mods.get('freeze')) return 'UNFREEZE THEM FIRST'; const r = this.theRules(), k = KINDS.includes(r.which) ? r.which : roll(() => Math.random() * 0.999, this.bodies.ready(KINDS), g.hunter.kind), kind = k === 'mimic' ? 'hunter' : k; g.swap(tuned(SETTINGS, r.level, 'monster', kind).hunter); g.calm = 0; this.introduced = false; return KIND[kind].name + ' IS COMING'; }
    if (id === 'callMimic') { if (this.theRules().which === 'none') return 'TURNED OFF ON THE COMPUTER'; if (this.mods.get('freeze')) return 'UNFREEZE THEM FIRST'; g.invite(tuned(SETTINGS, this.theRules().level, 'mimic').mimic); g.mimic.borrow = () => this.borrow(this.below.code(zone.index)); return 'SOMEONE IS COMING'; } return '';
  },
  goTo(id) {
    if (this.scare >= 0) return ''; if (id === 'low' && this.modes.sandbox) return 'NOT IN THE SANDBOX'; if (id === 'hub' || id === 'low') this.below.set(id === 'low'); const z = this.world.zones.find(q => q.id === id); if (id !== 'hub' && id !== 'low' && (!z || !z.open)) return 'STILL BEING BUILT. TRY AGAIN SOON'; if (!z) this.respawn(this.xr.head, this.xr.headQuat);
    else { const s = z.map.spawn, g = z.map.ground ? z.map.ground(s.x, s.z) : 0; this.body.teleport(this.world.toWorld(z, [s.x, g + 0.65, s.z]), z.yaw + (s.yaw || 0), this.xr.head); } this.body.stuck = false; this.fade.dark = 1; this.fade.to(0, 0.4); return '';
  },
  scareOn() { return this.scare >= 0; },
  /** The Mimic passes itself off as somebody who is really in the room, but somewhere else. */
  borrow(z) { const away = [...this.others].filter(([, o]) => o.zone !== z).map(([id]) => this.net.players.get(id)).filter(Boolean); return away.length && Math.random() < 0.7 ? away[Math.floor(Math.random() * away.length)].look : null; },

  /** Turns something that happened into sound, touch and coins. Places are in the area's own coordinates. mine = this headset is running it. */
  react(event, zone, mine) {
    const s = this.sound, net = this.net, good = Array.isArray(event.at) && event.at.length === 3 && event.at.every(Number.isFinite), e = { ...event, at: good ? this.world.toWorld(zone, event.at) : undefined }, shake = (power, ms) => { this.xr.pulse(0, power, ms); this.xr.pulse(1, power, ms); }, scary = this.save.data.settings.jumpscare;
    if (e.type === 'caught') { this.modes.party.caught(); this.scare = 0; this.bodies.only(''); this.mimicBody.group.visible = false; if (scary) this.kill.start(e.by === 'mimic' ? 'mimic' : e.kind || (this.hunterBody && this.hunterBody.kind) || 'hunter'); this.fade.to(scary ? 0.84 : 1, scary ? 0.15 : 0.35); shake(1, 700); this.save.data.stats.caught++; this.chasedBy = false; net.send({ t: 'act', a: e.by === 'mimic' ? 'caughtM' : 'caughtH', z: this.below.code(zone.index), v: [0, 0, 0] }); if (s) { if (scary) s.caught(); else s.play('groan', { level: 0.5 }); } return; }
    const me = !net.online || e.who === undefined || e.who === net.me; if (e.type === 'spot' && me) { shake(0.7, 180); this.chasedBy = true; } if (e.type === 'mimicScream') { shake(0.7, 180); this.chasedBy = true; } if ((e.type === 'lose' && me) || e.type === 'mimicFlee') { if (this.chasedBy) this.reward('escape'); this.chasedBy = false; } if ((e.type === 'hurt' || e.type === 'mimicHurt') && mine) this.reward('hit');
    const kind = (this.hunterBody && this.hunterBody.kind) || 'hunter', who = this.game ? this.game.hunter.kind : this.puppets[this.below.code(zone.index)].hunter.body.kind || kind; if (e.type === 'wake' && !this.introduced && (this.modes.v.p === 'idle' || ['rush', 'dark'].includes(this.modes.v.m))) { this.introduced = true; this.modes.hud.say(`${KIND[who].name}\n${KIND[who].tip}`, 6, '#ff8a70'); this.quest('meet', 1, who); } if (e.type === 'reveal') this.quest('meet', 1, 'mimic'); if (e.type === 'found' && this.den >= 0) { shake(1, 250); this.chasedBy = true; } if (e.type === 'stomp' && e.at && gap(e.at, this.body.head) < 7) shake(0.35 * (1 - gap(e.at, this.body.head) / 8), 50);
    if (EFFECTS.includes(e.type) || e.type === 'wind') return this.hazards.react(e, zone);
    if (e.type === 'step' && e.at && this.modes.gory && who !== 'reaper') { const w = this.stepAt || [0, 0, 0]; this.modes.gore.tread(who, e.at, Math.atan2(w[0] - e.at[0], w[2] - e.at[2]), 1.7); this.stepAt = [...e.at]; }
    if (!s || (!e.at && e.type !== 'blackout')) return;
      if (e.type === 'found') { s.play('scratch', { at: e.at, level: 1.6 }); s.play('growl', { at: e.at, level: 1.6, rate: 1.2 }); }
      if (e.type === 'stomp') { s.play('boom', { at: e.at, level: 0.9, rate: 1.4 }); s.play('cloth', { at: e.at, level: 0.8, rate: 0.6 }); }
      if (e.type === 'veil') s.play('whisper', { at: e.at, level: 1.5 });
      if (e.type === 'wake') { s.play('howl', { at: e.at, level: 1.6 }); s.play('bones', { at: e.at, level: 1.2, delay: 0.6 }); }
      if (e.type === 'sink') s.play('groan', { at: e.at, level: 1.2, rate: 0.8 });
      if (e.type === 'step' && who !== 'reaper' && who !== 'rotten' && who !== 'matron' && who !== 'joiner' && who !== 'doll' && who !== 'spider') s.step(e.at); if (e.type === 'step' && who === 'spider') s.play('tick', { at: e.at, level: 0.7, rate: 1.5 + Math.random() * 0.4 }); if (e.type === 'step' && who === 'doll') s.play('tick', { at: e.at, level: 0.9, rate: 0.8 });
      if (e.type === 'charge') { s.play('growl', { at: e.at, level: 2.2, rate: 0.7 }); s.play('howl', { at: e.at, level: 0.8, rate: 0.8 }); } if (e.type === 'crash') { s.play('slam', { at: e.at, level: 1.8, rate: 0.8 }); s.play('hurt', { at: e.at, level: 1.3, rate: 0.7 }); }
      if (e.type === 'hear') s.play('growl', { at: e.at, level: 0.9 });
      if (e.type === 'freeze') s.play('bones', { at: e.at, level: 1 });
      if (e.type === 'spot') { s.play('growl', { at: e.at, level: 2, rate: 0.9 }); s.play('strings', { level: 0.5 }); }
      if (e.type === 'lose') s.play('groan', { at: e.at, level: 1 });
      if (e.type === 'hurt') { s.play('hurt', { at: e.at, level: 1.8, rate: 0.85 }); s.play('hard', { at: e.at, level: 1.2 }); }
      if (e.type === 'attack') { s.play('hurt', { at: e.at, level: 1.5, rate: 0.7 }); s.play('swoosh', { at: e.at, level: 1, rate: 0.7, delay: 0.3 }); }
      if (e.type === 'check') s.play('scratch', { at: e.at, level: 0.7 });
      if (e.type === 'idle') s.play(e.kind === 'sniff' ? 'growl' : e.kind === 'listen' ? 'creak' : 'bones', { at: e.at, level: 0.6 });
      if (e.type === 'reveal') { s.play('bones', { at: e.at, level: 1.8 }); s.play('bones', { at: e.at, level: 1.5, delay: 0.35, rate: 0.8 }); s.play('strings', { level: 0.7 }); }
      if (e.type === 'mimicScream') s.play('scream', { at: e.at, level: 1.7, rate: 1.35 });
      if (e.type === 'mimicHurt') { s.play('hurt', { at: e.at, level: 1.6, rate: 1.4 }); s.play('hard', { at: e.at, level: 1 }); }
      if (e.type === 'flinch' || (e.type === 'slip' && e.kind === 'glitch')) s.play('bones', { at: e.at, level: 0.5, rate: 1.3 });
      if (e.type === 'mimicFlee') s.play('whisper', { at: e.at, level: 1 });
      if (e.type === 'thud') s.thud(e.at, +e.speed || 2);
      if (e.type === 'omen') s.play(String(e.kind), { at: e.at, level: e.kind === 'howl' ? 0.5 : 1.1 });
      if (e.type === 'blackout') s.play('boom', { level: 0.35, rate: 0.7 });
  },
  /** PEAR COINS. */
  reward(why) { if (why !== 'time') this.quest(why); const [n, text] = { escape: [30, 'ESCAPED'], hit: [15, 'GOOD THROW'], time: [10, 'STILL ALIVE'] }[why], st = this.save.data.stats; this.save.earn(n, text); if (why === 'escape') st.escapes++; if (why === 'hit') st.hits++; },

  /** The area goes dark, it bursts into your face, a hard cut to black, then you wake up in the lobby. */
  playScare(dt, pose, zone) {
    const scary = this.save.data.settings.jumpscare, was = this.scare, long = scary ? LENGTH : 0.5; this.scare += dt;
    if (this.scare < long) { if (this.kill.on) this.kill.update(dt); } else if (was < long) { this.kill.end(); this.fade.to(1, 0.04); } else if (was < long + 0.4 && this.scare >= long + 0.4) { this.respawn(this.xr.head, this.xr.headQuat); this.zone = null; this.game = null; this.fade.to(0, 1.2); this.modes.party.back(); } if (this.scare > long + 0.5) this.scare = -1;
  },

  /** Add ?debug to the address to see measured performance. */
  report(delta) {
    this.frames = (this.frames || 0) + 1; this.clock = (this.clock || 0) + delta; this.slowest = Math.max(this.slowest || 0, delta); if (this.clock < 1000) return;
    const i = this.el.renderer.info.render, text = `${Math.round((this.frames * 1000) / this.clock)} fps\n${Math.round(this.slowest)} ms worst\n${i.calls} draws  ${Math.round(i.triangles / 1000)}k tris  Q${4 - (this.quality || 0)}`; this.frames = this.clock = this.slowest = 0;
    if (!this.board) { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const t = new THREE.CanvasTexture(c); this.board = { c, t }; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.06), new THREE.MeshBasicMaterial({ map: t, fog: false, depthTest: false, transparent: true })); m.renderOrder = 50; m.position.set(0, -0.17, -0.6); this.camera.add(m); }
    const x = this.board.c.getContext('2d'); x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#cfe58a'; x.font = '24px monospace'; text.split('\n').forEach((l, n) => x.fillText(l, 8, 28 + n * 28)); this.board.t.needsUpdate = true;
  },
});

// Attach only after registration, so load order can never matter.
document.querySelector('a-scene').setAttribute('pearrot-game', '');
