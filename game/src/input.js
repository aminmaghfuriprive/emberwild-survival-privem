// Keyboard and mouse input: WASD/arrows to move, Space or click to swing the
// axe, E to gather, Q to eat, 1/2/3 to craft, C for the crafting panel.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mx: 0,
    my: 0,
    swing: false,
    swingX: 0,
    swingY: 0,
    pressed: new Set(),
    consume(code) {
      const had = this.pressed.has(code);
      this.pressed.delete(code);
      return had;
    },
  };

  function updateVector() {
    let mx = 0;
    let my = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    input.mx = mx;
    input.my = my;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) input.pressed.add(event.code);
    keys.add(event.code);
    updateVector();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    updateVector();
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.swing = true;
    input.swingX = event.clientX - rect.left;
    input.swingY = event.clientY - rect.top;
    input.pressed.add('MouseSwing');
  });
  window.addEventListener('blur', () => {
    keys.clear();
    updateVector();
  });
  return input;
}
