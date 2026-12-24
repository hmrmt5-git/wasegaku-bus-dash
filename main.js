import { BootScene } from './scenes/BootScene.js';
import { TitleScene } from './scenes/TitleScene.js';
import { RouteSelectScene } from './scenes/RouteSelectScene.js';
import { DepartureScene } from './scenes/DepartureScene.js';
import { RaceScene } from './scenes/RaceScene.js';
import { ArrivalScene } from './scenes/ArrivalScene.js';
import { ResultScene } from './scenes/ResultScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: 960,
  height: 540,
  backgroundColor: '#87CEEB',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene: [
    BootScene,
    TitleScene,
    RouteSelectScene,
    DepartureScene,
    RaceScene,
    ArrivalScene,
    ResultScene
  ]
};

// 選んだ設定を画面間で共有するための入れ物
window.GAME_STATE = {
  routeId: 'narita',
  timeOfDay: 'morning', // morning / noon / evening
  difficulty: 'normal', // easy / normal / hard
  players: 1,           // 1 / 2
  muted: false
};

new Phaser.Game(config);
