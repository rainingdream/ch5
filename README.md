# ch5

업보 게임 데모. Phaser 3 + Vite.

## 실행 (Codespaces)

Codespace를 열면 `npm install`이 자동으로 돈다. 그다음 터미널에서:

```
npm run dev
```

5173 포트가 열리면 미리보기나 브라우저 탭으로 게임이 뜬다.

처음엔 전투 연습장이 뜨고, Tab으로 언덕 장면과 오간다. 주소 끝에 `#hill`을 붙이면 언덕부터 시작한다.

## 조작 (전투 연습장)

- A D 또는 ← →: 이동
- J 또는 Z: 기본공격 (스타일마다 3연타)
- K 또는 X: 스킬 (연계 마무리)
- 1 2 3 또는 Q: 장검 / 무투 / 도술 교체

공격 중에 아래 박자 막대가 뜬다. 회색 구간에 다음 입력을 넣으면 연계(GOOD), 노란 구간이면 PERFECT로 데미지 1.5배. 회색 구간보다 일찍 누르면 EARLY로 체인이 끊긴다. 연계 구간 안에서 스타일을 바꾸고 이어서 치면 교체 연계로 데미지 1.2배가 더 붙는다. 수치와 판정 구간은 전부 `src/data/combat/styles.json`에 있다.

## 조작 (언덕 마을 데모)

- ← → 또는 A D: 이동
- 언덕 위 주황색 표시에서 E: 담배 피우기, 다시 E: 멈추기

## 소리

`public/assets/audio/`의 효과음과 브금은 `python3 tools/gen_audio.py`로 합성한 임시 소리다. 진짜 소리가 생기면 같은 이름으로 덮어쓰면 된다.

## 명령어

- `npm run dev` 개발 서버
- `npm run build` 배포용 빌드 (`dist/`)
- `npm test` 순수 로직 테스트

## 폴더 구조

```
src/
  main.js              게임 설정 (내부 해상도 480x270, pixelArt)
  scenes/              Phaser 씬. 화면에 그리고 입력 받는 코드만
  systems/             컷신 실행기 같은 공용 시스템
  logic/               Phaser를 모르는 순수 게임 규칙 (박자 연계 판정 등)
  data/                문파, 스킬, 컷신 같은 데이터 (JSON)
public/assets/         도트 PNG, 사운드
```

나중에 다른 엔진으로 옮길 때 `data/`와 `logic/`은 그대로 가져가고, `scenes/`와 `systems/`만 다시 만들면 되도록 나눠뒀다.
