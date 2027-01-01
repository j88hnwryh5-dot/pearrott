// iPad touch controls and keyboard controls for the on-screen preview.
import { SimulatedPlayer } from './simhands.js';

export class ScreenInput {
  constructor(pad, knob, hopButton, grabButton, canvasArea) {
    this.sim = new SimulatedPlayer(); this.yawDelta = 0; this.pitch = -0.08; this.keys = new Set(); this.stick = [0, 0]; this.grab = false;
    const drag = (el, down, move, up) => {
      let id = null; el.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); down(e); e.preventDefault(); });
      el.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
      const end = e => { if (e.pointerId === id) { id = null; up(); } }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    };
    const steer = e => { const r = pad.getBoundingClientRect(); let x = ((e.clientX - r.left) / r.width) * 2 - 1, y = 1 - ((e.clientY - r.top) / r.height) * 2; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.stick = [x, y]; knob.style.transform = `translate(${x * 42}px, ${-y * 42}px)`; };
    drag(pad, steer, steer, () => { this.stick = [0, 0]; knob.style.transform = ''; });
    let lx = 0, ly = 0; drag(canvasArea, e => { lx = e.clientX; ly = e.clientY; }, e => { this.yawDelta -= (e.clientX - lx) * 0.0052; this.pitch = Math.max(-1.35, Math.min(1.2, this.pitch - (e.clientY - ly) * 0.0045)); lx = e.clientX; ly = e.clientY; }, () => {});
    drag(hopButton, () => { this.sim.hop = true; }, () => {}, () => {});
    drag(grabButton, () => { this.grab = true; grabButton.classList.add('on'); }, () => {}, () => { this.grab = false; grabButton.classList.remove('on'); });
    addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat) { this.sim.hop = true; e.preventDefault(); } this.keys.add(e.code); });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
  }
  update(dt) {
    const k = c => (this.keys.has(c) ? 1 : 0); this.sim.move = [this.stick[0] + k('KeyD') - k('KeyA'), this.stick[1] + k('KeyW') - k('KeyS')];
    this.sim.grip = this.grab || this.keys.has('KeyE') ? 1 : 0;
    return this.sim.update(dt);
  }
}
