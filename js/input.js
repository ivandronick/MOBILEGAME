// Слой ввода: нормализованные оси ходьбы/езды и свайп-обзор (в п.2 сюда переедет джойстик)
const Input = (() => {
  const btn = { left: false, right: false, gas: false, brake: false, wFwd: false, wBack: false, wLeft: false, wRight: false };
  const key = { left: false, right: false, gas: false, brake: false, wFwd: false, wBack: false, wLeft: false, wRight: false };

  function bindHoldBtn(id, prop) {
    const el = document.getElementById(id);
    const onDown = (e) => { e.preventDefault(); btn[prop] = true; el.classList.add('active'); };
    const onUp = (e) => { e.preventDefault(); btn[prop] = false; el.classList.remove('active'); };
    el.addEventListener('touchstart', onDown, { passive: false });
    el.addEventListener('touchend', onUp, { passive: false });
    el.addEventListener('touchcancel', onUp, { passive: false });
    el.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', () => { btn[prop] = false; el.classList.remove('active'); });
  }
  bindHoldBtn('btn-left', 'left');
  bindHoldBtn('btn-right', 'right');
  bindHoldBtn('btn-gas', 'gas');
  bindHoldBtn('btn-brake', 'brake');
  bindHoldBtn('btn-walk-fwd', 'wFwd');
  bindHoldBtn('btn-walk-back', 'wBack');
  bindHoldBtn('btn-walk-left', 'wLeft');
  bindHoldBtn('btn-walk-right', 'wRight');

  window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA')  { key.left = true; key.wLeft = true; }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { key.right = true; key.wRight = true; }
    if (e.code === 'ArrowUp' || e.code === 'KeyW')    { key.gas = true; key.wFwd = true; }
    if (e.code === 'ArrowDown' || e.code === 'KeyS')  { key.brake = true; key.wBack = true; }
    if (e.code === 'KeyE' || e.code === 'KeyF') Interact.triggerKeyAction();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA')  { key.left = false; key.wLeft = false; }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { key.right = false; key.wRight = false; }
    if (e.code === 'ArrowUp' || e.code === 'KeyW')    { key.gas = false; key.wFwd = false; }
    if (e.code === 'ArrowDown' || e.code === 'KeyS')  { key.brake = false; key.wBack = false; }
  });

  // Свайп обзора
  let lookTouchId = null, lastLookX = 0, lastLookY = 0;
  let lookDx = 0, lookDy = 0;

  renderer.domElement.addEventListener('touchstart', (e) => {
    if (lookTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      lookTouchId = t.identifier;
      lastLookX = t.clientX;
      lastLookY = t.clientY;
    }
  }, { passive: true });

  renderer.domElement.addEventListener('touchmove', (e) => {
    if (lookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId) {
        lookDx += t.clientX - lastLookX;
        lookDy += t.clientY - lastLookY;
        lastLookX = t.clientX;
        lastLookY = t.clientY;
        break;
      }
    }
  }, { passive: true });

  function endLookTouch(e) {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId) { lookTouchId = null; break; }
    }
  }
  renderer.domElement.addEventListener('touchend', endLookTouch, { passive: true });
  renderer.domElement.addEventListener('touchcancel', endLookTouch, { passive: true });

  return {
    get isLooking() { return lookTouchId !== null; },
    consumeLook() {
      const out = { dx: lookDx, dy: lookDy };
      lookDx = 0; lookDy = 0;
      return out;
    },
    getWalkAxis() {
      const fwd = ((btn.wFwd || key.wFwd) ? 1 : 0) - ((btn.wBack || key.wBack) ? 1 : 0);
      const strafe = ((btn.wRight || key.wRight) ? 1 : 0) - ((btn.wLeft || key.wLeft) ? 1 : 0);
      const len = Math.hypot(fwd, strafe);
      return len > 1 ? { fwd: fwd / len, strafe: strafe / len } : { fwd, strafe };
    },
    getDriveAxis() {
      return {
        steer: ((btn.left || key.left) ? 1 : 0) - ((btn.right || key.right) ? 1 : 0),
        gas: (btn.gas || key.gas) ? 1 : 0,
        brake: (btn.brake || key.brake) ? 1 : 0
      };
    }
  };
})();
