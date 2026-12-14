// Управление HUD, подсказками и переключением панелей управления
const UI = (() => {
  const speedEl = document.getElementById('speed-display');
  const distEl = document.getElementById('dist-display');
  const hintBarEl = document.getElementById('hint-bar');
  const controlsWalkEl = document.getElementById('controls-walk');
  const controlsCarEl = document.getElementById('controls-car');
  let hintTimeout = null;

  return {
    showHint(text, ms = 2600) {
      hintBarEl.textContent = text;
      hintBarEl.style.display = 'block';
      clearTimeout(hintTimeout);
      hintTimeout = setTimeout(() => { hintBarEl.style.display = 'none'; }, ms);
    },
    setSpeed(text) { speedEl.textContent = text; },
    setDist(km) { distEl.textContent = km.toFixed(2) + ' КМ'; },
    setMode(mode) {
      controlsWalkEl.style.display = mode === 'walk' ? 'flex' : 'none';
      controlsCarEl.style.display = mode === 'car' ? 'flex' : 'none';
    }
  };
})();
