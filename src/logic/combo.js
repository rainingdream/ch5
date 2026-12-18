// 박자 연계 판정. Phaser를 전혀 모르는 순수 로직이라 엔진을 바꿔도 그대로 옮길 수 있다.
//
// skill: { comboWindow: { start, perfectStart, perfectEnd, end } }  (단위: ms, 이전 스킬 시작 기준)
// elapsed: 이전 스킬을 쓴 뒤 다음 입력까지 걸린 시간(ms)
// 반환: 'perfect' | 'good' | 'early' | 'late'

export function judgeCombo(skill, elapsed) {
  const w = skill.comboWindow;
  if (!w) return 'late';
  if (elapsed < w.start) return 'early';
  if (elapsed > w.end) return 'late';
  if (elapsed >= w.perfectStart && elapsed <= w.perfectEnd) return 'perfect';
  return 'good';
}

export function isComboSuccess(result) {
  return result === 'perfect' || result === 'good';
}
