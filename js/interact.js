// Единая система взаимодействий (машины + сюжетные предметы, двери, щиток, колонки)
const Interact = (() => {
  const btnEnterEl = document.getElementById('btn-enter');
  const btnExitEl = document.getElementById('btn-exit');
  const worldItems = [];
  let activeCallback = null;

  function onPrimaryPress(e) {
    if (e) e.preventDefault();
    if (player.mode === 'walk' && activeCallback) activeCallback();
  }
  function onExitPress(e) {
    if (e) e.preventDefault();
    exitCar();
  }

  btnEnterEl.addEventListener('touchstart', onPrimaryPress, { passive: false });
  btnEnterEl.addEventListener('click', onPrimaryPress);
  btnExitEl.addEventListener('touchstart', onExitPress, { passive: false });
  btnExitEl.addEventListener('click', onExitPress);

  return {
    register(item) { worldItems.push(item); return item; },
    triggerKeyAction() {
      if (player.mode === 'walk') onPrimaryPress();
      else exitCar();
    },
    updateWalkPrompt() {
      activeCallback = null;
      let bestDist = Infinity;
      let bestLabel = null;
      let bestDisabled = false;
      let bestCb = null;

      for (let i = 0; i < worldItems.length; i++) {
        const it = worldItems[i];
        if (it.enabled && !it.enabled()) continue;
        const d = Math.hypot(it.x - player.x, it.z - player.z);
        if (d < (it.radius || 2.6) && d < bestDist) {
          bestDist = d;
          bestLabel = typeof it.label === 'function' ? it.label() : it.label;
          bestDisabled = false;
          bestCb = it.action;
        }
      }

      for (let i = 0; i < cars.length; i++) {
        const c = cars[i];
        const d = Math.hypot(c.x - player.x, c.z - player.z);
        if (d < 4.0 && d < bestDist) {
          bestDist = d;
          if (c.driverId && c.driverId !== MY_ID) {
            bestLabel = 'ЗАНЯТО';
            bestDisabled = true;
            bestCb = null;
          } else {
            bestLabel = 'СЕСТЬ (' + c.name.split(' ')[0] + ')';
            bestDisabled = false;
            bestCb = () => enterCar(i);
          }
        }
      }

      if (bestLabel) {
        btnEnterEl.style.display = 'flex';
        btnEnterEl.textContent = bestLabel;
        btnEnterEl.classList.toggle('disabled', bestDisabled);
        activeCallback = bestCb;
      } else {
        btnEnterEl.style.display = 'none';
      }
    }
  };
})();
