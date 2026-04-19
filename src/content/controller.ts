import { createEmptySansScript, replaceSteps } from "../shared/sans-factory";
import { validateSansScript } from "../shared/sans-schema";
import type { RuntimeResponse, SansRuntimeMessage, SidePanelCommand } from "../shared/messages";
import { toErrorMessage } from "../shared/messages";
import type { RecorderMode, RecorderState, SansScript, SansStep } from "../shared/sans-types";
import { DebugOverlay } from "./debug-overlay";
import { NetworkMonitor } from "./network-monitor";
import { PlaybackEngine, type PlaybackProgress } from "./playback-engine";
import { SansRecorder } from "./recorder";
import { SelectorEngine } from "./selector-engine";

/**
 * Content Script 应用控制器。
 *
 * 分层职责：
 * - 数据状态：保存当前标签页的 SansScript 和回放状态。
 * - 业务协调：启动/停止录制、断言模式、回放、导入、清空。
 * - 消息边界：所有跨层通信都转成 shared/messages.ts 定义的协议。
 */
export class ContentController {
  private mode: RecorderMode = "idle";
  private script: SansScript = createEmptySansScript({
    baseUrl: window.location.origin,
    viewport: { width: window.innerWidth, height: window.innerHeight },
  });
  private playback: RecorderState["playback"] = { status: "idle" };

  private readonly selectorEngine = new SelectorEngine();
  private readonly networkMonitor = new NetworkMonitor();
  private readonly debugOverlay = new DebugOverlay();
  private readonly playbackEngine = new PlaybackEngine(
    this.selectorEngine,
    this.networkMonitor,
    this.debugOverlay,
    (progress) => this.handlePlaybackProgress(progress),
  );
  private readonly recorder = new SansRecorder(this.selectorEngine, this.networkMonitor, {
    getScript: () => this.script,
    setScript: (script) => {
      this.script = script;
    },
    getMode: () => this.mode,
    setMode: (mode) => this.setMode(mode),
    onStepRecorded: (step) => this.broadcastStep(step),
  });

  install(): void {
    this.networkMonitor.install();
    this.debugOverlay.install();
    this.recorder.install();

    chrome.runtime.onMessage.addListener((message: SansRuntimeMessage, _sender, sendResponse) => {
      if (!isSidePanelCommand(message)) {
        return false;
      }

      this.handleCommand(message)
        .then((data) => sendResponse({ ok: true, data } satisfies RuntimeResponse))
        .catch((error) => sendResponse({ ok: false, error: toErrorMessage(error) } satisfies RuntimeResponse));

      return true;
    });

    this.broadcastState();
  }

  private async handleCommand(command: SidePanelCommand): Promise<unknown> {
    switch (command.type) {
      case "SANS_GET_STATE":
        return this.state();

      case "SANS_SET_MODE":
        this.setMode(command.mode);
        this.broadcastState();
        return this.state();

      case "SANS_CLEAR":
        this.script = createEmptySansScript({
          baseUrl: window.location.origin,
          viewport: { width: window.innerWidth, height: window.innerHeight },
        });
        this.playback = { status: "idle" };
        this.setMode("idle");
        this.broadcastState();
        return this.state();

      case "SANS_IMPORT":
        this.script = validateSansScript(command.script);
        this.playback = { status: "idle" };
        this.broadcastState();
        return this.state();

      case "SANS_MARK_SCREENSHOT":
        this.script = replaceSteps(
          this.script,
          this.script.steps.map((step) =>
            step.step_id === command.stepId
              ? {
                  ...step,
                  options: {
                    ...step.options,
                    screenshot: command.screenshot,
                  },
                }
              : step,
          ),
        );
        this.broadcastState();
        return this.state();

      case "SANS_SET_STEP_WAIT":
        this.script = replaceSteps(
          this.script,
          this.script.steps.map((step) => {
            if (step.step_id !== command.stepId) return step;

            if (command.waitMs === null) {
              const { wait_strategy: _removed, ...rest } = step;
              return rest;
            }

            if (command.waitMs <= 0) {
              return {
                ...step,
                wait_strategy: { mode: "none" },
              };
            }

            return {
              ...step,
              wait_strategy: {
                mode: "timeout",
                timeout: command.waitMs,
              },
            };
          }),
        );
        this.broadcastState();
        return this.state();

      case "SANS_PLAYBACK": {
        const script = command.script ? validateSansScript(command.script) : this.script;
        this.script = script;
        this.setMode("idle");
        await this.playbackEngine.run(script, command.env ?? {});
        return this.state();
      }

      default:
        throw new Error(`未知命令：${(command as SidePanelCommand).type}`);
    }
  }

  private setMode(mode: RecorderMode): void {
    this.mode = mode;
    this.debugOverlay.setAssertCursor(mode === "asserting");
  }

  private handlePlaybackProgress(progress: PlaybackProgress): void {
    if (progress.status === "started") {
      this.playback = { status: "running" };
    } else if (progress.status === "step:start") {
      this.playback = { status: "running", currentStepId: progress.step.step_id };
    } else if (progress.status === "step:error") {
      this.playback = {
        status: "failed",
        currentStepId: progress.step.step_id,
        error: progress.error,
      };
    } else if (progress.status === "finished") {
      this.playback = { status: "passed" };
    }

    const message: SansRuntimeMessage = {
      type: "SANS_PLAYBACK_PROGRESS",
      status: progress.status,
      state: this.state(),
      ...("step" in progress ? { stepId: progress.step.step_id } : {}),
      ...("index" in progress ? { index: progress.index } : {}),
      ...("total" in progress ? { total: progress.total } : {}),
      ...("error" in progress ? { error: progress.error } : {}),
    };

    chrome.runtime.sendMessage(message).catch(() => undefined);
  }

  private broadcastStep(step: SansStep): void {
    const message: SansRuntimeMessage = {
      type: "SANS_STEP_RECORDED",
      step,
      state: this.state(),
    };
    chrome.runtime.sendMessage(message).catch(() => undefined);
  }

  private broadcastState(): void {
    const message: SansRuntimeMessage = {
      type: "SANS_STATE",
      state: this.state(),
    };
    chrome.runtime.sendMessage(message).catch(() => undefined);
  }

  private state(): RecorderState {
    return {
      mode: this.mode,
      script: this.script,
      playback: this.playback,
    };
  }
}

function isSidePanelCommand(message: SansRuntimeMessage): message is SidePanelCommand {
  return (
    message.type === "SANS_GET_STATE" ||
    message.type === "SANS_SET_MODE" ||
    message.type === "SANS_CLEAR" ||
    message.type === "SANS_PLAYBACK" ||
    message.type === "SANS_IMPORT" ||
    message.type === "SANS_MARK_SCREENSHOT" ||
    message.type === "SANS_SET_STEP_WAIT"
  );
}
