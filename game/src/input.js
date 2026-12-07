// input.js — keyboard + mouse for TARKAM NIGHT.
// Every key name is lowercased before comparing: 'Shift' and 'shift'
// are different strings, and a sprint that never fires is the result
// of forgetting this. Edge actions (pass, tackle, switch, Enter, shoot
// release) are latched and consumed once by the frame loop.
export class Input {
  constructor(canvas, onClick) {
    this.keys = new Set();
    this.passQueued = false;
    this.tackleQueued = false;
    this.switchQueued = false;
    this.enterQueued = false;
    this.shootReleased = false;
    this.onClick = onClick || null;

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      this.keys.add(k);
      if (k === 'x') this.passQueued = true;
      if (k === 'z') this.tackleQueued = true;
      if (k === 'q') this.switchQueued = true;
      if (k === 'enter') this.enterQueued = true;
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      this.keys.delete(k);
      if (k === 'c') this.shootReleased = true;
    });
    window.addEventListener('blur', () => this.keys.clear());
    if (canvas) {
      canvas.addEventListener('mousedown', (e) => {
        if (!this.onClick) return;
        const rect = canvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
        const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
        this.onClick(x, y);
      });
    }
  }

  // Movement vector from arrows or WASD, normalised, -1..1 each axis.
  moveVector() {
    let mx = 0;
    let my = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) mx -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) mx += 1;
    if (this.keys.has('arrowup') || this.keys.has('w')) my -= 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) my += 1;
    if (mx !== 0 && my !== 0) {
      const inv = 1 / Math.hypot(mx, my);
      mx *= inv;
      my *= inv;
    }
    return { mx, my };
  }

  get sprint() {
    return this.keys.has('shift');
  }
  get shootHeld() {
    return this.keys.has('c');
  }
  consumePass() {
    const v = this.passQueued;
    this.passQueued = false;
    return v;
  }
  consumeTackle() {
    const v = this.tackleQueued;
    this.tackleQueued = false;
    return v;
  }
  consumeSwitch() {
    const v = this.switchQueued;
    this.switchQueued = false;
    return v;
  }
  consumeEnter() {
    const v = this.enterQueued;
    this.enterQueued = false;
    return v;
  }
  consumeShootRelease() {
    const v = this.shootReleased;
    this.shootReleased = false;
    return v;
  }
}
