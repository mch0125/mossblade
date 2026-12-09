export function createInput(joyEl, knobEl, interactBtn, attackBtn) {
  const keys = new Set();
  let joy = { dx: 0, dy: 0 }, joyId = null, handlers = [], atkHandlers = [];
  const fire = () => handlers.forEach((f) => f());
  const fireAtk = () => atkHandlers.forEach((f) => f());

  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if ((k === 'e' || k === ' ') && !e.repeat) fire();
    if ((k === 'f' || k === 'j') && !e.repeat) fireAtk();
    keys.add(k);
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  function setJoy(e) {
    const r = joyEl.getBoundingClientRect();
    let x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2, len = Math.hypot(x, y);
    if (len > max) { x = (x / len) * max; y = (y / len) * max; }
    joy = { dx: x / max, dy: y / max };
    knobEl.style.transform = `translate(${x}px, ${y}px)`;
  }
  joyEl.addEventListener('pointerdown', (e) => { joyId = e.pointerId; joyEl.setPointerCapture(joyId); setJoy(e); });
  joyEl.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) setJoy(e); });
  const endJoy = (e) => { if (e.pointerId !== joyId) return; joyId = null; joy = { dx: 0, dy: 0 }; knobEl.style.transform = ''; };
  joyEl.addEventListener('pointerup', endJoy);
  joyEl.addEventListener('pointercancel', endJoy);
  interactBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); fire(); });
  attackBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); fireAtk(); });

  return {
    read() {
      let dx = joy.dx, dy = joy.dy;
      if (keys.has('arrowleft') || keys.has('a')) dx -= 1;
      if (keys.has('arrowright') || keys.has('d')) dx += 1;
      if (keys.has('arrowup') || keys.has('w')) dy -= 1;
      if (keys.has('arrowdown') || keys.has('s')) dy += 1;
      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      return { dx: Math.abs(dx) < 0.15 ? 0 : dx, dy: Math.abs(dy) < 0.15 ? 0 : dy };
    },
    onInteract(fn) { handlers.push(fn); },
    onAttack(fn) { atkHandlers.push(fn); },
  };
}
