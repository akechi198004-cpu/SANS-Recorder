import { appendStep, createStepId } from "../shared/sans-factory";
import type { RecorderMode, SansAssertion, SansScript, SansStep, WaitStrategy } from "../shared/sans-types";
import { NetworkMonitor } from "./network-monitor";
import { SelectorEngine } from "./selector-engine";

type RecorderOptions = {
  getScript: () => SansScript;
  setScript: (script: SansScript) => void;
  getMode: () => RecorderMode;
  setMode: (mode: RecorderMode) => void;
  onStepRecorded: (step: SansStep, script: SansScript) => void;
};

/**
 * 录制业务层。
 *
 * 只负责把页面事件转成 SANS Step，不直接操作 Side Panel UI。
 * UI 通过消息拿到 step/state 后再渲染步骤卡片。
 */
export class SansRecorder {
  private inputDebounce = new WeakMap<Element, number>();
  private disposed = false;

  constructor(
    private readonly selectorEngine: SelectorEngine,
    private readonly networkMonitor: NetworkMonitor,
    private readonly options: RecorderOptions,
  ) {}

  install(): void {
    document.addEventListener("click", this.onClick, true);
    document.addEventListener("input", this.onInput, true);
    document.addEventListener("change", this.onChange, true);
    document.addEventListener("submit", this.onSubmit, true);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    document.removeEventListener("click", this.onClick, true);
    document.removeEventListener("input", this.onInput, true);
    document.removeEventListener("change", this.onChange, true);
    document.removeEventListener("submit", this.onSubmit, true);
  }

  private readonly onClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (isExtensionInjectedNode(target)) return;

    const mode = this.options.getMode();
    if (mode === "asserting") {
      event.preventDefault();
      event.stopPropagation();
      this.recordAssertion(target);
      return;
    }

    if (mode !== "recording") return;

    this.recordAfterNetworkObservation(() => ({
      step_id: createStepId("click"),
      action: "click",
      selectors: this.selectorEngine.createCandidates(target),
      params: {
        button: event.button === 2 ? "right" : "left",
        click_count: event.detail || 1,
      },
      options: { screenshot: false, failure_policy: "stop" },
    }));
  };

  private readonly onInput = (event: Event): void => {
    if (this.options.getMode() !== "recording") return;

    const target = event.target;
    if (!(target instanceof HTMLInputElement) && !(target instanceof HTMLTextAreaElement)) return;
    if (target instanceof HTMLInputElement && target.type === "file") return;

    const previous = this.inputDebounce.get(target);
    if (previous) window.clearTimeout(previous);

    const timer = window.setTimeout(() => {
      const value = isSensitivePasswordInput(target) ? "{{ENV_PWD}}" : target.value;

      this.recordAfterNetworkObservation(() => ({
        step_id: createStepId("input"),
        action: "input",
        selectors: this.selectorEngine.createCandidates(target),
        params: {
          value,
          clear_first: true,
        },
        options: { screenshot: false, failure_policy: "stop" },
      }));
    }, 300);

    this.inputDebounce.set(target, timer);
  };

  private readonly onChange = (event: Event): void => {
    if (this.options.getMode() !== "recording") return;

    const target = event.target;
    if (target instanceof HTMLSelectElement) {
      this.recordAfterNetworkObservation(() => ({
        step_id: createStepId("select"),
        action: "select",
        selectors: this.selectorEngine.createCandidates(target),
        params: {
          option: target.value,
          method: "value",
        },
        options: { screenshot: false, failure_policy: "stop" },
      }));
      return;
    }

    if (target instanceof HTMLInputElement && (target.type === "checkbox" || target.type === "radio")) {
      this.recordAfterNetworkObservation(() => ({
        step_id: createStepId("click"),
        action: "click",
        selectors: this.selectorEngine.createCandidates(target),
        params: {
          button: "left",
          click_count: 1,
          checked: target.checked,
        },
        options: { screenshot: false, failure_policy: "stop" },
      }));
    }
  };

  private readonly onSubmit = (event: SubmitEvent): void => {
    if (this.options.getMode() !== "recording") return;

    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;

    /*
     * SANS-JSON.md 的 Action Registry 没有 submit 动作。
     * 为严格遵守 Schema，这里把 submit 归一化为 key_press Enter，
     * 同时记录 form 选择器，表达“在该表单上下文触发表单提交”。
     */
    this.recordAfterNetworkObservation(() => ({
      step_id: createStepId("submit"),
      action: "key_press",
      selectors: this.selectorEngine.createCandidates(form),
      params: {
        key: "Enter",
        source_event: "submit",
      },
      options: { screenshot: false, failure_policy: "stop" },
    }));
  };

  private recordAssertion(target: Element): void {
    const type = window.confirm("是否生成“文本包含”断言？\n确定：文本包含\n取消：元素可见性")
      ? "text_contains"
      : "element_visible";

    const assertion: SansAssertion =
      type === "text_contains"
        ? {
            type,
            selectors: this.selectorEngine.createCandidates(target),
            expected: target.textContent?.trim().slice(0, 80) ?? "",
          }
        : {
            type,
            selectors: this.selectorEngine.createCandidates(target),
          };

    const step: SansStep = {
      step_id: createStepId("assert"),
      action: "assert",
      ...(assertion.selectors ? { selectors: assertion.selectors } : {}),
      assertion,
      wait_strategy: { mode: "none" },
      options: { screenshot: false, failure_policy: "stop" },
    };

    this.commitStep(step);
    this.options.setMode("recording");
  }

  private recordAfterNetworkObservation(factory: () => SansStep, delayMs = 80): void {
    const before = this.networkMonitor.snapshot();

    window.setTimeout(() => {
      const after = this.networkMonitor.snapshot();
      const step = factory();

      const networkChanged = after.lastActiveAt > before.lastActiveAt || after.pending > before.pending;

      if (networkChanged) {
        step.wait_strategy = createNetworkIdleWait();
      } else {
        step.wait_strategy = { mode: "none" };
      }

      this.commitStep(step);
    }, delayMs);
  }

  private commitStep(step: SansStep): void {
    const nextScript = appendStep(this.options.getScript(), step);
    this.options.setScript(nextScript);
    this.options.onStepRecorded(step, nextScript);
  }
}

function createNetworkIdleWait(): WaitStrategy {
  return {
    mode: "network_idle",
    timeout: 5_000,
  };
}

function isExtensionInjectedNode(element: Element): boolean {
  return Boolean(element.closest("[data-sans-recorder-ui='true']"));
}

function isSensitivePasswordInput(element: HTMLInputElement | HTMLTextAreaElement): boolean {
  if (!(element instanceof HTMLInputElement)) return false;

  /*
   * 一些站点为了自定义显示/隐藏密码，会临时把密码输入框做成 text。
   * 录制侧不能只依赖 type=password，否则可能把真实密码写入 JSON。
   */
  if (element.type === "password") return true;

  const hints = [
    element.autocomplete,
    element.name,
    element.id,
    element.getAttribute("aria-label"),
    element.getAttribute("placeholder"),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return /(password|passwd|passcode|pwd)/.test(hints);
}
