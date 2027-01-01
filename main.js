// PROJECT PEARROT, Stage 1. Connects A-Frame, input, physics and visuals.
import { SETTINGS } from './settings.js';
import { buildScenery } from './scenery.js';
import { solidDistance, groundHeight, PEAR_SPOTS } from './level.js';
import { Locomotion } from './locomotion.js';
import { PearPhysics } from './pears.js';
import { makePear } from './bird.js';
import { worldMaterial, actorMaterial, toGeometry, NearestLamp } from './materials.js';
import { makeSky, FOG } from './sky.js';
import { Avatar } from './avatar.js';
import { XRInput } from './input.js';
import { ScreenInput } from './touch.js';

const $ = id => document.getElementById(id), DEBUG = new URLSearchParams(location.search).has('debug');
const fail = e => { console.error(e); $('status').textContent = 'Something went wrong: ' + (e && e.message ? e.message : e); $('loader').classList.add('error'); $('loader').hidden = false; };
addEventListener('error', e => fail(e.error || e.message)); addEventListener('unhandledrejection', e => fail(e.reason));

AFRAME.registerComponent('pearrot-game', {
  init() { this.ready = false; this.time = 0; this.build().catch(fail); },

  async build() {
    const scene = this.el.object3D, g = SETTINGS.graphics, renderer = this.el.renderer;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setClearColor(FOG, 1);
    const data = await buildScenery(g.worldCell, p => { $('bar').style.width = Math.round(p * 100) + '%'; });
    const ground = worldMaterial(), blades = worldMaterial({ grain: false, doubleSided: true });
    const fixed = (mesh, material) => { const m = new THREE.Mesh(toGeometry(mesh), material); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); return m; };
    data.tiles.forEach(t => fixed(t, ground)); fixed(data.grass, blades); fixed(data.lanterns, blades);
    this.sky = makeSky(scene, g); this.lamp = new NearestLamp(); this.avatar = new Avatar(scene, this.lamp);

    this.body = new Locomotion(solidDistance, SETTINGS.move);
    this.pears = new PearPhysics(solidDistance, PEAR_SPOTS.map(([x, z]) => [x, groundHeight(x, z) + 0.4, z]), SETTINGS.hands);
    const pearGeo = toGeometry(makePear()), pearSkin = actorMaterial(this.lamp, { roughness: 0.5 });
    this.pearMeshes = this.pears.list.map((p, i) => { const m = new THREE.Mesh(pearGeo, pearSkin); m.castShadow = m.receiveShadow = true; m.rotation.set(0, i * 1.7, i % 2 ? 1.3 : 0.15); scene.add(m); return m; });

    this.xr = new XRInput(SETTINGS); this.screen = new ScreenInput($('pad'), $('knob'), $('hop'), $('grab'), $('look'));
    this.rig = $('rig').object3D; this.camera = $('camera').object3D; this.mode = 'screen'; this.pose = { head: [0, 0, 0], headQuat: new THREE.Quaternion(), velocity: [0, 0, 0], hands: [0, 1].map(() => ({ pos: [0, 0, 0], quat: new THREE.Quaternion(), grip: 0, visible: false })) };
    this.q = new THREE.Quaternion(); this.axis = new THREE.Vector3(); this.e = new THREE.Euler(0, 0, 0, 'YXZ');
    this.respawn([0, 1.6, 0]);
    this.el.addEventListener('exit-vr', () => { this.mode = 'screen'; $('ui').hidden = false; this.respawn([0, 1.6, 0]); });
    this.ready = true; $('bar').style.width = '100%'; $('loader').hidden = true; $('ui').hidden = false; this.setupVRButton();
  },

  async setupVRButton() {
    const ok = navigator.xr && await navigator.xr.isSessionSupported('immersive-vr').catch(() => false), b = $('vr'); $('touch').hidden = !!ok && !matchMedia('(any-pointer: coarse)').matches;
    if (!ok) { $('note').textContent = 'Preview mode. To play in VR, open this same page in the Quest browser.'; return; }
    b.hidden = false; $('note').textContent = 'Stand up, make space around you, then enter VR.';
    b.onclick = () => { const p = this.el.enterVR(); if (p && p.catch) p.catch(e => { $('note').textContent = 'VR did not start: ' + e.message; }); };
  },

  enterVR() {
    const session = this.el.renderer.xr.getSession && this.el.renderer.xr.getSession(); if (!session) return;
    this.mode = 'waiting'; this.xr.trackedOnce = false; $('ui').hidden = true;
    if (this.el.renderer.xr.setFoveation) this.el.renderer.xr.setFoveation(SETTINGS.graphics.foveation);
    const want = SETTINGS.graphics.targetFrameRate, rates = session.supportedFrameRates;
    if (rates && Array.from(rates).includes(want) && session.updateTargetFrameRate) session.updateTargetFrameRate(want).catch(() => {});
  },

  /** Starts you facing the great tree, whichever way you are standing in your room. */
  respawn(trackedHead, quat) {
    const s = SETTINGS.spawn; let facing = 0; if (quat) { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(quat); facing = Math.atan2(-f.x, -f.z); }
    this.body.teleport([s.x, groundHeight(s.x, s.z) + 0.85, s.z], s.yaw - facing, trackedHead);
  },

  tick(time, delta) {
    if (!this.ready) return; const dt = Math.min(Math.max(delta / 1000, 0.001), 0.05); this.time += dt;
    if (this.mode === 'screen' && this.el.is('vr-mode')) this.enterVR(); // waits until the headset session is truly running
    const frame = this.el.frame, space = this.mode !== 'screen' && this.el.renderer.xr.getReferenceSpace(); let tracked, quats, grips;
    if (this.mode !== 'screen') {
      if (!frame || !space || !frame.session) return; this.xr.read(frame, space, dt); if (!this.xr.trackedOnce) return;
      if (this.mode === 'waiting') { this.respawn(this.xr.head, this.xr.headQuat); this.mode = 'xr'; }
      if (this.xr.turn) this.body.turn(this.xr.turn, this.xr.head);
      tracked = { head: this.xr.head, hands: this.xr.hands.map(h => (h.tracked ? h.pos : null)) }; quats = this.xr.hands.map(h => h.quat); grips = this.xr.hands.map(h => h.grip); this.pose.headQuat.copy(this.xr.headQuat);
    } else {
      if (this.screen.yawDelta) { this.body.turn(this.screen.yawDelta, [0, 1.6, 0]); this.screen.yawDelta = 0; }
      tracked = this.screen.update(dt); this.pose.headQuat.setFromEuler(this.e.set(this.screen.pitch, 0, 0));
      quats = [0, 1].map(i => this.simQuats ? this.simQuats[i] : null); if (!this.simQuats) { this.simQuats = [0, 1].map(i => new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.15, i ? 0.15 : -0.15, 0))); quats = this.simQuats; } grips = [this.screen.sim.grip, this.screen.sim.grip];
    }
    this.body.step(dt, tracked); if (this.body.head[1] < -4) this.respawn(tracked.head, this.mode === 'xr' ? this.xr.headQuat : null);
    this.present(dt, tracked, quats, grips); if (DEBUG) this.report(delta);
  },

  /** Copies physics results onto everything you can see. */
  present(dt, tracked, quats, grips) {
    const b = this.body, pose = this.pose, yaw = this.q.setFromAxisAngle(this.axis.set(0, 1, 0), b.yaw);
    this.rig.position.set(...b.rig); this.rig.rotation.set(0, b.yaw, 0);
    if (this.mode === 'screen') { this.camera.position.set(...tracked.head); this.camera.quaternion.copy(pose.headQuat); }
    pose.headQuat.premultiply(yaw); pose.head = b.head; pose.velocity = b.velocity;
    pose.hands.forEach((h, i) => { h.visible = b.hands[i].active; h.pos = b.hands[i].pos; h.quat.copy(quats[i]).premultiply(yaw); h.grip = grips[i]; });
    const held = pose.hands.map(h => { this.axis.set(0, -0.055, -0.045).applyQuaternion(h.quat); return { pos: h.pos, grab: [h.pos[0] + this.axis.x, h.pos[1] + this.axis.y, h.pos[2] + this.axis.z], grip: h.grip, active: h.visible }; });
    const bumps = this.pears.step(dt, held);
    b.hands.forEach((h, i) => { if (h.impact > 0.5) this.xr.pulse(i, 0.15 + h.impact * 0.14, 35); else if (bumps[i]) this.xr.pulse(i, 0.25, 20); });
    this.pears.list.forEach((p, i) => { const m = this.pearMeshes[i], s = Math.hypot(...p.spin); m.position.set(...p.pos); if (p.heldBy >= 0) m.quaternion.slerp(pose.hands[p.heldBy].quat, 0.3); else if (s > 0.05) m.quaternion.premultiply(this.q.setFromAxisAngle(this.axis.set(p.spin[0] / s, p.spin[1] / s, p.spin[2] / s), Math.min(s * dt, 0.5))); });
    this.lamp.update(b.head, dt); this.avatar.update(dt, pose); this.sky.update(this.time, b.head);
  },

  /** Add ?debug to the address to see measured performance. */
  report(delta) {
    this.frames = (this.frames || 0) + 1; this.clock = (this.clock || 0) + delta; this.slowest = Math.max(this.slowest || 0, delta); if (this.clock < 1000) return;
    const i = this.el.renderer.info.render, text = `${Math.round((this.frames * 1000) / this.clock)} fps\n${Math.round(this.slowest)} ms worst\n${i.calls} draws  ${Math.round(i.triangles / 1000)}k tris`; this.frames = this.clock = this.slowest = 0;
    $('stats').hidden = false; $('stats').textContent = text;
    if (!this.board) { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const t = new THREE.CanvasTexture(c); this.board = { c, t }; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.06), new THREE.MeshBasicMaterial({ map: t, fog: false, depthTest: false, transparent: true })); m.renderOrder = 50; m.position.set(0, -0.17, -0.6); this.camera.add(m); }
    const x = this.board.c.getContext('2d'); x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#cfe58a'; x.font = '24px monospace'; text.split('\n').forEach((l, n) => x.fillText(l, 8, 28 + n * 28)); this.board.t.needsUpdate = true;
  },
});

// Attach only after registration, so load order can never matter.
document.querySelector('a-scene').setAttribute('pearrot-game', '');
