import Phaser from 'phaser';
import BootScene from './scenes/BootScene.js';
import HillScene from './scenes/HillScene.js';
import CombatScene from './scenes/CombatScene.js';

// 내부 해상도. 도트 게임이라 작게 그리고 화면에 맞춰 정수 배율 느낌으로 키운다.
export const GAME_WIDTH = 480;
export const GAME_HEIGHT = 270;

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#000000',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { y: 0 }, debug: false },
  },
  scene: [BootScene, CombatScene, HillScene],
};

new Phaser.Game(config);
