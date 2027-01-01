// PROJECT PEARROT. Connects A-Frame, input, physics and visuals.
import { SETTINGS } from './settings.js';
import { buildScenery } from './scenery.js';
import { MAP, MAPS, MAP_NAMES, loadMap, solidDistance, groundHeight } from './level.js';
import { Locomotion } from './locomotion.js';
import { Flight } from './flight.js';
import { PearPhysics } from './pears.js';
import { makePear } from './bird.js';
import { worldMaterial, actorMaterial, toGeometry, NearestLamp, lanternLight } from './materials.js';
import { makeSky, fogColor } from './sky.js';
import { Avatar } from './avatar.js';
import { Sound, fetchSounds } from './sound.js';
import { makeHorizon, ComfortTunnel } from './extras.js';
import { Game, tuned } from './game.js';
import { HunterBody } from './hunterbody.js';
import { MimicBody } from './mimicbody.js';
import { Fade } from './fade.js';
import { XRInput } from './input.js';

const $ = id => document.getElementById(id), DEBUG = new URLSearchParams(location.search).has('debug');
const fail = e => { console.error(e); $('status').textContent = 'Something went wrong: ' + (e && e.message ? e.message : e); $('loader').classList.add('error'); $('loader').hidden = false; };
addEventListener('error', e => fail(e.error || e.message)); addEventListener('unhandledrejection', e => fail(e.reason));

AFRAME.registerComponent('pearrot-game', {
  init() { this.ready = false; this.time = 0; this.start().catch(fail); },

  /** VR only: without a headset there is nothing to play, so nothing is loaded. */
  async start() {
    const ok = navigator.xr && await navigator.xr.isSessionSupported('immersive-vr').catch(() => false);
    if (!ok) { $('track').hidden = true; $('status').textContent = 'PEARROT is a VR game. Open this page in the browser on your Meta Quest.'; return; }
    this.menu();
  },

  /** The title screen: pick a place, how hard it is and what hunts you. Choices are remembered on this headset. */
  menu() {
    const saved = (() => { try { return JSON.parse(localStorage.getItem('pearrot-choices')) || {}; } catch (e) { return {}; } })(), keep = () => { try { localStorage.setItem('pearrot-choices', JSON.stringify(this.choices)); } catch (e) { /* private browsing: simply not remembered */ } };
    const asked = new URLSearchParams(location.search).get('map'); this.choices = { level: SETTINGS.difficulty[saved.level] ? saved.level : 'normal', which: ['both', 'monster', 'mimic', 'none'].includes(saved.which) ? saved.which : 'both' };
    const row = (id, key, after) => { const all = [...$(id).querySelectorAll('button')], show = () => all.forEach(b => b.setAttribute('aria-pressed', String(b.value === this.choices[key]))); all.forEach(b => { b.onclick = () => { this.choices[key] = b.value; keep(); show(); after && after(); }; }); show(); };
    row('levels', 'level', () => this.applyChoices()); row('enemies', 'which', () => this.applyChoices());
    for (const id of Object.keys(MAPS)) { const b = document.createElement('button'); b.textContent = MAP_NAMES[id]; b.value = id; b.onclick = () => this.pick(id).catch(fail); $('maps').append(b); }
    $('track').hidden = true; $('choices').hidden = false; $('status').textContent = 'Choose where to go'; $('another').onclick = () => { location.search = ''; };
    if (asked && MAPS[asked]) return this.pick(asked).catch(fail);
  },
  async pick(id) { if (this.picked) return; this.picked = id; $('maps').hidden = true; $('track').hidden = false; $('status').textContent = 'Building the ' + MAP_NAMES[id]; await new Promise(go => setTimeout(go, 30)); loadMap(id); await this.build(); $('another').hidden = false; },
  /** New enemies take effect the next time you enter VR. */
  applyChoices() { if (!this.ready) return; const t = tuned(SETTINGS, this.choices.level, this.choices.which); this.rules = t; this.game = new Game(solidDistance, t.hunter, t.mimic); },


  async build() {
    this.soundFiles = fetchSounds();
    const scene = this.el.object3D, g = SETTINGS.graphics, renderer = this.el.renderer;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setClearColor(fogColor(), 1);
    const data = await buildScenery(g.worldCell, p => { $('bar').style.width = Math.round(p * 100) + '%'; });
    const ground = worldMaterial(), blades = worldMaterial({ grain: false, doubleSided: true });
    const fixed = (mesh, material) => { const m = new THREE.Mesh(toGeometry(mesh), material); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); return m; };
    data.tiles.forEach(t => fixed(t, ground)); this.grass = data.grass ? fixed(data.grass, blades) : { visible: false }; fixed(data.lanterns, blades);
    this.sky = makeSky(scene, g); if (!MAP.indoor) { const far = makeHorizon(), k = MAP.radius ? (MAP.radius + 9) / 21 : 1; far.scale.set(k, 1, k); far.updateMatrix(); scene.add(far); } this.lamp = new NearestLamp(); this.avatar = new Avatar(scene, this.lamp);

    this.body = new Locomotion(solidDistance, SETTINGS.move, SETTINGS.speed); this.body.flight = new Flight({ ...SETTINGS.fly, ceiling: MAP.ceiling }, SETTINGS.speed);
    this.pears = new PearPhysics(solidDistance, MAP.pears.map(([x, z, y]) => [x, y, z]), SETTINGS.hands);
    const pearGeo = toGeometry(makePear()), pearSkin = actorMaterial(this.lamp, { roughness: 0.5 });
    this.pearMeshes = this.pears.list.map((p, i) => { const m = new THREE.Mesh(pearGeo, pearSkin); m.castShadow = m.receiveShadow = true; m.rotation.set(0, i * 1.7, i % 2 ? 1.3 : 0.15); scene.add(m); return m; });

    this.ready = true; this.applyChoices(); this.ready = false; this.hunterBody = new HunterBody(scene); this.mimicBody = new MimicBody(scene, this.lamp); this.scare = -1;
    this.xr = new XRInput(SETTINGS);
    this.rig = $('rig').object3D; this.camera = $('camera').object3D; this.tunnel = new ComfortTunnel(this.camera, SETTINGS.comfort); this.fade = new Fade(this.camera); this.mode = 'menu'; this.pose = { head: [0, 0, 0], headQuat: new THREE.Quaternion(), velocity: [0, 0, 0], hands: [0, 1].map(() => ({ pos: [0, 0, 0], quat: new THREE.Quaternion(), grip: 0, visible: false })) };
    this.q = new THREE.Quaternion(); this.axis = new THREE.Vector3();
    this.el.addEventListener('exit-vr', () => { this.mode = 'menu'; $('loader').hidden = false; if (this.sound) this.sound.context.suspend(); });
    this.ready = true; $('track').hidden = true; $('status').textContent = 'Stand up and clear some space around you.';
    const b = $('vr'); b.hidden = false;
    b.onclick = () => { this.startSound(); const p = this.el.enterVR(); if (p && p.catch) p.catch(e => { $('status').textContent = 'VR did not start: ' + e.message; }); };
  },

  /** Browsers only allow sound to begin from a real button press. */
  startSound() {
    const Context = window.AudioContext || window.webkitAudioContext; if (!Context) return;
    try { if (!this.sound) this.sound = new Sound(new Context(), SETTINGS.sound.volume, this.soundFiles); this.sound.context.resume(); } catch (e) { console.warn('Sound unavailable', e); this.sound = null; }
  },

  enterVR() {
    const session = this.el.renderer.xr.getSession && this.el.renderer.xr.getSession(); if (!session) return;
    this.mode = 'waiting'; this.xr.trackedOnce = false; $('loader').hidden = true;
    if (this.el.renderer.xr.setFoveation) this.el.renderer.xr.setFoveation(SETTINGS.graphics.foveation);
    const want = SETTINGS.graphics.targetFrameRate, rates = session.supportedFrameRates;
    if (rates && Array.from(rates).includes(want) && session.updateTargetFrameRate) session.updateTargetFrameRate(want).catch(() => {});
  },

  /** Starts you facing into the map, whichever way you are standing in your room. */
  respawn(trackedHead, quat) {
    const s = MAP.spawn, f = new THREE.Vector3(0, 0, -1).applyQuaternion(quat), facing = Math.atan2(-f.x, -f.z);
    this.body.teleport([s.x, groundHeight(s.x, s.z) + 0.65, s.z], s.yaw - facing, trackedHead);
  },

  tick(time, delta) {
    if (!this.ready) return; const dt = Math.min(Math.max(delta / 1000, 0.001), 0.05); this.time += dt;
    if (this.mode === 'menu') { if (this.el.is('vr-mode')) this.enterVR(); if (this.mode === 'menu') return; } // waits until the headset session is truly running
    const frame = this.el.frame, space = this.el.renderer.xr.getReferenceSpace(), xr = this.xr; if (!frame || !space || !frame.session) return;
    xr.read(frame, space, dt); if (!xr.trackedOnce) return;
    if (this.mode === 'waiting') { this.respawn(xr.head, xr.headQuat); this.game.restart(); this.fade.to(0, 0.5); this.mode = 'xr'; }
    if (xr.turn) this.body.turn(xr.turn, xr.head);
    const tracked = { head: xr.head, hands: xr.hands.map(h => (h.tracked ? h.pos : null)) }; this.pose.headQuat.copy(xr.headQuat);
    if (SETTINGS.graphics.autoQuality) this.watchSpeed(delta);
    if (this.game.phase === 'caught') { this.body.velocity.fill(0); this.body.head = this.body.toWorld(xr.head); } else this.body.step(dt, tracked); // it has hold of you
    if (this.body.head[1] < -4) this.respawn(xr.head, xr.headQuat);
    this.present(dt, xr.hands); if (DEBUG) this.report(delta);
  },

  /** If the headset keeps missing frames, give up a little detail. Smooth beats pretty in VR. */
  watchSpeed(delta) {
    if (delta > 200) return; // a pause, not slowness
    const r = this.el.renderer, limit = (1000 / SETTINGS.graphics.targetFrameRate) * 1.15; this.average = this.average ? this.average + (delta - this.average) * 0.02 : delta; this.slowFor = this.average > limit ? (this.slowFor || 0) + delta : 0;
    if (this.slowFor > 2500 && (this.quality || 0) < 3) { this.quality = (this.quality || 0) + 1; this.slowFor = 0; if (this.quality === 1) r.xr.setFoveation(1); if (this.quality === 2) r.shadowMap.autoUpdate = false; if (this.quality === 3) this.grass.visible = false; }
    if (this.quality >= 2) { this.tickCount = ((this.tickCount || 0) + 1) % 3; if (!this.tickCount) r.shadowMap.needsUpdate = true; }
  },

  /** Copies physics results onto everything you can see. */
  present(dt, hands) {
    const b = this.body, pose = this.pose, yaw = this.q.setFromAxisAngle(this.axis.set(0, 1, 0), b.yaw);
    this.rig.position.set(...b.rig); this.rig.rotation.set(0, b.yaw, 0);
    pose.headQuat.premultiply(yaw); pose.head = b.head; pose.velocity = b.velocity; pose.glide = b.flight.glide; const beat = b.flight.power;
    pose.hands.forEach((h, i) => { h.visible = b.hands[i].active; h.pos = b.hands[i].pos; h.touching = b.hands[i].touching; h.normal = b.hands[i].normal; h.quat.copy(hands[i].quat).premultiply(yaw); h.grip = hands[i].grip; });
    const held = pose.hands.map(h => { this.axis.set(0, -0.055, -0.045).applyQuaternion(h.quat); return { pos: h.pos, grab: [h.pos[0] + this.axis.x, h.pos[1] + this.axis.y, h.pos[2] + this.axis.z], grip: h.grip, active: h.visible }; });
    const bumps = this.pears.step(dt, held);
    b.hands.forEach((h, i) => { if (h.impact > 0.5) this.xr.pulse(i, 0.15 + h.impact * 0.14, 35); else if (bumps[i]) this.xr.pulse(i, 0.25, 20); else if (beat > 0.2) this.xr.pulse(i, Math.min(beat * 0.16, 0.5), 18); });
    const airborne = b.airTime > 0.08, motion = { velocity: b.velocity, glide: b.flight.glide, flap: beat, airborne };
    if (this.sound) { b.hands.forEach((h, i) => { if (h.impact > 0.5) this.sound.touch(i ? 1 : -1, h.impact); if (bumps[i]) this.sound.grab(i ? 1 : -1); }); this.sound.update(dt, motion); }
    this.tunnel.update(dt, b.velocity, airborne, (this.game.hunter.state === 'hunt' || (this.game.mimic && this.game.mimic.state === 'attack')) && this.game.phase === 'play');
    this.pears.list.forEach((p, i) => { const m = this.pearMeshes[i], s = Math.hypot(...p.spin); m.position.set(...p.pos); if (p.heldBy >= 0) m.quaternion.slerp(pose.hands[p.heldBy].quat, 0.3); else if (s > 0.05) m.quaternion.premultiply(this.q.setFromAxisAngle(this.axis.set(p.spin[0] / s, p.spin[1] / s, p.spin[2] / s), Math.min(s * dt, 0.5))); });
    this.lamp.update(b.head, dt); this.avatar.update(dt, pose); this.sky.update(this.time, b.head);
    this.runGame(dt, pose, Math.max(...b.hands.map(h => h.impact)), beat);
  },

  /** Runs the rules, then turns what happened into sound, touch and visuals. */
  runGame(dt, pose, impact, beat) {
    const game = this.game, h = game.hunter, s = this.sound, head = this.body.head, v = this.axis.set(0, 0, -1).applyQuaternion(pose.headQuat), look = [v.x, v.y, v.z], shake = (power, ms) => { this.xr.pulse(0, power, ms); this.xr.pulse(1, power, ms); };
    const loud = Math.max(impact > 1 ? impact / 5 : 0, beat * 0.45);
    for (const e of game.update(dt, { head, look, loud, pears: this.pears, hands: pose.hands.map(q => (q.visible ? q.pos : null)) })) {
      if (e.type === 'caught') { this.scare = 0; this.scarer = e.by === 'mimic' ? this.mimicBody : this.hunterBody; (e.by === 'mimic' ? this.hunterBody : this.mimicBody).group.visible = false; this.fade.to(SETTINGS.hunter.jumpscare ? 0.94 : 1, SETTINGS.hunter.jumpscare ? 0.12 : 0.35); shake(1, 700); }
      if (e.type === 'resume') this.fade.to(0, 1.2);
      if (e.type === 'spot' || e.type === 'mimicScream') shake(0.7, 180);
      if (!s) continue;
      if (e.type === 'wake') { s.play('howl', { at: e.at, level: 1.6 }); s.play('bones', { at: e.at, level: 1.2, delay: 0.6 }); }
      if (e.type === 'sink') s.play('groan', { at: e.at, level: 1.2, rate: 0.8 });
      if (e.type === 'step') s.step(e.at);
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
      if (e.type === 'thud') s.thud(e.at, e.speed);
      if (e.type === 'omen') s.play(e.kind, { at: e.at, level: e.kind === 'howl' ? 0.5 : 1.1 });
      if (e.type === 'blackout') s.play('boom', { level: 0.35, rate: 0.7 });
      if (e.type === 'caught') { if (SETTINGS.hunter.jumpscare) s.caught(); else s.play('groan', { level: 0.5 }); }
    }
    if (this.scare >= 0) { // the orchard goes dark, it bursts into your face, a hard cut to black, then the start again
      const was = this.scare, long = SETTINGS.hunter.jumpscare ? 1.15 : 0.5; this.scare += dt;
      if (this.scare < long) { if (SETTINGS.hunter.jumpscare) { if (!this.eye) this.eye = new THREE.Vector3(); this.scarer.lunge(this.scare / long, this.eye.set(...head), pose.headQuat); } }
      else if (was < long) { this.scarer.endLunge(); this.fade.to(1, 0.04); }
      else if (was < long + 0.3 && this.scare >= long + 0.3) this.respawn(this.xr.head, this.xr.headQuat);
      if (this.scare > long + 0.4) this.scare = -1;
    } else { this.hunterBody.update(dt, h, head); const m = game.mimic; if (m) { this.mimicBody.update(dt, m, head); if (s) s.footfalls(m); } else this.mimicBody.group.visible = false; }
    const danger = game.danger(head), dim = (1 - danger * (0.72 + 0.1 * Math.sin(this.time * 4.5))) * (1 - 0.93 * game.dark); lanternLight.value += (dim - lanternLight.value) * (1 - Math.exp(-5 * dt)); // dims slowly: never a fast flash
    if (s) { const up = this.camUp || (this.camUp = new THREE.Vector3()); s.listen(head, this.axis.set(0, 0, -1).applyQuaternion(pose.headQuat), up.set(0, 1, 0).applyQuaternion(pose.headQuat)); s.dread(dt, danger, h.state === 'buried' ? null : h.head, h.frozen); }
    this.fade.update(dt);
  },

  /** Add ?debug to the address to see measured performance. */
  report(delta) {
    this.frames = (this.frames || 0) + 1; this.clock = (this.clock || 0) + delta; this.slowest = Math.max(this.slowest || 0, delta); if (this.clock < 1000) return;
    const i = this.el.renderer.info.render, text = `${Math.round((this.frames * 1000) / this.clock)} fps\n${Math.round(this.slowest)} ms worst\n${i.calls} draws  ${Math.round(i.triangles / 1000)}k tris  Q${3 - (this.quality || 0)}`; this.frames = this.clock = this.slowest = 0;
    if (!this.board) { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const t = new THREE.CanvasTexture(c); this.board = { c, t }; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.06), new THREE.MeshBasicMaterial({ map: t, fog: false, depthTest: false, transparent: true })); m.renderOrder = 50; m.position.set(0, -0.17, -0.6); this.camera.add(m); }
    const x = this.board.c.getContext('2d'); x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#cfe58a'; x.font = '24px monospace'; text.split('\n').forEach((l, n) => x.fillText(l, 8, 28 + n * 28)); this.board.t.needsUpdate = true;
  },
});

// Attach only after registration, so load order can never matter.
document.querySelector('a-scene').setAttribute('pearrot-game', '');
