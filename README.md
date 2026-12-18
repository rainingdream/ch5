# ch5

업보 게임 데모. Phaser 3 + Vite.

## 실행 (Codespaces)

Codespace를 열면 `npm install`이 자동으로 돈다. 그다음 터미널에서:

```
npm run dev
```

5173 포트가 열리면 미리보기나 브라우저 탭으로 게임이 뜬다.

## 조작 (언덕 마을 데모)

- ← → 또는 A D: 이동
- 언덕 위 주황색 표시에서 E: 담배 피우기, 다시 E: 멈추기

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
