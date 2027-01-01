// Simulated arms for iPad and keyboard preview. They only MOVE THE HANDS: the same
// physics as the headset turns that into movement, so this is an honest test.
import { lerp } from './math.js';
const EYE = 1.6;

export class SimulatedPlayer {
  constructor() { this.move = [0, 0]; this.hop = false; this.grip = 0; this.phase = 0; this.hopTime = -1; this.pitch = 0; this.hands = [[-0.24, EYE - 0.42, -0.3], [0.24, EYE - 0.42, -0.3]]; }

  /** Returns tracked poses shaped exactly like the headset's. */
  update(dt) {
    const [mx, my] = this.move, amount = Math.min(Math.hypot(mx, my), 1);
    if (this.hop && this.hopTime < 0) this.hopTime = 0;
    this.hop = false;
    if (amount > 0.1) this.phase = (this.phase + dt * (1.1 + amount * 0.7)) % 1;
    const dirX = amount ? mx / Math.hypot(mx, my) : 0, dirZ = amount ? -my / Math.hypot(mx, my) : -1;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1; let goal = [side * 0.24, EYE - 0.42, -0.3], speed = 12;
      if (this.hopTime >= 0) { // both hands reach down, then shove hard
        const t = this.hopTime, reach = t < 0.16 ? 0.02 : 0.02 + Math.min((t - 0.16) / 0.14, 1) * 0.3, lean = amount > 0.1 ? Math.min(Math.max(t - 0.16, 0) / 0.14, 1) * 0.3 : 0;
        goal = t < 0.34 ? [side * 0.24 - dirX * lean, EYE - 0.69 - reach, -0.12 - dirZ * lean * (amount > 0.1 ? 1 : 0)] : goal; speed = 60;
      } else if (amount > 0.1) { // alternate strokes: plant, pull past the body, lift, repeat
        const p = (this.phase + i * 0.5) % 1, plant = p < 0.56, k = plant ? p / 0.56 : (p - 0.56) / 0.44, along = (plant ? lerp(0.32, -0.34, k) : lerp(-0.34, 0.32, k)) * (0.5 + amount * 0.5);
        goal = [side * 0.22 + dirX * along, EYE - (plant ? 0.765 : 0.765 - Math.sin(k * Math.PI) * 0.22), dirZ * along]; speed = 45;
      }
      const f = 1 - Math.exp(-speed * dt); for (let a = 0; a < 3; a++) this.hands[i][a] += (goal[a] - this.hands[i][a]) * f;
    }
    if (this.hopTime >= 0 && (this.hopTime += dt) > 0.6) this.hopTime = -1;
    return { head: [0, EYE, 0], hands: [[...this.hands[0]], [...this.hands[1]]] };
  }
}
