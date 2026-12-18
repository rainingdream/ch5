# ch5 작업 규칙

업보 게임(스토리형 2D 도트 액션) 데모. Phaser 3.90 + Vite. 나중에 다른 엔진(아마 Godot)으로 옮길 예정이라 구조를 지킨다.

- 사용자와는 반말로 대화하고 이모지는 쓰지 않는다.
- 내부 해상도는 480x270, `pixelArt: true`. 좌표는 정수로 유지한다.
- `src/logic/`: Phaser를 import하지 않는 순수 함수만. 테스트는 같은 폴더에 `*.test.js`로, `npm test`로 돌린다.
- `src/data/`: 스킬 수치, 박자 판정 창, 문파 정보, 대사, 컷신 순서는 코드에 박지 말고 JSON으로 둔다.
- 컷신은 `src/data/cutscenes/*.json`의 단계 목록으로 쓰고 `src/systems/CutscenePlayer.js`가 실행한다. 새 단계 종류는 씬에서 핸들러로 넘긴다.
- `src/scenes/`: 그리기, 입력, 카메라만. 게임 규칙은 `logic/`에 둔다.
- 에셋은 `public/assets/`에 PNG 스프라이트 시트로. 원본(Aseprite 등)이 있으면 같이 보관한다.
