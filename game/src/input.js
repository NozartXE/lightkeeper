// Keyboard + mouse, translated into one command per step. Live play reads the
// DOM; the shot autopilot builds the same command object directly, so shots
// play through the real rules and the real input path.
export const ACTION_GATHER = 'gather';
export const ACTION_SWING = 'swing';
export const ACTION_STOKE = 'stoke';
export const ACTION_EAT = 'eat';
export const ACTION_BUILD = 'build';
export const ACTION_MENU = 'menu';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';

export function emptyCommand() {
  return { moveX: 0, moveY: 0, actions: [] };
}

export function createInput(canvas) {
  const keys = new Set();
  const state = { mouseX: 0, mouseY: 0, mouseDown: false, clicked: false };
  const press = new Set(); // edge-triggered keys, consumed once per step

  function keyOf(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }
  window.addEventListener('keydown', (event) => {
    const key = keyOf(event);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (!keys.has(key)) press.add(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(keyOf(event)));
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    state.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    state.mouseDown = true;
    state.clicked = true;
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    state.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  window.addEventListener('mouseup', () => {
    state.mouseDown = false;
  });

  function readCommand() {
    const command = emptyCommand();
    const left = keys.has('a') || keys.has('arrowleft');
    const right = keys.has('d') || keys.has('arrowright');
    const up = keys.has('w') || keys.has('arrowup');
    const down = keys.has('s') || keys.has('arrowdown');
    command.moveX = (right ? 1 : 0) - (left ? 1 : 0);
    command.moveY = (down ? 1 : 0) - (up ? 1 : 0);
    if (command.moveX !== 0 && command.moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      command.moveX *= inv;
      command.moveY *= inv;
    }
    if (press.has('e')) command.actions.push(ACTION_GATHER);
    if (press.has('f')) command.actions.push(ACTION_STOKE);
    if (press.has('q')) command.actions.push(ACTION_EAT);
    if (press.has('b')) command.actions.push(ACTION_MENU);
    if (press.has('p')) command.actions.push(ACTION_PAUSE);
    if (press.has('r')) command.actions.push(ACTION_RESTART);
    if (press.has('enter')) command.actions.push(ACTION_BUILD);
    for (let digit = 1; digit <= 5; digit += 1) {
      if (press.has(String(digit))) command.actions.push(`select:${digit - 1}`);
    }
    if (state.clicked) command.actions.push(ACTION_SWING);
    command.mouseX = state.mouseX;
    command.mouseY = state.mouseY;
    command.mouseDown = state.mouseDown;
    press.clear();
    state.clicked = false;
    return command;
  }

  return { readCommand, state };
}
