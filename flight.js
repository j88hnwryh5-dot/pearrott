// Flight: flap both wings down to climb, hold them out to glide.
// Pure physics, like locomotion.js. It only ever changes the player's velocity.
import { clamp, smoothstep } from './math.js';

export class Flight {
  constructor(settings, boost = 1) { this.s = { ...settings, glideSpeed: settings.glideSpeed * boost, maxClimb: settings.maxClimb * boost, flapLift: settings.flapLift * boost }; this.last = [null, null]; this.speed = [0, 0]; this.glide = 0; this.power = 0; this.weight = 1; this.bank = 0; }

  reset() { this.last = [null, null]; this.speed = [0, 0]; this.glide = this.power = this.bank = 0; this.weight = 1; }

  /** body = the Locomotion object. Call once per frame, before it moves. */
  update(dt, tracked, body) {
    const s = this.s, [l, r] = tracked.hands, free = !body.hands.some(h => h.touching);
    if (!l || !r) { this.reset(); return; }

    // How fast is each hand sweeping down, measured against your own head?
    // (Ducking or jumping in real life therefore does not count as a flap.)
    tracked.hands.forEach((h, i) => {
      const y = h[1] - tracked.head[1], raw = this.last[i] === null ? 0 : clamp((this.last[i] - y) / dt, -5, 5);
      this.last[i] = y; this.speed[i] += (raw - this.speed[i]) * (1 - Math.exp(-40 * dt));
    });

    const ax = r[0] - l[0], az = r[2] - l[2], span = Math.hypot(ax, az), v = body.velocity;
    // Wings push along whichever way your chest faces: at right angles to your arms.
    const c = Math.cos(body.yaw), q = Math.sin(body.yaw), fx = az / (span || 1), fz = -ax / (span || 1), forward = [fx * c + fz * q, -fx * q + fz * c];

    // FLAP: both wings sweep down, at roughly the same time. Small, lazy or uneven flaps
    // count too. Running and jumping keep the hands low, so they never set this off.
    // The square root helps small arms: a modest flap still lifts well.
    const thin = 1 - smoothstep(s.ceiling - 1.5, s.ceiling, body.head[1]); // air gets thin near the ceiling
    const slow = Math.min(...this.speed), fast = Math.max(...this.speed), height = (l[1] + r[1]) / 2 - tracked.head[1];
    const sweep = (slow > 0.1 ? Math.sqrt(Math.max(slow * 0.6 + fast * 0.4 - s.flapThreshold, 0)) : 0) * smoothstep(-0.78, -0.5, height) * smoothstep(s.flapSpan[0], s.flapSpan[1], span);
    this.power = free ? sweep * (1 - (s.tired || 0)) : 0; // tired: 0 fresh, 1 no lift at all
    if (this.power > 0) {
      const push = s.flapLift * this.power * dt;
      v[1] += Math.max(Math.min(push * thin, s.maxClimb - v[1]), 0);
      v[0] += forward[0] * push * s.flapForward; v[2] += forward[1] * push * s.flapForward;
    }

    // GLIDE: arms out to the sides, off the ground and not holding on to anything.
    const airborne = free && !body.grounded && body.airTime > 0.1;
    const open = airborne && !(s.tired > 0) ? smoothstep(s.glideSpan[0], s.glideSpan[1], span) * smoothstep(-0.56, -0.44, height) : 0;
    this.glide += (open - this.glide) * (1 - Math.exp(-(open > this.glide ? 14 : 7) * dt));
    if (!free || body.grounded) this.glide = 0;
    this.weight = 1 - s.wingSupport * Math.max(this.glide, this.power > 0 ? 1 : 0);
    this.bank += (clamp((l[1] - r[1]) / (span || 1), -0.7, 0.7) * this.glide - this.bank) * (1 - Math.exp(-10 * dt));
    if (this.glide > 0.01) {
      const g = this.glide;
      if (v[1] < -s.sinkSpeed) v[1] += (-s.sinkSpeed - v[1]) * (1 - Math.exp(-16 * g * dt));
      // Dip a wing to slide that way. Your view never rotates by itself, which is easier on the stomach.
      const dx = forward[0] - forward[1] * this.bank * s.steer, dz = forward[1] + forward[0] * this.bank * s.steer, k = 1 - Math.exp(-s.glideGrip * g * dt), d = Math.hypot(dx, dz);
      v[0] += ((dx / d) * s.glideSpeed - v[0]) * k; v[2] += ((dz / d) * s.glideSpeed - v[2]) * k;
    }
    if (body.head[1] > s.ceiling && v[1] > 0) v[1] *= Math.exp(-(6 + (body.head[1] - s.ceiling) * 30) * dt);
  }
}
