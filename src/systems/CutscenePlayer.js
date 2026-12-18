// 컷신을 JSON 단계 목록으로 실행한다.
// 연출 순서는 데이터(src/data/cutscenes/*.json)에 두고, 여기서는 해석만 한다.
// 엔진을 옮길 때는 이 파일만 다시 만들면 컷신 데이터는 그대로 쓸 수 있다.
//
// 기본 단계: wait, zoom
// 그 외 단계(type)는 씬이 넘겨준 handlers[type](step) 이 처리한다.
// 핸들러가 Promise를 돌려주면 끝날 때까지 기다린다.

export default class CutscenePlayer {
  constructor(scene, handlers = {}) {
    this.scene = scene;
    this.handlers = handlers;
    this.runId = 0;
  }

  delay(ms) {
    return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
  }

  // 새 run()이 시작되거나 cancel()이 불리면 이전 실행은 다음 단계로 넘어가지 않는다.
  async run(steps) {
    const id = ++this.runId;
    for (const step of steps) {
      if (id !== this.runId) return;
      await this.runStep(step);
    }
  }

  cancel() {
    this.runId++;
  }

  runStep(step) {
    const cam = this.scene.cameras.main;
    switch (step.type) {
      case 'wait':
        return this.delay(step.ms ?? 0);
      case 'zoom': {
        cam.zoomTo(step.to, step.ms ?? 0, 'Sine.easeInOut', true);
        return step.wait === false ? Promise.resolve() : this.delay(step.ms ?? 0);
      }
      default: {
        const handler = this.handlers[step.type];
        if (!handler) {
          console.warn(`컷신 단계 처리기 없음: ${step.type}`);
          return Promise.resolve();
        }
        return Promise.resolve(handler(step));
      }
    }
  }
}
