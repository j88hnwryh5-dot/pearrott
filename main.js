// PROJECT PEARROT, Stage 2. Connects A-Frame, input, physics and visuals.
import { SETTINGS } from './settings.js';
import { buildScenery } from './scenery.js';
import { solidDistance, groundHeight, PEAR_SPOTS } from './level.js';
import { Locomotion } from './locomotion.js';
import { Flight } from './flight.js';
import { PearPhysics } from './pears.js';
import { makePear } from './bird.js';
import { worldMaterial, actorMaterial, toGeometry, NearestLamp } from './materials.js';
import { makeSky, FOG } from './sky.js';
import { Avatar } from './avatar.js';
import { Sound } from './sound.js';
import { makeSign, makeHorizon, ComfortTunnel } from './extras.js';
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
    await this.build();
  },

  async build() {
    const scene = this.el.object3D, g = SETTINGS.graphics, renderer = this.el.renderer;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setClearColor(FOG, 1);
    const data = await buildScenery(g.worldCell, p => { $('bar').style.width = Math.round(p * 100) + '%'; });
    const ground = worldMaterial(), blades = worldMaterial({ grain: false, doubleSided: true });
    const fixed = (mesh, material) => { const m = new THREE.Mesh(toGeometry(mesh), material); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); return m; };
    data.tiles.forEach(t => fixed(t, ground)); fixed(data.grass, blades); fixed(data.lanterns, blades);
    this.sky = makeSky(scene, g); scene.add(makeSign(), makeHorizon()); this.lamp = new NearestLamp(); this.avatar = new Avatar(scene, this.lamp);

    this.body = new Locomotion(solidDistance, SETTINGS.move); this.body.flight = new Flight(SETTINGS.fly);
    this.pears = new PearPhysics(solidDistance, PEAR_SPOTS.map(([x, z]) => [x, groundHeight(x, z) + 0.4, z]), SETTINGS.hands);
    const pearGeo = toGeometry(makePear()), pearSkin = actorMaterial(this.lamp, { roughness: 0.5 });
    this.pearMeshes = this.pears.list.map((p, i) => { const m = new THREE.Mesh(pearGeo, pearSkin); m.castShadow = m.receiveShadow = true; m.rotation.set(0, i * 1.7, i % 2 ? 1.3 : 0.15); scene.add(m); return m; });

    this.xr = new XRInput(SETTINGS);
    this.rig = $('rig').object3D; this.camera = $('camera').object3D; this.tunnel = new ComfortTunnel(this.camera, SETTINGS.comfort.tunnel); this.mode = 'menu'; this.pose = { head: [0, 0, 0], headQuat: new THREE.Quaternion(), velocity: [0, 0, 0], hands: [0, 1].map(() => ({ pos: [0, 0, 0], quat: new THREE.Quaternion(), grip: 0, visible: false })) };
    this.q = new THREE.Quaternion(); this.axis = new THREE.Vector3();
    this.el.addEventListener('exit-vr', () => { this.mode = 'menu'; $('loader').hidden = false; if (this.sound) this.sound.context.suspend(); });
    this.ready = true; $('track').hidden = true; $('status').textContent = 'Stand up and clear some space around you.';
    const b = $('vr'); b.hidden = false;
    b.onclick = () => { this.startSound(); const p = this.el.enterVR(); if (p && p.catch) p.catch(e => { $('status').textContent = 'VR did not start: ' + e.message; }); };
  },

  /** Browsers only allow sound to begin from a real button press. */
  startSound() {
    const Context = window.AudioContext || window.webkitAudioContext; if (!Context) return;
    try { if (!this.sound) this.sound = new Sound(new Context(), SETTINGS.sound.volume); this.sound.context.resume(); } catch (e) { console.warn('Sound unavailable', e); this.sound = null; }
  },

  enterVR() {
    const session = this.el.renderer.xr.getSession && this.el.renderer.xr.getSession(); if (!session) return;
    this.mode = 'waiting'; this.xr.trackedOnce = false; $('loader').hidden = true;
    if (this.el.renderer.xr.setFoveation) this.el.renderer.xr.setFoveation(SETTINGS.graphics.foveation);
    const want = SETTINGS.graphics.targetFrameRate, rates = session.supportedFrameRates;
    if (rates && Array.from(rates).includes(want) && session.updateTargetFrameRate) session.updateTargetFrameRate(want).catch(() => {});
  },

  /** Starts you facing the great tree, whichever way you are standing in your room. */
  respawn(trackedHead, quat) {
    const s = SETTINGS.spawn, f = new THREE.Vector3(0, 0, -1).applyQuaternion(quat), facing = Math.atan2(-f.x, -f.z);
    this.body.teleport([s.x, groundHeight(s.x, s.z) + 0.65, s.z], s.yaw - facing, trackedHead);
  },

  tick(time, delta) {
    if (!this.ready) return; const dt = Math.min(Math.max(delta / 1000, 0.001), 0.05); this.time += dt;
    if (this.mode === 'menu') { if (this.el.is('vr-mode')) this.enterVR(); if (this.mode === 'menu') return; } // waits until the headset session is truly running
    const frame = this.el.frame, space = this.el.renderer.xr.getReferenceSpace(), xr = this.xr; if (!frame || !space || !frame.session) return;
    xr.read(frame, space, dt); if (!xr.trackedOnce) return;
    if (this.mode === 'waiting') { this.respawn(xr.head, xr.headQuat); this.mode = 'xr'; }
    if (xr.turn) this.body.turn(xr.turn, xr.head);
    const tracked = { head: xr.head, hands: xr.hands.map(h => (h.tracked ? h.pos : null)) }; this.pose.headQuat.copy(xr.headQuat);
    this.body.step(dt, tracked); if (this.body.head[1] < -4) this.respawn(xr.head, xr.headQuat);
    this.present(dt, xr.hands); if (DEBUG) this.report(delta);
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
    this.tunnel.update(dt, b.velocity, airborne);
    this.pears.list.forEach((p, i) => { const m = this.pearMeshes[i], s = Math.hypot(...p.spin); m.position.set(...p.pos); if (p.heldBy >= 0) m.quaternion.slerp(pose.hands[p.heldBy].quat, 0.3); else if (s > 0.05) m.quaternion.premultiply(this.q.setFromAxisAngle(this.axis.set(p.spin[0] / s, p.spin[1] / s, p.spin[2] / s), Math.min(s * dt, 0.5))); });
    this.lamp.update(b.head, dt); this.avatar.update(dt, pose); this.sky.update(this.time, b.head);
  },

  /** Add ?debug to the address to see measured performance. */
  report(delta) {
    this.frames = (this.frames || 0) + 1; this.clock = (this.clock || 0) + delta; this.slowest = Math.max(this.slowest || 0, delta); if (this.clock < 1000) return;
    const i = this.el.renderer.info.render, text = `${Math.round((this.frames * 1000) / this.clock)} fps\n${Math.round(this.slowest)} ms worst\n${i.calls} draws  ${Math.round(i.triangles / 1000)}k tris`; this.frames = this.clock = this.slowest = 0;
    if (!this.board) { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const t = new THREE.CanvasTexture(c); this.board = { c, t }; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.06), new THREE.MeshBasicMaterial({ map: t, fog: false, depthTest: false, transparent: true })); m.renderOrder = 50; m.position.set(0, -0.17, -0.6); this.camera.add(m); }
    const x = this.board.c.getContext('2d'); x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#cfe58a'; x.font = '24px monospace'; text.split('\n').forEach((l, n) => x.fillText(l, 8, 28 + n * 28)); this.board.t.needsUpdate = true;
  },
});

// Attach only after registration, so load order can never matter.
document.querySelector('a-scene').setAttribute('pearrot-game', '');
