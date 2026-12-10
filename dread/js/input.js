// 키보드/마우스/터치 통합 입력
export class Input {
  constructor() {
    this.keys = new Set();
    this.moveX = 0; this.moveZ = 0;       // -1..1 (z: 앞이 +)
    this.lookDX = 0; this.lookDY = 0;     // 프레임마다 소비
    this.runHeld = false; this.lightPressed = false;
    this.interactPressed = false;
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.locked = false;
    this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    this.look = { id: null, x: 0, y: 0 };
  }

  attach({ canvas, joyZone, lookZone, knob, base, btnRun, btnLight, btnAct, onLockChange }) {
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyE' || e.code === 'Space') this.interactPressed = true;
      if (e.code === 'KeyF') this.lightPressed = true;
      if (e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    document.addEventListener('mousedown', (e) => { if (this.locked && e.button === 0) this.lightPressed = true; });
    document.addEventListener('mousemove', (e) => { if (this.locked) { this.lookDX += e.movementX; this.lookDY += e.movementY; } });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; onLockChange && onLockChange(this.locked); });
    this.canvas = canvas;

    // 가상 조이스틱
    const R = 55;
    joyZone.addEventListener('pointerdown', (e) => {
      if (this.stick.id !== null) return;
      joyZone.setPointerCapture(e.pointerId);
      Object.assign(this.stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
      base.style.display = knob.style.display = 'block';
      base.style.left = knob.style.left = e.clientX + 'px'; base.style.top = knob.style.top = e.clientY + 'px';
    });
    joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.stick.id) return;
      let dx = e.clientX - this.stick.ox, dy = e.clientY - this.stick.oy;
      const m = Math.hypot(dx, dy); if (m > R) { dx = dx / m * R; dy = dy / m * R; }
      this.stick.x = dx / R; this.stick.y = dy / R;
      knob.style.left = this.stick.ox + dx + 'px'; knob.style.top = this.stick.oy + dy + 'px';
    });
    const endStick = (e) => {
      if (e.pointerId !== this.stick.id) return;
      this.stick.id = null; this.stick.x = this.stick.y = 0; base.style.display = knob.style.display = 'none';
    };
    joyZone.addEventListener('pointerup', endStick); joyZone.addEventListener('pointercancel', endStick);

    // 시점 드래그
    lookZone.addEventListener('pointerdown', (e) => {
      if (this.look.id !== null) return;
      lookZone.setPointerCapture(e.pointerId); this.look.id = e.pointerId; this.look.x = e.clientX; this.look.y = e.clientY;
    });
    lookZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.look.id) return;
      this.lookDX += (e.clientX - this.look.x) * 1.4; this.lookDY += (e.clientY - this.look.y) * 1.4;
      this.look.x = e.clientX; this.look.y = e.clientY;
    });
    const endLook = (e) => { if (e.pointerId === this.look.id) this.look.id = null; };
    lookZone.addEventListener('pointerup', endLook); lookZone.addEventListener('pointercancel', endLook);

    // 버튼
    const hold = (el, set) => {
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); set(true); });
      const up = () => set(false); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    };
    hold(btnRun, (v) => { this.runHeld = v; btnRun.classList.toggle('on', v); });
    btnLight.addEventListener('pointerdown', (e) => { e.preventDefault(); this.lightPressed = true; });
    btnAct.addEventListener('pointerdown', (e) => { e.preventDefault(); this.interactPressed = true; });
  }

  // 한 프레임 입력 스냅샷
  poll() {
    let x = 0, z = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    x += this.stick.x; z -= this.stick.y;
    const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; }
    const snap = {
      moveX: x, moveZ: z, lookDX: this.lookDX, lookDY: this.lookDY,
      run: this.runHeld || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      light: this.lightPressed, interact: this.interactPressed,
    };
    this.lookDX = this.lookDY = 0; this.interactPressed = false; this.lightPressed = false;
    return snap;
  }

  reset() { this.keys.clear(); this.lightPressed = false; this.interactPressed = false; this.lookDX = this.lookDY = 0; }
}
