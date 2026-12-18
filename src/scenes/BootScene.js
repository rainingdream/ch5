import Phaser from 'phaser';

// 에셋 로딩 씬. 지금은 도트가 없어서 임시 텍스처를 코드로 만든다.
// 나중에 PNG가 생기면 preload()에서 this.load.image / spritesheet 로 바꾸면 된다.
export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    // 예: this.load.spritesheet('hero', 'assets/hero.png', { frameWidth: 32, frameHeight: 32 });
  }

  create() {
    const g = this.make.graphics({ x: 0, y: 0 }, false);

    // 임시 주인공: 16x28 실루엣
    g.fillStyle(0x1a1a22, 1);
    g.fillRect(4, 0, 8, 8); // 머리
    g.fillRect(2, 8, 12, 12); // 몸
    g.fillRect(3, 20, 4, 8); // 다리
    g.fillRect(9, 20, 4, 8);
    g.generateTexture('hero', 16, 28);
    g.clear();

    // 담배 연기 입자 2x2
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 2, 2);
    g.generateTexture('smoke', 2, 2);
    g.clear();

    // 담뱃불 1x1
    g.fillStyle(0xff7a2a, 1);
    g.fillRect(0, 0, 1, 1);
    g.generateTexture('ember', 1, 1);
    g.destroy();

    this.scene.start('Hill');
  }
}
