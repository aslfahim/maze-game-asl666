// Keyboard (WASD / arrows) plus mouse: click a corridor and the librarian walks there.
export function createInput(canvas, hooks) {
  const keys = new Set();
  const state = { keys, mouse: { x: -1, y: -1, down: false } };

  const tracked = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  window.addEventListener('keydown', (e) => {
    if (tracked.includes(e.code)) { keys.add(e.code); e.preventDefault(); hooks.onManual(); }
    if (e.code === 'KeyP' || e.code === 'Escape') hooks.onPause();
    if (e.code === 'KeyR') hooks.onRestart();
    if (e.code === 'KeyM') hooks.onMute();
    if (e.code === 'Enter' || e.code === 'Space') hooks.onConfirm();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  }
  canvas.addEventListener('pointermove', (e) => { Object.assign(state.mouse, toCanvas(e)); });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toCanvas(e);
    state.mouse.down = true;
    hooks.onClick(p.x, p.y);
  });
  window.addEventListener('pointerup', () => { state.mouse.down = false; });

  state.axis = () => {
    let x = 0, y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    const len = Math.hypot(x, y) || 1;
    return { x: x / len, y: y / len, active: x !== 0 || y !== 0 };
  };
  return state;
}
