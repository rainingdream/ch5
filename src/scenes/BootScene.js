import Phaser from 'phaser';

// 에셋 로딩 씬. 도트가 없어서 임시 텍스처는 코드로 만든다.
// 나중에 PNG가 생기면 preload()에서 this.load.image / spritesheet 로 바꾸면 된다.

const AUDIO = [
  'sword_swing', 'sword_dash', 'sword_hit', 'sword_hit_heavy',
  'punch_swing', 'punch_hit', 'punch_hit_heavy', 'punch_charge',
  'tao_cast', 'tao_talisman', 'tao_hit',
  'swap', 'perfect', 'early',
  'bgm_training',
];

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    for (const key of AUDIO) {
      this.load.audio(key, [`assets/audio/${key}.ogg`, `assets/audio/${key}.mp3`]);
    }
  }

  create() {
    const g = this.make.graphics({ x: 0, y: 0 }, false);

    // 언덕 장면용 실루엣 주인공 16x28
    g.fillStyle(0x1a1a22, 1);
    g.fillRect(4, 0, 8, 8);
    g.fillRect(2, 8, 12, 12);
    g.fillRect(3, 20, 4, 8);
    g.fillRect(9, 20, 4, 8);
    g.generateTexture('hero', 16, 28);
    g.clear();

    // 전투용 주인공 16x28
    g.fillStyle(0x16161c, 1);
    g.fillRect(4, 0, 8, 3); // 머리카락
    g.fillStyle(0xd8c0a0, 1);
    g.fillRect(4, 3, 8, 5); // 얼굴
    g.fillStyle(0x16161c, 1);
    g.fillRect(9, 4, 2, 1); // 눈
    g.fillStyle(0x3a4054, 1);
    g.fillRect(2, 8, 12, 12); // 도포
    g.fillStyle(0x2a2e3d, 1);
    g.fillRect(2, 8, 2, 12);
    g.fillStyle(0x23262f, 1);
    g.fillRect(3, 20, 4, 8);
    g.fillRect(9, 20, 4, 8);
    g.generateTexture('hero_c', 16, 28);
    g.clear();

    // 허리띠(스타일 색으로 틴트)
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 12, 2);
    g.generateTexture('sash', 12, 2);
    g.clear();

    // 더미 20x40: 나무 기둥 + 짚 몸통
    g.fillStyle(0x5a3d26, 1);
    g.fillRect(9, 26, 3, 14); // 기둥
    g.fillStyle(0xb89a5a, 1);
    g.fillRect(4, 6, 12, 22); // 몸통
    g.fillStyle(0x9c8048, 1);
    g.fillRect(4, 12, 12, 2);
    g.fillRect(4, 20, 12, 2);
    g.fillStyle(0xc9ad6c, 1);
    g.fillRect(6, 0, 8, 7); // 머리
    g.fillStyle(0x7a2a24, 1);
    g.fillRect(8, 15, 4, 4); // 과녁
    g.fillStyle(0x5a3d26, 1);
    g.fillRect(0, 9, 20, 3); // 팔 막대
    g.generateTexture('dummy', 20, 40);
    g.clear();

    // 부적 6x10
    g.fillStyle(0xe8d48a, 1);
    g.fillRect(0, 0, 6, 10);
    g.fillStyle(0xb02a20, 1);
    g.fillRect(2, 1, 2, 7);
    g.fillRect(1, 3, 4, 1);
    g.generateTexture('talisman', 6, 10);
    g.clear();

    // 연기 입자, 불씨, 범용 픽셀
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 2, 2);
    g.generateTexture('smoke', 2, 2);
    g.clear();
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 1, 1);
    g.generateTexture('px', 1, 1);
    g.clear();
    g.fillStyle(0xff7a2a, 1);
    g.fillRect(0, 0, 1, 1);
    g.generateTexture('ember', 1, 1);
    g.destroy();

    // 주소 끝에 #hill 이 있으면 언덕 장면부터, 아니면 전투 연습장부터
    const start = window.location.hash === '#hill' ? 'Hill' : 'Combat';
    this.scene.start(start);
  }
}
