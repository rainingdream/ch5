import Phaser from 'phaser';
import CutscenePlayer from '../systems/CutscenePlayer.js';
import smokeCutscene from '../data/cutscenes/smoke.json';

// 언덕 마을 데모(임시 그래픽).
// 좌우 이동(← → 또는 A D), 언덕 위 표시된 자리에서 E로 담배를 피우고 다시 E로 멈춘다. Tab은 전투 연습장.

const WORLD_W = 960;
const WORLD_H = 400;
const HORIZON = 300;
const SMOKE_SPOT_X = 820;

function groundY(x) {
  if (x < 520) return 372;
  if (x < 700) return Phaser.Math.Linear(372, HORIZON, (x - 520) / 180);
  return HORIZON;
}

export default class HillScene extends Phaser.Scene {
  constructor() {
    super('Hill');
  }

  create() {
    this.world = [];
    this.state = 'free'; // free | smoking | ending

    this.drawBackground();
    this.createPlayer();
    this.createSmoke();
    this.createUI();
    this.setupCameras();
    this.setupInput();

    this.cutscene = new CutscenePlayer(this, {
      hideUI: (s) => this.fadeUI(0, s.ms),
      showUI: (s) => this.fadeUI(1, s.ms),
      smoke: (s) => this.setSmoking(s.on),
      line: (s) => this.showLine(s.text, s.ms),
    });
  }

  addWorld(obj) {
    this.world.push(obj);
    return obj;
  }

  drawBackground() {
    const sky = this.addWorld(this.add.graphics());
    sky.fillGradientStyle(0x1b1530, 0x1b1530, 0xd9784a, 0xd9784a, 1);
    sky.fillRect(0, 0, WORLD_W, HORIZON);

    const sun = this.addWorld(this.add.circle(300, HORIZON - 8, 22, 0xffc27a));
    sun.setAlpha(0.9);

    const sea = this.addWorld(this.add.graphics());
    sea.fillGradientStyle(0x3a3f6b, 0x3a3f6b, 0x14182e, 0x14182e, 1);
    sea.fillRect(0, HORIZON, WORLD_W, WORLD_H - HORIZON);

    this.waves = this.addWorld(this.add.graphics());

    const land = this.addWorld(this.add.graphics());
    land.fillStyle(0x0f0d14, 1);
    const pts = [{ x: 0, y: WORLD_H }];
    for (let x = 0; x <= WORLD_W; x += 4) pts.push({ x, y: groundY(x) });
    pts.push({ x: WORLD_W, y: WORLD_H });
    land.fillPoints(pts, true);

    // 담배 피우는 자리 표시(임시)
    this.spotMark = this.addWorld(this.add.rectangle(SMOKE_SPOT_X, HORIZON - 1, 10, 2, 0xffc27a));
    this.spotMark.setAlpha(0.6);
  }

  createPlayer() {
    this.player = this.addWorld(this.add.image(120, groundY(120), 'hero').setOrigin(0.5, 1));
    this.ember = this.addWorld(this.add.image(0, 0, 'ember').setVisible(false));
  }

  createSmoke() {
    this.smoke = this.addWorld(
      this.add.particles(0, 0, 'smoke', {
        speedY: { min: -12, max: -6 },
        speedX: { min: -2, max: 5 },
        lifespan: 2600,
        alpha: { start: 0.45, end: 0 },
        scale: { start: 1, end: 3 },
        frequency: 140,
        emitting: false,
      })
    );
  }

  createUI() {
    this.ui = [];
    this.hint = this.add
      .text(240, 250, '', { fontFamily: 'monospace', fontSize: '10px', color: '#e8e0d0' })
      .setOrigin(0.5)
      .setResolution(4);
    this.lineText = this.add
      .text(240, 225, '', { fontFamily: 'monospace', fontSize: '11px', color: '#ffffff' })
      .setOrigin(0.5)
      .setResolution(4)
      .setAlpha(0);
    this.ui.push(this.hint, this.lineText);
  }

  setupCameras() {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    cam.startFollow(this.player, true, 0.08, 0.08, 0, 40);
    cam.ignore(this.ui);

    // UI는 줌 영향을 안 받도록 별도 카메라로 그린다.
    this.uiCam = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.uiCam.ignore(this.world);
  }

  setupInput() {
    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,A,D,E,TAB');
    this.input.keyboard.addCapture('TAB');
    this.keys.E.on('down', () => this.onInteract());
    this.keys.TAB.on('down', () => this.scene.start('Combat'));
  }

  onInteract() {
    if (this.state === 'free' && this.nearSpot()) {
      this.startSmoking();
    } else if (this.state === 'smoking') {
      this.stopSmoking();
    }
  }

  nearSpot() {
    return Math.abs(this.player.x - SMOKE_SPOT_X) < 16;
  }

  async startSmoking() {
    this.state = 'smoking';
    await this.cutscene.run(smokeCutscene.steps);
  }

  async stopSmoking() {
    this.state = 'ending';
    this.cutscene.cancel();
    this.tweens.killTweensOf(this.lineText);
    this.lineText.setAlpha(0);
    await this.cutscene.run(smokeCutscene.end);
    this.state = 'free';
  }

  fadeUI(alpha, ms = 0) {
    return new Promise((resolve) => {
      this.tweens.add({ targets: this.hint, alpha, duration: ms, onComplete: resolve });
    });
  }

  setSmoking(on) {
    this.ember.setVisible(on);
    if (on) this.smoke.start();
    else this.smoke.stop();
  }

  showLine(text, ms = 2000) {
    this.lineText.setText(text);
    return new Promise((resolve) => {
      this.tweens.chain({
        targets: this.lineText,
        tweens: [
          { alpha: 1, duration: 500 },
          { alpha: 1, duration: Math.max(0, ms - 1000) },
          { alpha: 0, duration: 500 },
        ],
        onComplete: resolve,
      });
    });
  }

  update(time, delta) {
    this.drawWaves(time);

    if (this.state === 'free') {
      const left = this.keys.LEFT.isDown || this.keys.A.isDown;
      const right = this.keys.RIGHT.isDown || this.keys.D.isDown;
      const speed = 60 * (delta / 1000);
      if (left) this.player.x -= speed;
      if (right) this.player.x += speed;
      if (left !== right) this.player.setFlipX(left);
      this.player.x = Phaser.Math.Clamp(this.player.x, 8, WORLD_W - 8);
      this.player.y = Math.round(groundY(this.player.x));

      this.hint.setText(this.nearSpot() ? 'E  담배' : '');
    }

    // 담뱃불과 연기 위치를 손 근처에 맞춘다
    const handX = this.player.x + (this.player.flipX ? -6 : 6);
    const handY = this.player.y - 18;
    this.ember.setPosition(handX, handY);
    this.smoke.setPosition(handX, handY - 1);
    if (this.ember.visible) this.ember.setAlpha(0.6 + 0.4 * Math.sin(time / 180));
  }

  drawWaves(time) {
    const g = this.waves;
    g.clear();
    for (let i = 0; i < 40; i++) {
      const y = HORIZON + 4 + ((i * 37) % (WORLD_H - HORIZON - 8));
      const x = ((i * 131 + time * 0.01 * (1 + (i % 3))) % (WORLD_W + 40)) - 20;
      const a = 0.15 + 0.25 * Math.abs(Math.sin(time / 900 + i));
      g.fillStyle(0xffd6a0, a);
      g.fillRect(Math.round(x), y, 6 + (i % 4) * 2, 1);
    }
  }
}
