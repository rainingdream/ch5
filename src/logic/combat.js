// 전투 규칙. Phaser를 모르는 순수 함수만 둔다.
import { judgeCombo } from './combo.js';

// ---------- 공격 단계 ----------

// 공격 시작 후 t(ms)가 지났을 때 어느 단계인지
export function phaseAt(def, t) {
  if (t < def.startup) return 'startup';
  if (t < def.startup + def.active) return 'active';
  if (t < def.duration) return 'recovery';
  return 'done';
}

// ---------- 히트박스 ----------

// 주인공 위치(발밑 중심)와 바라보는 방향(1 또는 -1) 기준으로 월드 좌표 사각형을 만든다
export function worldHitbox(pos, facing, hb) {
  const x = facing > 0 ? pos.x + hb.x : pos.x - hb.x - hb.w;
  return { x, y: pos.y + hb.y, w: hb.w, h: hb.h };
}

export function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// ---------- 데미지 ----------

export function damageFor(def, judgement, swapped, bonus) {
  let mult = 1;
  if (judgement === 'perfect') mult *= bonus.perfect;
  else if (judgement === 'good') mult *= bonus.good;
  if (swapped) mult *= bonus.swap;
  return Math.round(def.damage * mult);
}

// ---------- 연계 체인 ----------
//
// chain: { index, lastDef, lastStart, broken, swapPending }
//   index: 지금까지 이어진 기본공격 번호(-1이면 체인 없음)
//   lastDef / lastStart: 마지막으로 시작한 공격과 그 시작 시각
//   broken: 너무 일찍 눌러서 이번 체인이 끊겼는지
//   swapPending: 연계 창 안에서 스타일을 바꿨는지(다음 공격에 교체 보너스)

export function createChain() {
  return { index: -1, lastDef: null, lastStart: 0, broken: false, swapPending: false };
}

function isAttacking(chain, now) {
  return chain.lastDef !== null && now - chain.lastStart < chain.lastDef.duration;
}

function inWindowOrAttacking(chain, now) {
  if (!chain.lastDef || !chain.lastDef.comboWindow) return false; // 스킬은 연계 창이 없다
  return now - chain.lastStart <= chain.lastDef.comboWindow.end;
}

// 공격 입력 처리. kind: 'basic' | 'skill', style: { attacks, skill }
// 반환: { chain, result }
//   result.action: 'start' | 'reject'
//   result.judgement: 'perfect' | 'good' | 'early' | null(새 체인)
//   result.def, result.swapped, result.comboStep(연계 성공 횟수에 더할 값)
export function pressAttack(chain, now, kind, style) {
  const elapsed = now - chain.lastStart;
  const attacking = isAttacking(chain, now);
  const next = { ...chain };

  // 공격 중인데 이미 끊긴 체인이면 입력 무시
  if (attacking && chain.broken) {
    return { chain: next, result: { action: 'reject', judgement: null } };
  }

  let judgement = null;
  let continuing = false;

  if (chain.lastDef && !chain.broken && inWindowOrAttacking(chain, now)) {
    judgement = judgeCombo(chain.lastDef, elapsed);
    if (judgement === 'early') {
      next.broken = true;
      return { chain: next, result: { action: 'reject', judgement: 'early' } };
    }
    continuing = judgement === 'perfect' || judgement === 'good';
  } else if (attacking) {
    // 판정 창 밖인데 아직 공격 중(끝나기 직전 등): 무시
    return { chain: next, result: { action: 'reject', judgement: null } };
  }

  let def;
  if (kind === 'skill') {
    def = style.skill;
    next.index = -1; // 스킬은 체인의 마무리
  } else {
    const idx = continuing ? (chain.index + 1) % style.attacks.length : 0;
    def = style.attacks[idx];
    next.index = idx;
  }

  const swapped = continuing && chain.swapPending;
  next.lastDef = def;
  next.lastStart = now;
  next.broken = false;
  next.swapPending = false;

  return {
    chain: next,
    result: { action: 'start', judgement: continuing ? judgement : null, def, swapped },
  };
}

// 스타일 교체. 연계 창 안에서 바꾸면 다음 공격이 교체 연계가 된다.
// 다른 스타일의 기본공격은 1타부터 이어지도록 index를 되돌린다.
export function swapStyle(chain, now) {
  const next = { ...chain };
  if (inWindowOrAttacking(chain, now) && !chain.broken) {
    next.swapPending = true;
    next.index = -1;
  }
  return next;
}
