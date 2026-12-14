// Сюжетные сцены, фазы игры и триггеры прогресса (интро-радио, квест на АЗС)
const Story = {
  onStartGame() {
    GameState.phase = 'playing';
  },
  onRoadProgress(nearRoad, focusX, focusZ) {
    if (!GameState.flags.visitedGasStation && Math.hypot(focusX - (gasSample.x + 12), focusZ - gasSample.z) < 28) {
      GameState.flags.visitedGasStation = true;
      UI.showHint('АЗС-98 (1.0 КМ) • МАГАЗИН ЗАКРЫТ', 3500);
    }
  }
};
