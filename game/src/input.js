// Keyboard and pointer flight controls. Held keys and the pointer's offset from the
// screen centre combine into one steering vector; one-shot presses (confirm, pause,
// mute, sector practice) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_SECTOR_1 = 8;
export const ACTION_SECTOR_2 = 16;
export const ACTION_SECTOR_3 = 32;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const BOOST = new Set(['ShiftLeft', 'ShiftRight']);
const BRAKE = new Set(['ControlLeft', 'ControlRight', 'KeyB']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  const held = { left: false, right: false, up: false, down: false, boost: false, brake: false };
  const pointer = { active: false, x: 0, y: 0, down: false };
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (BOOST.has(event.code)) held.boost = true;
    else if (BRAKE.has(event.code)) held.brake = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (event.code === 'Digit1') actions |= ACTION_SECTOR_1;
    else if (event.code === 'Digit2') actions |= ACTION_SECTOR_2;
    else if (event.code === 'Digit3') actions |= ACTION_SECTOR_3;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (BOOST.has(event.code)) held.boost = false;
    else if (BRAKE.has(event.code)) held.brake = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything.
  window.addEventListener('blur', () => {
    for (const key of Object.keys(held)) held[key] = false;
    pointer.active = false;
    pointer.down = false;
  });

  function setPointer(event) {
    const rect = target.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    pointer.active = true;
  }
  target.addEventListener('pointermove', setPointer);
  target.addEventListener('pointerdown', (event) => {
    setPointer(event);
    pointer.down = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    pointer.down = false;
  });
  target.addEventListener('pointerleave', () => {
    pointer.active = false;
  });

  const clamp = (v) => Math.max(-1, Math.min(1, v));

  return {
    /**
     * The steering the pilot is asking for this frame: x rolls left/right, y climbs
     * (up is positive, as a stick pulled toward the pilot would not be — this is an
     * arcade stick, up means up), boost and brake shape the throttle.
     */
    read() {
      let x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      let y = (held.up ? 1 : 0) - (held.down ? 1 : 0);
      if (pointer.active && Math.abs(pointer.x) > 0.08) x = clamp(x + pointer.x * 1.15);
      if (pointer.active && Math.abs(pointer.y) > 0.1) y = clamp(y - pointer.y * 1.05);
      return {
        x: clamp(x),
        y: clamp(y),
        boost: held.boost || pointer.down,
        brake: held.brake,
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
