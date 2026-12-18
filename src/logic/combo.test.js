import { test } from 'node:test';
import assert from 'node:assert/strict';
import { judgeCombo, isComboSuccess } from './combo.js';

const skill = { comboWindow: { start: 300, perfectStart: 450, perfectEnd: 520, end: 650 } };

test('박자 판정', () => {
  assert.equal(judgeCombo(skill, 100), 'early');
  assert.equal(judgeCombo(skill, 350), 'good');
  assert.equal(judgeCombo(skill, 480), 'perfect');
  assert.equal(judgeCombo(skill, 600), 'good');
  assert.equal(judgeCombo(skill, 700), 'late');
});

test('연계 성공 여부', () => {
  assert.equal(isComboSuccess('perfect'), true);
  assert.equal(isComboSuccess('good'), true);
  assert.equal(isComboSuccess('early'), false);
  assert.equal(isComboSuccess('late'), false);
});
