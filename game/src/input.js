// Keyboard and mouse input: arrows or WASD drive, Space is the handbrake,
// and clicks are reported in canvas coordinates for the menu buttons.

export function createInput(canvas, viewWidth, viewHeight) {
  const state = {
    up: false, down: false, left: false, right: false, handbrake: false,
    confirmPressed: false,
    pausePressed: false,
    mutePressed: false,
    restartPressed: false,
    menuLeftPressed: false,
    menuRightPressed: false,
    menuUpPressed: false,
    menuDownPressed: false,
    click: null,
    hover: null,
    anyKeyPressed: false,
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * viewWidth;
    const y = ((event.clientY - rect.top) / rect.height) * viewHeight;
    return { x, y };
  }

  function onKeyDown(event) {
    const code = event.code;
    state.anyKeyPressed = true;
    if (code === 'ArrowUp' || code === 'KeyW') { state.up = true; state.menuUpPressed = true; }
    if (code === 'ArrowDown' || code === 'KeyS') { state.down = true; state.menuDownPressed = true; }
    if (code === 'ArrowLeft' || code === 'KeyA') { state.left = true; state.menuLeftPressed = true; }
    if (code === 'ArrowRight' || code === 'KeyD') { state.right = true; state.menuRightPressed = true; }
    if (code === 'Space') state.handbrake = true;
    if (code === 'Enter' || code === 'NumpadEnter') state.confirmPressed = true;
    if (code === 'KeyP' || code === 'Escape') state.pausePressed = true;
    if (code === 'KeyM') state.mutePressed = true;
    if (code === 'KeyR') state.restartPressed = true;
    if (code.startsWith('Arrow') || code === 'Space') event.preventDefault();
  }

  function onKeyUp(event) {
    const code = event.code;
    if (code === 'ArrowUp' || code === 'KeyW') state.up = false;
    if (code === 'ArrowDown' || code === 'KeyS') state.down = false;
    if (code === 'ArrowLeft' || code === 'KeyA') state.left = false;
    if (code === 'ArrowRight' || code === 'KeyD') state.right = false;
    if (code === 'Space') state.handbrake = false;
  }

  function onMouseDown(event) {
    state.click = canvasPoint(event);
    state.anyKeyPressed = true;
  }

  function onMouseMove(event) {
    state.hover = canvasPoint(event);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => {
    state.up = false;
    state.down = false;
    state.left = false;
    state.right = false;
    state.handbrake = false;
  });
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', onMouseMove);

  return {
    state,
    driveInput() {
      return {
        accelerate: state.up,
        brake: state.down,
        steer: (state.right ? 1 : 0) - (state.left ? 1 : 0),
        handbrake: state.handbrake,
      };
    },
    takeClick() {
      const click = state.click;
      state.click = null;
      return click;
    },
    clearFrameFlags() {
      state.confirmPressed = false;
      state.pausePressed = false;
      state.mutePressed = false;
      state.restartPressed = false;
      state.menuLeftPressed = false;
      state.menuRightPressed = false;
      state.menuUpPressed = false;
      state.menuDownPressed = false;
    },
  };
}

export function pointInRect(point, rect) {
  if (!point) return false;
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}
