// Keeps monsters outside solid things. Used by the hunter and by the Mimic.
const E = 0.05;

/**
 * Moves pos by (dx, dz) in small steps, so nothing is too thin or too fast to stop it, and pushes it back out of anything
 * it touches. levels = [[height in the world, radius], ...], the parts of the body that have to fit. give = how far it may be pushed in one go. vel loses whatever speed was going into the wall.
 */
export function slide(solid, pos, dx, dz, levels, vel, give = 9) {
  const long = Math.hypot(dx, dz), steps = Math.min(Math.ceil(long / 0.05) || 1, 12);
  for (let s = 0; s < steps; s++) {
    const was = [pos[0], pos[2]], tight = levels.map(([y, r]) => Math.min(solid(pos[0], y, pos[2]), r)); pos[0] += dx / steps; pos[2] += dz / steps;
    for (let pass = 0; pass < 3; pass++) {
      let clear = true;
      for (const [y, r] of levels) {
        const d = solid(pos[0], y, pos[2]) - r; if (d >= 0) continue; const nx = solid(pos[0] + E, y, pos[2]) - solid(pos[0] - E, y, pos[2]), nz = solid(pos[0], y, pos[2] + E) - solid(pos[0], y, pos[2] - E), l = Math.hypot(nx, nz); if (l < 0.02) continue;
        clear = false; const by = Math.min(-d, 0.06, give); give -= by; pos[0] += nx / l * by; pos[2] += nz / l * by; const into = vel ? (vel[0] * nx + vel[1] * nz) / l : 0; if (into < 0) { vel[0] -= nx / l * into; vel[1] -= nz / l * into; }
      }
      if (clear) break;
    }
    // Still further inside something than it was before? Then it does not get to take this step at all.
    if (levels.some(([y], i) => { const d = solid(pos[0], y, pos[2]); return d < 0.03 && d < tight[i] - 0.002; })) { pos[0] = was[0]; pos[2] = was[1]; if (vel) { vel[0] *= 0.5; vel[1] *= 0.5; } return true; }
  }
  return false;
}
