// Keyboard and mouse input for the live game. Held keys give a movement
// vector; one-shot presses (gather, swing, eat, build, craft toggle) are
// queued and taken once by the loop, so a press between frames is never
// lost and never counted twice. The output shape is the plain input object
// world.step() consumes — the screenshot autopilot builds the same shape.

const HELD = new Map();
function bind(code, field) { HELD.set(code, field); }
bind('KeyW', 'up'); bind('ArrowUp', 'up');
bind('KeyS', 'down'); bind('ArrowDown', 'down');
bind('KeyA', 'left'); bind('ArrowLeft', 'left');
bind('KeyD', 'right'); bind('ArrowRight', 'right');

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false };
  let queue = { action: false, swing: false, eat: false, build: -1, craftToggle: false, recipeDelta: 0, confirm: false, pause: false };

  window.addEventListener('keydown', (event) => {
    const field = HELD.get(event.code);
    if (field) { held[field] = true; event.preventDefault(); return; }
    if (event.repeat) return;
    if (event.code === 'KeyE') queue.action = true;
    else if (event.code === 'Space') { queue.swing = true; queue.confirm = true; }
    else if (event.code === 'KeyQ') queue.eat = true;
    else if (event.code === 'KeyC' || event.code === 'Tab') { queue.craftToggle = true; event.preventDefault(); }
    else if (event.code === 'Digit1') queue.build = 0;
    else if (event.code === 'Digit2') queue.build = 1;
    else if (event.code === 'Digit3') queue.build = 2;
    else if (event.code === 'KeyR') queue.recipeDelta = 1;
    else if (event.code === 'KeyP' || event.code === 'Escape') queue.pause = true;
    else if (event.code === 'Enter') queue.confirm = true;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const field = HELD.get(event.code);
    if (field) held[field] = false;
  });
  window.addEventListener('blur', () => { held.up = held.down = held.left = held.right = false; });
  canvas.addEventListener('pointerdown', () => { queue.confirm = true; queue.action = true; });

  return {
    /** The input object for this frame; one-shot presses are consumed. */
    take() {
      const input = {
        mx: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        my: (held.down ? 1 : 0) - (held.up ? 1 : 0),
        action: queue.action, swing: queue.swing, eat: queue.eat,
        build: queue.build, craftToggle: queue.craftToggle, recipeDelta: queue.recipeDelta,
        confirm: queue.confirm, pause: queue.pause,
      };
      queue = { action: false, swing: false, eat: false, build: -1, craftToggle: false, recipeDelta: 0, confirm: false, pause: false };
      return input;
    },
  };
}
export const IDLE_INPUT = { mx: 0, my: 0, action: false, swing: false, eat: false, build: -1, craftToggle: false, recipeDelta: 0, confirm: false, pause: false };
