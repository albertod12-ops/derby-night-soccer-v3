// Keyboard + mouse input. Keys are read per frame; edge presses are queued
// and consumed once by the match update.
export function createInput() {
  const input = {
    keys: new Set(),
    moveX: 0,
    moveY: 0,
    passPressed: false,
    shootHeld: false,
    shootReleased: false,
    finesseHeld: false,
    tackleHeld: false,
    switchPressed: false,
    mentality: null,
    subPressed: false,
    surgePressed: false,
    pausePressed: false,
    mutePressed: false,
    enterPressed: false,
    restartPressed: false,
    mouse: { x: 0, y: 0, clicked: false },
  };

  function onKey(e, down) {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (down && !input.keys.has(k)) {
      if (k === 'x') input.passPressed = true;
      if (k === ' ') input.shootReleased = false; // release is handled on keyup
      if (k === 'tab') {
        input.switchPressed = true;
        e.preventDefault();
      }
      if (k === '1') input.mentality = 0;
      if (k === '2') input.mentality = 1;
      if (k === '3') input.mentality = 2;
      if (k === '4') input.mentality = 3;
      if (k === 'u') input.subPressed = true;
      if (k === 'q') input.surgePressed = true;
      if (k === 'p') input.pausePressed = true;
      if (k === 'm') input.mutePressed = true;
      if (k === 'enter') input.enterPressed = true;
      if (k === 'r') input.restartPressed = true;
    }
    if (down) input.keys.add(k);
    else {
      input.keys.delete(k);
      if (k === ' ' || k === 'c') input.shootReleased = true;
    }
    // held states
    input.shootHeld = input.keys.has(' ') || input.keys.has('c');
    input.finesseHeld = input.keys.has('g');
    input.tackleHeld = input.keys.has('e') || input.keys.has('shift');
    // movement vector
    let mx = 0;
    let my = 0;
    if (input.keys.has('a') || input.keys.has('arrowleft')) mx -= 1;
    if (input.keys.has('d') || input.keys.has('arrowright')) mx += 1;
    if (input.keys.has('w') || input.keys.has('arrowup')) my -= 1;
    if (input.keys.has('s') || input.keys.has('arrowdown')) my += 1;
    const len = Math.hypot(mx, my) || 1;
    input.moveX = mx / len;
    input.moveY = my / len;
  }

  window.addEventListener('keydown', (e) => onKey(e, true));
  window.addEventListener('keyup', (e) => onKey(e, false));
  window.addEventListener('blur', () => input.keys.clear());
  window.addEventListener('mousemove', (e) => {
    const r = document.getElementById('game').getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
  });
  window.addEventListener('mousedown', (e) => {
    const r = document.getElementById('game').getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
    input.mouse.clicked = true;
    input.passPressed = true;
  });

  input.endFrame = function () {
    input.passPressed = false;
    input.shootReleased = false;
    input.switchPressed = false;
    input.mentality = null;
    input.subPressed = false;
    input.surgePressed = false;
    input.pausePressed = false;
    input.mutePressed = false;
    input.enterPressed = false;
    input.restartPressed = false;
    input.mouse.clicked = false;
  };

  return input;
}
