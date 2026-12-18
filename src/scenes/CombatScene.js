import Phaser from 'phaser';
import combatData from '../data/combat/styles.json';
import {
  phaseAt, worldHitbox, overlaps, damageFor, createChain, pressAttack, swapStyle,
} from '../logic/combat.js';

// 전투 연습장. 더미를 세워두고 장검, 무투, 도술을 바꿔가며 때려본다.
//
// 조작
//   A D / ← →   이동
//   J 또는 Z    기본공격(3연타)
//   K 또는 X    스킬(연계 마무리)
//   1 2 3 / Q   스타일 교체
//   Tab         언덕 장면으로

const GROUND = 222;
const W = 480;
const MOVE_SPEED = 80;
const COMBO_RESET_MS = 2500;
const TEXT = { fontFamily: 'monospace', color: '#ffffff' };

export default class CombatScene extends Phaser.Scene {
  constructor() {
    super('Combat');
  }

  create() {
    this.clock = 0; // 히트스톱 동안 멈추는 전투 시계
    this.hitstopLeft = 0;
    this.chain = createChain();
    this.current = null; // 진행 중인 공격
    this.projectiles = [];
    this.comboCount = 0;
    this.lastHitAt = -99999;
    this.styleIndex = 0;

    this.px = 140; // 주인공 논리 좌표(발밑 중심)
    this.facing = 1;

    this.drawStage();
    this.createActors();
    this.createHUD();
    this.setupInput();
    this.startBgm();
    this.applyStyleVisual();
  }

  get styleKey() {
    return combatData.order[this.styleIndex];
  }

  get style() {
    return combatData.styles[this.styleKey];
  }

  // ---------------- 무대 ----------------

  drawStage() {
    const sky = this.add.graphics();
    sky.fillGradientStyle(0x0c0b16, 0x0c0b16, 0x2a2238, 0x2a2238, 1);
    sky.fillRect(0, 0, W, GROUND);

    // 달
    this.add.circle(392, 54, 14, 0xe8e2cf).setAlpha(0.85);

    // 먼 산
    const hills = this.add.graphics();
    hills.fillStyle(0x1a1626, 1);
    const pts = [{ x: 0, y: GROUND }];
    for (let x = 0; x <= W; x += 8) {
      pts.push({ x, y: GROUND - 40 - Math.round(18 * Math.sin(x / 70) + 10 * Math.sin(x / 23)) });
    }
    pts.push({ x: W, y: GROUND });
    hills.fillPoints(pts, true);

    // 담장
    const wall = this.add.graphics();
    wall.fillStyle(0x221c26, 1);
    wall.fillRect(0, GROUND - 26, W, 26);
    wall.fillStyle(0x2e2632, 1);
    wall.fillRect(0, GROUND - 30, W, 4);
    for (let x = 0; x < W; x += 24) wall.fillRect(x, GROUND - 26, 2, 26);

    // 등불
    for (const lx of [60, 420]) {
      const glow = this.add.circle(lx, GROUND - 44, 18, 0xffa040).setAlpha(0.12);
      this.tweens.add({ targets: glow, alpha: 0.2, duration: 900 + lx, yoyo: true, repeat: -1 });
      this.add.rectangle(lx, GROUND - 44, 6, 8, 0xffb060);
      this.add.rectangle(lx, GROUND - 30, 2, 20, 0x3a2a20);
    }

    // 바닥
    const ground = this.add.graphics();
    ground.fillStyle(0x2c2420, 1);
    ground.fillRect(0, GROUND, W, 270 - GROUND);
    ground.fillStyle(0x3a302a, 1);
    ground.fillRect(0, GROUND, W, 2);
    ground.fillStyle(0x251e1b, 1);
    for (let x = 6; x < W; x += 37) ground.fillRect(x, GROUND + 8 + (x % 3) * 6, 10, 1);
  }

  createActors() {
    this.dummyX = 300;
    this.dummy = this.add.image(this.dummyX, GROUND, 'dummy').setOrigin(0.5, 1);
    this.dummyShadow = this.add.ellipse(this.dummyX, GROUND + 1, 22, 4, 0x000000, 0.4);
    this.dummy.setDepth(2);

    this.playerShadow = this.add.ellipse(this.px, GROUND + 1, 16, 4, 0x000000, 0.4);
    this.player = this.add.image(this.px, GROUND, 'hero_c').setOrigin(0.5, 1).setDepth(3);
    this.sash = this.add.image(this.px, GROUND - 14, 'sash').setDepth(4);

  }

  // ---------------- HUD ----------------

  createHUD() {
    this.styleBoxes = combatData.order.map((key, i) => {
      const s = combatData.styles[key];
      const x = 14 + i * 50;
      const box = this.add.rectangle(x, 12, 46, 16, 0x000000, 0.5).setOrigin(0, 0).setStrokeStyle(1, 0x555555);
      const label = this.add
        .text(x + 23, 20, `${i + 1} ${s.name}`, { ...TEXT, fontSize: '10px' })
        .setOrigin(0.5)
        .setResolution(4);
      return { box, label, color: Phaser.Display.Color.HexStringToColor(s.color).color };
    });

    this.comboText = this.add
      .text(466, 14, '', { ...TEXT, fontSize: '16px', fontStyle: 'bold' })
      .setOrigin(1, 0)
      .setResolution(4);
    this.comboSub = this.add
      .text(466, 33, '', { ...TEXT, fontSize: '10px', color: '#bbbbbb' })
      .setOrigin(1, 0)
      .setResolution(4);

    this.attackName = this.add
      .text(240, 245, '', { ...TEXT, fontSize: '10px', color: '#dddddd' })
      .setOrigin(0.5)
      .setResolution(4);

    this.rhythm = this.add.graphics().setDepth(10);

    this.add
      .text(240, 262, 'A D 이동   J 공격   K 스킬   1 2 3 / Q 교체   Tab 언덕', {
        ...TEXT,
        fontSize: '10px',
        color: '#8a8494',
      })
      .setOrigin(0.5)
      .setResolution(4);
  }

  refreshStyleHUD() {
    this.styleBoxes.forEach((b, i) => {
      const on = i === this.styleIndex;
      b.box.setStrokeStyle(1, on ? b.color : 0x444444);
      b.box.setFillStyle(on ? b.color : 0x000000, on ? 0.25 : 0.5);
      b.label.setColor(on ? '#ffffff' : '#777777');
    });
  }

  // ---------------- 입력 ----------------

  setupInput() {
    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,A,D,J,Z,K,X,ONE,TWO,THREE,Q,TAB');
    this.input.keyboard.addCapture('TAB');
    const on = (k, fn) => this.keys[k].on('down', fn);
    on('J', () => this.onAttack('basic'));
    on('Z', () => this.onAttack('basic'));
    on('K', () => this.onAttack('skill'));
    on('X', () => this.onAttack('skill'));
    on('ONE', () => this.changeStyle(0));
    on('TWO', () => this.changeStyle(1));
    on('THREE', () => this.changeStyle(2));
    on('Q', () => this.changeStyle((this.styleIndex + 1) % combatData.order.length));
    on('TAB', () => {
      this.sound.stopAll();
      this.scene.start('Hill');
    });
  }

  changeStyle(i) {
    if (i === this.styleIndex) return;
    this.styleIndex = i;
    this.chain = swapStyle(this.chain, this.clock);
    this.applyStyleVisual();
    this.sfx('swap', 0.6);
    if (this.chain.swapPending) this.popText('SWAP', '#9fe0ff', -40);
  }

  applyStyleVisual() {
    this.sash.setTint(Phaser.Display.Color.HexStringToColor(this.style.color).color);
    this.refreshStyleHUD();
  }

  onAttack(kind) {
    const { chain, result } = pressAttack(this.chain, this.clock, kind, this.style);
    this.chain = chain;

    if (result.action === 'reject') {
      if (result.judgement === 'early') {
        this.popText('EARLY', '#888888', -40);
        this.sfx('early', 0.5);
      }
      return;
    }

    this.current = {
      def: result.def,
      start: this.clock,
      hit: false,
      spawned: false,
      judgement: result.judgement,
      swapped: result.swapped,
      color: Phaser.Display.Color.HexStringToColor(this.style.color).color,
    };

    if (result.judgement === 'perfect') {
      this.popText('PERFECT', '#ffd45a', -40);
      this.sfx('perfect', 0.35);
    } else if (result.judgement === 'good') {
      this.popText('GOOD', '#ffffff', -40);
    }
    if (result.swapped) this.popText('교체 연계', '#9fe0ff', -52);

    this.attackName.setText(result.def.name);
    this.sfx(result.def.sfx, 0.7);
  }

  // ---------------- 갱신 ----------------

  update(_time, delta) {
    if (this.hitstopLeft > 0) {
      this.hitstopLeft -= delta;
      this.drawRhythm();
      return;
    }
    this.clock += delta;

    this.updateMovement(delta);
    this.updateAttack(delta);
    this.updateProjectiles(delta);
    this.updateCombo();
    this.syncVisuals();
    this.drawRhythm();
  }

  updateMovement(delta) {
    if (this.current) return;
    const left = this.keys.LEFT.isDown || this.keys.A.isDown;
    const right = this.keys.RIGHT.isDown || this.keys.D.isDown;
    if (left === right) return;
    this.facing = left ? -1 : 1;
    this.px += this.facing * MOVE_SPEED * (delta / 1000);
    this.px = Phaser.Math.Clamp(this.px, 16, W - 16);
  }

  updateAttack(delta) {
    const a = this.current;
    if (!a) return;
    const t = this.clock - a.start;
    const phase = phaseAt(a.def, t);

    if (phase === 'done') {
      this.current = null;
      this.attackName.setText('');
      return;
    }

    // 돌진 이동
    if (a.def.dash && phase === 'active') {
      this.px += this.facing * a.def.dash * (delta / a.def.active);
      this.px = Phaser.Math.Clamp(this.px, 16, W - 16);
    }

    // 이펙트는 활성 시작 순간 한 번
    if (!a.fxDone && t >= a.def.startup) {
      a.fxDone = true;
      this.playFx(a);
    }

    // 투사체
    if (a.def.projectile && !a.spawned && t >= a.def.startup) {
      a.spawned = true;
      this.spawnProjectile(a);
    }

    // 근접 판정
    if (!a.def.projectile && phase === 'active' && !a.hit) {
      const hb = worldHitbox({ x: this.px, y: GROUND }, this.facing, a.def.hitbox);
      if (overlaps(hb, this.dummyRect())) {
        a.hit = true;
        this.onHit(a, this.px);
      }
    }
  }

  dummyRect() {
    return { x: this.dummyX - 8, y: GROUND - 40, w: 16, h: 40 };
  }

  spawnProjectile(a) {
    const p = a.def.projectile;
    const x = this.px + this.facing * 10;
    const y = GROUND - 22;
    const img = this.add.image(x, y, 'talisman').setDepth(6);
    this.projectiles.push({ img, x, y, startX: x, dir: this.facing, def: a.def, attack: a, p });
  }

  updateProjectiles(delta) {
    this.projectiles = this.projectiles.filter((pr) => {
      pr.x += pr.dir * pr.p.speed * (delta / 1000);
      pr.img.setPosition(Math.round(pr.x), pr.y + Math.round(Math.sin(this.clock / 40) * 1));
      pr.img.setAngle(Math.sin(this.clock / 60) * 12);
      const rect = { x: pr.x - pr.p.w / 2, y: pr.y - pr.p.h / 2, w: pr.p.w, h: pr.p.h };
      if (overlaps(rect, this.dummyRect())) {
        this.onHit(pr.attack, pr.x - pr.dir * 20);
        pr.img.destroy();
        return false;
      }
      if (Math.abs(pr.x - pr.startX) > pr.p.range || pr.x < -10 || pr.x > W + 10) {
        pr.img.destroy();
        return false;
      }
      return true;
    });
  }

  onHit(a, fromX) {
    const def = a.def;
    const dmg = damageFor(def, a.judgement, a.swapped, combatData.bonus);
    const perfect = a.judgement === 'perfect';

    this.comboCount += 1;
    this.lastHitAt = this.clock;

    this.hitstopLeft = def.hitstop * (perfect ? 1.3 : 1);
    if (def.shake) this.cameras.main.shake(140 + def.hitstop, def.shake);
    this.sfx(def.hitSfx, 0.8);

    // 더미 반응: 맞은 방향으로 기울었다가 흔들리며 돌아온다
    const dir = this.dummyX >= fromX ? 1 : -1;
    const tilt = Math.min(6 + def.knockback * 1.2, 40) * dir;
    this.tweens.killTweensOf(this.dummy);
    this.dummy.setAngle(tilt);
    this.tweens.add({ targets: this.dummy, angle: 0, duration: 500 + def.knockback * 12, ease: 'Elastic.easeOut' });
    this.dummy.setTintFill(0xffffff);
    this.time.delayedCall(Math.max(50, def.hitstop), () => this.dummy.clearTint());

    // 타격 불꽃
    const hx = this.dummyX - dir * 6;
    const hy = GROUND - 20 + Phaser.Math.Between(-6, 6);
    this.sparks(hx, hy, a.color, perfect ? 12 : 7, dir);

    // 데미지 숫자
    const color = perfect ? '#ffd45a' : a.swapped ? '#9fe0ff' : '#ffffff';
    const num = this.add
      .text(this.dummyX + Phaser.Math.Between(-8, 8), GROUND - 46, `${dmg}`, {
        ...TEXT,
        fontSize: perfect ? '14px' : '11px',
        fontStyle: 'bold',
        color,
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setResolution(4)
      .setDepth(20);
    this.tweens.add({
      targets: num,
      y: num.y - 22,
      alpha: { from: 1, to: 0 },
      duration: 700,
      ease: 'Cubic.easeOut',
      onComplete: () => num.destroy(),
    });

    this.comboText.setText(`${this.comboCount} HIT`);
    this.comboSub.setText(`${def.name}  ${dmg}`);
    this.comboText.setScale(1.3);
    this.tweens.add({ targets: this.comboText, scale: 1, duration: 120 });
  }

  updateCombo() {
    if (this.comboCount > 0 && this.clock - this.lastHitAt > COMBO_RESET_MS) {
      this.comboCount = 0;
      this.tweens.add({ targets: [this.comboText, this.comboSub], alpha: 0, duration: 300, onComplete: () => {
        this.comboText.setText('').setAlpha(1);
        this.comboSub.setText('').setAlpha(1);
      } });
    }
  }

  syncVisuals() {
    // 공격 단계에 따라 몸을 살짝 당겼다 내민다
    let lean = 0;
    if (this.current) {
      const ph = phaseAt(this.current.def, this.clock - this.current.start);
      lean = ph === 'startup' ? -1 : ph === 'active' ? 2 : 0;
    }
    const x = Math.round(this.px + lean * this.facing);
    this.player.setPosition(x, GROUND).setFlipX(this.facing < 0);
    this.sash.setPosition(x, GROUND - 13);
    this.playerShadow.setPosition(x, GROUND + 1);
  }

  // ---------------- 박자 표시 ----------------
  // 공격 중일 때 아래에 막대를 그려 다음 입력 타이밍을 보여준다(스타포스 느낌)

  drawRhythm() {
    const g = this.rhythm;
    g.clear();
    const a = this.current;
    if (!a || !a.def.comboWindow) return;
    const w = a.def.comboWindow;
    const total = w.end;
    const bx = 160;
    const by = 232;
    const bw = 160;
    const scale = bw / total;
    const t = Math.min(this.clock - a.start, total);

    g.fillStyle(0x000000, 0.6);
    g.fillRect(bx - 1, by - 1, bw + 2, 6);
    g.fillStyle(0x3a3a46, 1);
    g.fillRect(bx, by, bw, 4);
    g.fillStyle(0x8a8aa0, 1);
    g.fillRect(bx + Math.round(w.start * scale), by, Math.round((w.end - w.start) * scale), 4);
    g.fillStyle(0xffd45a, 1);
    g.fillRect(bx + Math.round(w.perfectStart * scale), by, Math.max(2, Math.round((w.perfectEnd - w.perfectStart) * scale)), 4);
    if (this.chain.broken) {
      g.fillStyle(0x000000, 0.5);
      g.fillRect(bx, by, bw, 4);
    }
    g.fillStyle(0xffffff, 1);
    g.fillRect(bx + Math.round(t * scale) - 1, by - 2, 2, 8);
  }

  // ---------------- 이펙트 ----------------

  playFx(a) {
    const f = this.facing;
    const x = this.px;
    const y = GROUND - 16;
    const c = a.color;

    const g = this.add.graphics().setDepth(5);
    const fade = (dur = 160) =>
      this.tweens.add({ targets: g, alpha: 0, duration: dur, onComplete: () => g.destroy() });

    switch (a.def.fx) {
      case 'slash':
      case 'slash_up':
      case 'slash_down': {
        const range = { slash: [-60, 50], slash_up: [50, -70], slash_down: [-80, 60] }[a.def.fx];
        g.lineStyle(3, 0xffffff, 0.9);
        this.arc(g, x + f * 6, y - 4, 22, range[0], range[1], f);
        g.lineStyle(1, c, 1);
        this.arc(g, x + f * 6, y - 4, 25, range[0], range[1], f);
        fade(180);
        break;
      }
      case 'dash_slash': {
        g.fillStyle(0xffffff, 0.9);
        g.fillRect(Math.min(x, x + f * 70), y - 3, 70, 2);
        g.fillStyle(c, 0.8);
        g.fillRect(Math.min(x, x + f * 70), y - 1, 70, 1);
        for (let i = 1; i <= 3; i++) {
          const ghost = this.add.image(x - f * i * 6, GROUND, 'hero_c').setOrigin(0.5, 1).setFlipX(f < 0)
            .setTintFill(c).setAlpha(0.35 / i).setDepth(2);
          this.tweens.add({ targets: ghost, alpha: 0, duration: 250, onComplete: () => ghost.destroy() });
        }
        fade(260);
        break;
      }
      case 'punch':
      case 'punch_up': {
        const px = x + f * 16;
        const py = a.def.fx === 'punch_up' ? y - 10 : y - 6;
        g.fillStyle(0xffffff, 1);
        g.fillCircle(px, py, 3);
        g.lineStyle(1, c, 1);
        g.strokeCircle(px, py, 6);
        fade(110);
        break;
      }
      case 'shockwave': {
        const ring = this.add.circle(x + f * 18, y - 6, 4).setStrokeStyle(2, c).setDepth(5);
        this.tweens.add({ targets: ring, radius: 30, alpha: 0, duration: 320, onComplete: () => ring.destroy() });
        g.fillStyle(0xffffff, 1);
        g.fillCircle(x + f * 18, y - 6, 5);
        fade(140);
        break;
      }
      case 'wave':
      case 'burst': {
        const big = a.def.fx === 'burst';
        const wave = this.add.ellipse(x + f * 12, y - 4, 8, big ? 26 : 16, c, 0.5).setDepth(5);
        this.tweens.add({
          targets: wave,
          x: x + f * (big ? 40 : 50),
          scaleX: big ? 6 : 4,
          alpha: 0,
          duration: 260,
          onComplete: () => wave.destroy(),
        });
        g.destroy();
        break;
      }
      case 'talisman': {
        g.lineStyle(1, c, 1);
        g.strokeCircle(x + f * 10, y - 6, 7);
        fade(200);
        break;
      }
      default:
        g.destroy();
    }
  }

  arc(g, cx, cy, r, fromDeg, toDeg, facing) {
    const steps = 10;
    g.beginPath();
    for (let i = 0; i <= steps; i++) {
      const d = Phaser.Math.DegToRad(fromDeg + (toDeg - fromDeg) * (i / steps));
      const px = cx + Math.cos(d) * r * facing;
      const py = cy + Math.sin(d) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.strokePath();
  }

  sparks(x, y, color, count, dir) {
    for (let i = 0; i < count; i++) {
      const p = this.add.image(x, y, 'px').setTint(i % 2 ? color : 0xffffff).setDepth(7);
      const ang = Phaser.Math.FloatBetween(-1.1, 1.1) + (dir > 0 ? Math.PI : 0);
      const dist = Phaser.Math.Between(6, 18);
      this.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        alpha: 0,
        duration: Phaser.Math.Between(160, 300),
        onComplete: () => p.destroy(),
      });
    }
  }

  popText(str, color, dy) {
    const tx = this.add
      .text(this.px, GROUND + dy, str, {
        ...TEXT,
        fontSize: '9px',
        fontStyle: 'bold',
        color,
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setResolution(4)
      .setDepth(20);
    this.tweens.add({
      targets: tx,
      y: tx.y - 10,
      alpha: { from: 1, to: 0 },
      duration: 600,
      onComplete: () => tx.destroy(),
    });
  }

  // ---------------- 소리 ----------------

  sfx(key, volume = 1) {
    if (key && this.cache.audio.exists(key)) this.sound.play(key, { volume });
  }

  startBgm() {
    const play = () => {
      if (!this.sound.get('bgm_training')?.isPlaying) {
        this.sound.play('bgm_training', { loop: true, volume: 0.35 });
      }
    };
    if (this.sound.locked) this.sound.once(Phaser.Sound.Events.UNLOCKED, play);
    else play();
  }
}
