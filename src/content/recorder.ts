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
  private hoverDebounce = new WeakMap<Element, number>();
  private lastHoverRecordedAt = new WeakMap<Element, number>();
  private pendingFlushTasks = new Map<number, () => void>();
  private disposed = false;

  constructor(
    private readonly selectorEngine: SelectorEngine,
    private readonly networkMonitor: NetworkMonitor,
    private readonly options: RecorderOptions,
  ) {}

  install(): void {
    document.addEventListener("click", this.onClick, true);
    document.addEventListener("pointerover", this.onPointerOver, true);
    document.addEventListener("mouseover", this.onMouseOver, true);
    document.addEventListener("input", this.onInput, true);
    document.addEventListener("change", this.onChange, true);
    document.addEventListener("submit", this.onSubmit, true);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    document.removeEventListener("click", this.onClick, true);
    document.removeEventListener("pointerover", this.onPointerOver, true);
    document.removeEventListener("mouseover", this.onMouseOver, true);
    document.removeEventListener("input", this.onInput, true);
    document.removeEventListener("change", this.onChange, true);
    document.removeEventListener("submit", this.onSubmit, true);
  }

  private flushPendingTasks(): void {
    const entries = Array.from(this.pendingFlushTasks.entries());
    this.pendingFlushTasks.clear();
    for (const [timerId, task] of entries) {
      window.clearTimeout(timerId);
      task();
    }
  }

  private readonly onClick = (event: MouseEvent): void => {
    this.flushPendingTasks();
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (isExtensionInjectedNode(target)) return;
    const clickTarget = normalizeClickTarget(target);

    const mode = this.options.getMode();
    if (mode === "asserting") {
      event.preventDefault();
      event.stopPropagation();
      this.recordAssertion(target);
      return;
    }

    if (mode !== "recording") return;

    const waitStrategy = createPopupOpenWaitStrategy(clickTarget);

    this.recordAfterNetworkObservation(() => ({
      step_id: createStepId("click"),
      action: "click",
      selectors: this.selectorEngine.createCandidates(clickTarget),
      params: {
        button: event.button === 2 ? "right" : "left",
        click_count: event.detail || 1,
        ...createClickTargetHints(clickTarget),
      },
      ...(waitStrategy ? { wait_strategy: waitStrategy } : {}),
      options: { screenshot: false, failure_policy: "stop" },
    }));
  };

  private readonly onPointerOver = (event: PointerEvent): void => {
    this.recordHoverIntent(event, "pointerover");
  };

  private readonly onMouseOver = (event: MouseEvent): void => {
    this.recordHoverIntent(event, "mouseover");
  };

  private recordHoverIntent(event: MouseEvent, sourceEvent: "pointerover" | "mouseover"): void {
    if (this.options.getMode() !== "recording") return;

    const target = event.target;
    if (!(target instanceof Element)) return;
    if (isExtensionInjectedNode(target)) return;

    const hoverTarget = normalizeClickTarget(target);
    if (!isPopupTrigger(hoverTarget)) return;

    const relatedTarget = event.relatedTarget;
    if (relatedTarget instanceof Node && hoverTarget.contains(relatedTarget)) return;

    const lastRecordedAt = this.lastHoverRecordedAt.get(hoverTarget) ?? 0;
    if (Date.now() - lastRecordedAt < 1_500) return;

    const existingTimer = this.hoverDebounce.get(hoverTarget);
    if (existingTimer) {
      window.clearTimeout(existingTimer);
      this.pendingFlushTasks.delete(existingTimer);
    }

    const task = () => {
      if (!isPopupOpenForTrigger(hoverTarget)) return;

      const waitStrategy = createPopupOpenWaitStrategy(hoverTarget, { allowExpanded: true });
      this.lastHoverRecordedAt.set(hoverTarget, Date.now());

      this.recordAfterNetworkObservation(
        () => ({
          step_id: createStepId("hover"),
          action: "hover",
          selectors: this.selectorEngine.createCandidates(hoverTarget),
          params: {
            source_event: sourceEvent,
            ...createClickTargetHints(hoverTarget),
          },
          ...(waitStrategy ? { wait_strategy: waitStrategy } : {}),
          options: { screenshot: false, failure_policy: "stop" },
        }),
        0,
      );
    };

    const timer = window.setTimeout(() => {
      this.pendingFlushTasks.delete(timer);
      task();
    }, 250);

    this.pendingFlushTasks.set(timer, task);
    this.hoverDebounce.set(hoverTarget, timer);
  }

  private readonly onInput = (event: Event): void => {
    if (this.options.getMode() !== "recording") return;

    const target = event.target;
    if (!(target instanceof HTMLInputElement) && !(target instanceof HTMLTextAreaElement)) return;
    if (target instanceof HTMLInputElement && target.type === "file") return;

    const previous = this.inputDebounce.get(target);
    if (previous) {
      window.clearTimeout(previous);
      this.pendingFlushTasks.delete(previous);
    }

    const task = () => {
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
    };

    const timer = window.setTimeout(() => {
      this.pendingFlushTasks.delete(timer);
      task();
    }, 300);

    this.pendingFlushTasks.set(timer, task);
    this.inputDebounce.set(target, timer);
  };

  private readonly onChange = (event: Event): void => {
    if (this.options.getMode() !== "recording") return;

    const target = event.target;

    if (target instanceof HTMLInputElement && target.type === "file") {
      this.recordAfterNetworkObservation(() => ({
        step_id: createStepId("upload"),
        action: "upload",
        selectors: this.selectorEngine.createCandidates(target),
        params: {
          files: Array.from(target.files ?? []).map((f) => f.name),
        },
        options: { screenshot: false, failure_policy: "stop" },
      }));
      return;
    }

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
  };

  private readonly onSubmit = (event: SubmitEvent): void => {
    this.flushPendingTasks();
    if (this.options.getMode() !== "recording") return;

    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;

    let targetElement: Element = form;
    if (document.activeElement && form.contains(document.activeElement)) {
      targetElement = document.activeElement;
    }

    /*
     * SANS-JSON.md 的 Action Registry 没有 submit 动作。
     * 为严格遵守 Schema，这里把 submit 归一化为 key_press Enter，
     * 同时记录 form 选择器，表达“在该表单上下文触发表单提交”。
     */
    this.recordAfterNetworkObservation(() => ({
      step_id: createStepId("submit"),
      action: "key_press",
      selectors: this.selectorEngine.createCandidates(targetElement),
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

      if (networkChanged && (!step.wait_strategy || step.wait_strategy.mode === "none")) {
        step.wait_strategy = createNetworkIdleWait();
      } else if (!step.wait_strategy) {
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

const CLICK_TARGET_SELECTOR = [
  "button",
  "[role='button']",
  "[role='menuitem']",
  "[role='option']",
  "[role='tab']",
  "[aria-haspopup]",
  "a[href]",
  "input",
  "select",
  "textarea",
  "summary",
  "[onclick]",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

function normalizeClickTarget(element: Element): Element {
  return element.closest(CLICK_TARGET_SELECTOR) ?? element;
}

function createClickTargetHints(element: Element): Record<string, string> {
  const hints: Record<string, string> = {};
  const ariaLabel = normalizedAttribute(element, "aria-label");
  const role = normalizedAttribute(element, "role");
  const text = normalizeText(element.textContent);

  if (ariaLabel) hints.aria_label = ariaLabel;
  if (role) hints.role = role;
  if (text && text.length <= 80) hints.text = text;

  return hints;
}

function isPopupTrigger(element: Element): boolean {
  const hasPopup = element.getAttribute("aria-haspopup");
  return Boolean(hasPopup && hasPopup !== "false");
}

function isPopupOpenForTrigger(element: Element): boolean {
  if (element.getAttribute("aria-expanded") === "true") return true;

  const controlledId = element.getAttribute("aria-controls");
  if (controlledId) {
    const controlled = document.getElementById(controlledId);
    if (controlled && isVisible(controlled)) return true;
  }

  const hasPopup = element.getAttribute("aria-haspopup");
  if (!hasPopup || hasPopup === "false") return false;

  return createPopupVisibilitySelectors(element, hasPopup).some((selector) => {
    if (selector.type === "id") {
      const byId = document.getElementById(selector.value);
      return Boolean(byId && isVisible(byId));
    }

    if (selector.type !== "css") return false;

    try {
      return Array.from(document.querySelectorAll(selector.value)).some(isVisible);
    } catch {
      return false;
    }
  });
}

function createPopupOpenWaitStrategy(
  element: Element,
  options: { allowExpanded?: boolean } = {},
): WaitStrategy | undefined {
  const hasPopup = element.getAttribute("aria-haspopup");
  if (!hasPopup || hasPopup === "false") return undefined;
  if (!options.allowExpanded && element.getAttribute("aria-expanded") === "true") return undefined;

  const selectors = createPopupVisibilitySelectors(element, hasPopup);
  if (!selectors.length) return undefined;

  return {
    mode: "element_visible",
    timeout: 3_000,
    selectors,
  };
}

function createPopupVisibilitySelectors(element: Element, hasPopup: string): NonNullable<WaitStrategy["selectors"]> {
  const selectors: NonNullable<WaitStrategy["selectors"]> = [];
  const controlledId = element.getAttribute("aria-controls");
  const normalizedPopupType = hasPopup.toLowerCase();

  if (controlledId && !isProbablyDynamicId(controlledId)) {
    selectors.push({ type: "id", value: controlledId });
  }

  if (normalizedPopupType === "listbox") {
    selectors.push({ type: "css", value: "[role='listbox']:not([hidden])" });
  } else if (normalizedPopupType === "dialog") {
    selectors.push({ type: "css", value: "[role='dialog']:not([hidden])" });
  } else {
    selectors.push({ type: "css", value: "[role='menu']:not([hidden])" });
    selectors.push({ type: "css", value: "[role='listbox']:not([hidden])" });
  }

  selectors.push({ type: "css", value: ".el-popper:not([aria-hidden='true'])" });
  selectors.push({ type: "css", value: ".el-dropdown__popper:not([aria-hidden='true'])" });
  selectors.push({ type: "css", value: ".el-select__popper:not([aria-hidden='true'])" });

  return selectors;
}

function isProbablyDynamicId(id: string): boolean {
  return /^(el-id|radix-|headlessui-|react-aria|mui-|:r)[-_:\d]/i.test(id);
}

function normalizedAttribute(element: Element, name: string): string | undefined {
  return normalizeText(element.getAttribute(name));
}

function normalizeText(value: string | null): string | undefined {
  const normalized = value?.replace(/\s+/g, " ").trim();
  return normalized || undefined;
}

function isVisible(element: Element): boolean {
  if (element.closest("[hidden], [aria-hidden='true'], [inert]")) return false;

  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);

  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.bottom > 0 &&
    rect.right > 0 &&
    rect.top < window.innerHeight &&
    rect.left < window.innerWidth &&
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    Number(style.opacity) !== 0 &&
    style.pointerEvents !== "none"
  );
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
