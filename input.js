// Reads head and hands straight from WebXR: Touch controllers, or bare hands if
// controllers are put down. Everything is returned in tracking space.
export class XRInput {
  constructor(settings) {
    this.s = settings; this.turning = { kind: 'snap', amount: 4 }; this.trackedOnce = false; this.head = [0, 1.6, 0]; this.headQuat = new THREE.Quaternion();
    this.hands = [0, 1].map(() => ({ tracked: false, lost: 1, pos: [0, 0, 0], quat: new THREE.Quaternion(), grip: 0, source: null, mode: 'none' }));
    this.stick = 0; this.turn = 0; this.menu = this.power = this.shift = this.remove = false; this.trigger = 0; this.was = {}; this.y = false; this.q = new THREE.Quaternion(); this.axis = new THREE.Vector3(0, 0, 1);
  }

  read(frame, space, dt) {
    const viewer = frame.getViewerPose(space); this.turn = 0; this.menu = this.power = this.shift = this.remove = this.mute = false; this.trigger = 0; this.dt = dt;
    if (viewer) { const t = viewer.transform; this.head = [t.position.x, t.position.y, t.position.z]; this.headQuat.set(t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w); this.trackedOnce = true; }
    for (const h of this.hands) { h.found = false; }
    for (const src of frame.session.inputSources) {
      const i = src.handedness === 'left' ? 0 : src.handedness === 'right' ? 1 : -1; if (i < 0) continue;
      const h = this.hands[i]; if (h.found && src.hand) continue; // prefer a controller if both are reported
      src.hand ? this.readHand(frame, space, src, h) : this.readController(frame, space, src, h, i);
    }
    // Brief tracking drop-outs hold the last pose instead of making the hand vanish.
    for (const h of this.hands) { h.lost = h.found ? 0 : h.lost + dt; h.tracked = h.lost < 0.25; if (!h.tracked) { h.source = null; h.grip = 0; } }
  }

  readController(frame, space, src, h, i) {
    const grip = src.gripSpace && frame.getPose(src.gripSpace, space), ray = frame.getPose(src.targetRaySpace, space); if (!grip && !ray) return;
    const p = (grip || ray).transform.position, o = (ray || grip).transform.orientation;
    h.found = true; h.source = src; h.mode = 'controller'; h.pos = [p.x, p.y, p.z];
    const roll = (i ? -1 : 1) * this.s.hands.controllerRollDegrees * Math.PI / 180;
    h.quat.set(o.x, o.y, o.z, o.w).multiply(this.q.setFromAxisAngle(this.axis, roll));
    const b = src.gamepad && src.gamepad.buttons, axes = (src.gamepad && src.gamepad.axes) || []; h.grip = b ? Math.max(b[1] ? b[1].value : 0, b[0] ? b[0].value : 0) : 0;
    if (b && this.once('stick' + i, b[3])) this.mute = true; const menuHand = this.lefty ? 1 : 0; if (i === menuHand) { const y = !!(b && b[5] && b[5].pressed); this.menu = y && !this.y; this.y = y; this.holding = y ? (this.holding || 0) + this.dt : 0; this.shift = this.once('x', b && b[4]); } else { this.power = this.once('a', b && b[4]); this.remove = this.once('b', b && b[5]); this.trigger = b && b[0] ? b[0].value : 0; } // Y on the left controller: true for one frame
    if (i !== menuHand) { // right stick (left stick for left-handed players): turn in steps, or smoothly. this.turning = { kind: 'snap' | 'smooth' | 'off', amount: 1-9 }
      const x = axes.length >= 4 ? axes[2] : axes[0] || 0, t = this.turning;
      if (t.kind === 'smooth') this.turn = Math.abs(x) > 0.15 ? -x * t.amount * 0.45 * this.dt : 0;
      else if (Math.abs(x) > 0.7 && !this.stick) { this.stick = Math.sign(x); if (t.kind === 'snap') this.turn = (-this.stick * t.amount * 11.25 * Math.PI) / 180; } else if (Math.abs(x) < 0.3) this.stick = 0;
    }
  }

  /** True for the one frame in which a button goes down. */
  once(k, b) { const down = !!(b && b.pressed), hit = down && !this.was[k]; this.was[k] = down; return hit; }

  readHand(frame, space, src, h) {
    const at = name => { const j = src.hand.get(name); return j && frame.getJointPose(j, space); };
    const palm = at('middle-finger-metacarpal'), knuckle = at('middle-finger-phalanx-proximal'), tip = at('middle-finger-tip'), wrist = at('wrist'); if (!palm || !knuckle) return;
    const a = palm.transform.position, k = knuckle.transform.position, o = palm.transform.orientation;
    h.found = true; h.source = src; h.mode = 'hand'; h.pos = [(a.x + k.x) / 2, (a.y + k.y) / 2, (a.z + k.z) / 2]; h.quat.set(o.x, o.y, o.z, o.w);
    if (tip && wrist) { const t = tip.transform.position, w = wrist.transform.position, open = Math.hypot(t.x - w.x, t.y - w.y, t.z - w.z), size = Math.hypot(k.x - w.x, k.y - w.y, k.z - w.z) || 0.09; h.grip = Math.max(0, Math.min(1, (1.85 - open / size) / 0.75)); }
  }

  pulse(i, strength, ms) {
    if (this.calm && strength < 0.5) return; // BUZZ WHEN TOUCHING is off: only important shakes are left
    const g = this.hands[i].source && this.hands[i].source.gamepad, motor = g && g.hapticActuators && g.hapticActuators[0];
    if (motor && motor.pulse) motor.pulse(Math.min(strength, 1), ms);
  }
}
