// Pointer and keyboard input: mouse aim, hold-to-charge weight, hold-to-sweep,
// Q/E for the turn. Touch works the same way — drag to aim, hold to charge,
// release to deliver, hold again to sweep.

export class Input {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks;
    this.pointer = { x: 640, y: 432, down: false };
    this.keys = new Set();
    this.rubSpeed = 0;
    this.lastMove = null;

    // The page must never scroll or rubber-band while playing on touch.
    document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    canvas.addEventListener('pointermove', (e) => {
      const now = performance.now();
      if (this.holding && this.lastMove) {
        const dt = Math.max(1, now - this.lastMove.t) / 1000;
        const dist = Math.hypot(e.clientX - this.lastMove.x, e.clientY - this.lastMove.y);
        this.rubSpeed = this.rubSpeed * 0.6 + (dist / dt) * 0.4;
      }
      this.lastMove = { x: e.clientX, y: e.clientY, t: now };
      const p = this.toCanvas(e);
      this.pointer.x = p.x; this.pointer.y = p.y;
      hooks.onAim?.(p.x, p.y);
    });
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      const p = this.toCanvas(e);
      this.pointer = { x: p.x, y: p.y, down: true };
      hooks.onPress?.(p.x, p.y, 'pointer');
    });
    const release = (e) => {
      if (!this.pointer.down) return;
      this.pointer.down = false;
      const p = this.toCanvas(e);
      hooks.onRelease?.(p.x, p.y, 'pointer');
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const key = e.key.toLowerCase();
      this.keys.add(key);
      if (key === ' ') { e.preventDefault(); hooks.onPress?.(this.pointer.x, this.pointer.y, 'space'); }
      else hooks.onKey?.(key);
    });
    window.addEventListener('keyup', (e) => {
      const key = e.key.toLowerCase();
      this.keys.delete(key);
      if (key === ' ') hooks.onRelease?.(this.pointer.x, this.pointer.y, 'space');
    });
  }

  toCanvas(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  get holding() {
    return this.pointer.down || this.keys.has(' ');
  }
}
