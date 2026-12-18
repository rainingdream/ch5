import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  phaseAt, worldHitbox, overlaps, damageFor, createChain, pressAttack, swapStyle,
} from './combat.js';

const data = JSON.parse(readFileSync(new URL('../data/combat/styles.json', import.meta.url)));
const sword = data.styles.sword;
const fist = data.styles.fist;

test('공격 단계', () => {
  const a = sword.attacks[0];
  assert.equal(phaseAt(a, 0), 'startup');
  assert.equal(phaseAt(a, a.startup), 'active');
  assert.equal(phaseAt(a, a.startup + a.active), 'recovery');
  assert.equal(phaseAt(a, a.duration), 'done');
});

test('히트박스는 바라보는 방향으로 뒤집힌다', () => {
  const hb = { x: 4, y: -20, w: 10, h: 10 };
  assert.deepEqual(worldHitbox({ x: 100, y: 200 }, 1, hb), { x: 104, y: 180, w: 10, h: 10 });
  assert.deepEqual(worldHitbox({ x: 100, y: 200 }, -1, hb), { x: 86, y: 180, w: 10, h: 10 });
  assert.equal(overlaps({ x: 0, y: 0, w: 5, h: 5 }, { x: 4, y: 4, w: 5, h: 5 }), true);
  assert.equal(overlaps({ x: 0, y: 0, w: 5, h: 5 }, { x: 5, y: 0, w: 5, h: 5 }), false);
});

test('데미지 보너스', () => {
  const a = { damage: 10 };
  assert.equal(damageFor(a, null, false, data.bonus), 10);
  assert.equal(damageFor(a, 'perfect', false, data.bonus), 15);
  assert.equal(damageFor(a, 'perfect', true, data.bonus), 18);
});

test('박자 안에 누르면 다음 타로 이어진다', () => {
  let c = createChain();
  let r = pressAttack(c, 0, 'basic', sword);
  assert.equal(r.result.def.id, 'sword_1');
  c = r.chain;
  r = pressAttack(c, 250, 'basic', sword); // 퍼펙트 창
  assert.equal(r.result.judgement, 'perfect');
  assert.equal(r.result.def.id, 'sword_2');
  c = r.chain;
  r = pressAttack(c, 250 + 400, 'basic', sword); // 굿
  assert.equal(r.result.judgement, 'good');
  assert.equal(r.result.def.id, 'sword_3');
});

test('너무 빨리 누르면 체인이 끊긴다', () => {
  let { chain } = pressAttack(createChain(), 0, 'basic', sword);
  let r = pressAttack(chain, 50, 'basic', sword);
  assert.equal(r.result.judgement, 'early');
  assert.equal(r.result.action, 'reject');
  r = pressAttack(r.chain, 250, 'basic', sword); // 끊긴 뒤엔 공격 중 입력 무시
  assert.equal(r.result.action, 'reject');
  r = pressAttack(r.chain, 1000, 'basic', sword); // 끝난 뒤 새 체인
  assert.equal(r.result.def.id, 'sword_1');
  assert.equal(r.result.judgement, null);
});

test('늦으면 새 체인', () => {
  const { chain } = pressAttack(createChain(), 0, 'basic', sword);
  const r = pressAttack(chain, 2000, 'basic', sword);
  assert.equal(r.result.def.id, 'sword_1');
  assert.equal(r.result.judgement, null);
});

test('연계 창 안에서 교체하면 교체 보너스', () => {
  let { chain } = pressAttack(createChain(), 0, 'basic', sword);
  chain = swapStyle(chain, 150);
  const r = pressAttack(chain, 250, 'basic', fist);
  assert.equal(r.result.def.id, 'fist_1');
  assert.equal(r.result.swapped, true);
  assert.equal(r.result.judgement, 'perfect');
});

test('스킬로 마무리하고 나면 바로 새 체인을 시작할 수 있다', () => {
  let { chain } = pressAttack(createChain(), 0, 'basic', sword);
  let r = pressAttack(chain, 250, 'skill', sword);
  assert.equal(r.result.def.id, 'sword_skill');
  r = pressAttack(r.chain, 250 + 200, 'basic', sword); // 스킬 중
  assert.equal(r.result.action, 'reject');
  r = pressAttack(r.chain, 250 + 600, 'basic', sword); // 스킬 끝난 뒤
  assert.equal(r.result.def.id, 'sword_1');
});
