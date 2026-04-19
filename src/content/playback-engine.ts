import { validateSansScript } from "../shared/sans-schema";
import type { SansAssertion, SansScript, SansStep, SelectorCandidate, WaitStrategy } from "../shared/sans-types";
import { DebugOverlay } from "./debug-overlay";
import {
  dispatchClickSequence,
  dispatchHoverSequence,
  dispatchInputCommitEvents,
  dispatchKeySequence,
  setNativeInputValue,
} from "./dom-events";
import { NetworkMonitor } from "./network-monitor";
import { SelectorEngine } from "./selector-engine";

export type PlaybackProgress =
  | { status: "started"; total: number }
  | { status: "step:start"; step: SansStep; index: number; total: number }
  | { status: "step:done"; step: SansStep; index: number; total: number }
  | { status: "step:error"; step: SansStep; index: number; total: number; error: string }
  | { status: "finished"; total: number };

type PlaybackEnv = Record<string, string>;

type ElementQueryOptions = {
  preferVisible?: boolean;
  requireVisible?: boolean;
  text?: string;
  ariaLabel?: string;
  role?: string;
};

/**
 * Playback Engine，负责把 SANS-JSON 步骤解释成当前页面上的真实动作。
 *
 * 分层边界：
 * - 不关心 Side Panel 如何展示进度，只通过 onProgress 回调上报。
 * - 不关心录制数据如何生成，只消费已经通过 Schema 校验的 SansScript。
 * - 不执行截图，因为 Playback/Dry-Run 的目标是验证选择器与逻辑。
 */
export class PlaybackEngine {
  private stopped = false;

  constructor(
    private readonly selectorEngine: SelectorEngine,
    private readonly networkMonitor: NetworkMonitor,
    private readonly debugOverlay: DebugOverlay,
    private readonly onProgress: (progress: PlaybackProgress) => void,
  ) {}

  async run(script: SansScript, env: PlaybackEnv = {}): Promise<void> {
    validateSansScript(script);
    this.stopped = false;
    const defaultStepWaitMs = parseNonNegativeInteger(env.SANS_DEFAULT_STEP_WAIT_MS);

    const total = script.steps.length;
    this.onProgress({ status: "started", total });

    for (let index = 0; index < script.steps.length; index++) {
      if (this.stopped) break;

      const step = script.steps[index];
      if (!step) continue;

      this.onProgress({ status: "step:start", step, index, total });

      try {
        await this.executeStep(step, script, env);

        if (step.assertion) {
          await this.assert(step.assertion);
        }

        await this.wait(step.wait_strategy, script.config.default_timeout, defaultStepWaitMs);
        this.onProgress({ status: "step:done", step, index, total });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.onProgress({ status: "step:error", step, index, total, error: message });

        if (step.options?.failure_policy !== "continue") {
          throw error;
        }
      }
    }

    this.onProgress({ status: "finished", total });
  }

  stop(): void {
    this.stopped = true;
  }

  private async executeStep(step: SansStep, script: SansScript, env: PlaybackEnv): Promise<void> {
    switch (step.action) {
      case "navigate": {
        const url = asString(step.params?.url);
        if (!url) throw new Error(`${step.step_id}: navigate 缺少 params.url`);
        window.location.assign(new URL(url, script.config.baseUrl).toString());
        return;
      }

      case "refresh":
        window.location.reload();
        return;

      case "back":
        window.history.back();
        return;

      case "click": {
        const element = await this.requiredElement(step, createPointerQueryOptions(step));
        await this.focusTarget(element);
        dispatchClickSequence(element, {
          button: step.params?.button === "right" ? "right" : "left",
          clickCount: asNumber(step.params?.click_count) ?? 1,
        });
        this.updatePopupWaitTarget(step, element);
        return;
      }

      case "input": {
        const element = await this.requiredElement<HTMLInputElement | HTMLTextAreaElement>(step, {
          preferVisible: true,
        });
        if (!(element instanceof HTMLInputElement) && !(element instanceof HTMLTextAreaElement)) {
          throw new Error(`${step.step_id}: input 目标不是输入元素`);
        }

        await this.focusTarget(element);
        const value = resolveEnvPlaceholders(asString(step.params?.value) ?? "", env);
        const clearFirst = step.params?.clear_first !== false;
        setNativeInputValue(element, clearFirst ? value : `${element.value}${value}`);
        dispatchInputCommitEvents(element);
        return;
      }

      case "select": {
        const element = await this.requiredElement<HTMLSelectElement>(step, { preferVisible: true });
        if (!(element instanceof HTMLSelectElement)) {
          throw new Error(`${step.step_id}: select 目标不是下拉框`);
        }

        await this.focusTarget(element);
        const option = asString(step.params?.option);
        const method = asString(step.params?.method) ?? "value";
        const matched = Array.from(element.options).find((item) =>
          method === "label" ? item.label === option || item.text === option : item.value === option,
        );

        if (!matched) throw new Error(`${step.step_id}: 下拉选项不存在 ${option ?? ""}`);

        element.value = matched.value;
        dispatchInputCommitEvents(element);
        return;
      }

      case "hover": {
        const element = await this.requiredElement(step, createPointerQueryOptions(step));
        await this.focusTarget(element);
        dispatchHoverSequence(element);
        this.updatePopupWaitTarget(step, element);
        return;
      }

      case "key_press": {
        const key = asString(step.params?.key);
        if (!key) throw new Error(`${step.step_id}: key_press 缺少 params.key`);

        const target = step.selectors?.length
          ? await this.requiredElement<HTMLElement>(step, { preferVisible: true })
          : (document.activeElement as HTMLElement | null) ?? document.body;

        await this.focusTarget(target);
        dispatchKeySequence(target, key);
        return;
      }

      case "upload": {
        const element = await this.requiredElement<HTMLInputElement>(step, { preferVisible: true });
        await this.focusTarget(element);

        if (!(element instanceof HTMLInputElement) || element.type !== "file") {
          throw new Error(`${step.step_id}: upload 目标不是 file input`);
        }

        // 浏览器安全策略禁止脚本设置本地文件路径，Dry-Run 只校验选择器。
        return;
      }

      case "extract": {
        const element = await this.requiredElement<HTMLElement>(step);
        await this.focusTarget(element);

        const attr = asString(step.params?.attr) ?? "innerText";
        const variableName = asString(step.params?.variableName) ?? "";
        const value = readElementValue(element, attr);

        window.dispatchEvent(
          new CustomEvent("sans:extract", {
            detail: { step_id: step.step_id, variableName, value },
          }),
        );
        return;
      }

      case "scroll_to": {
        const element = await this.requiredElement(step);
        await this.focusTarget(element);
        return;
      }

      case "assert": {
        if (!step.assertion) throw new Error(`${step.step_id}: assert 缺少 assertion`);
        await this.assert(step.assertion);
        return;
      }

      default:
        throw new Error(`${step.step_id}: 不支持的 action ${step.action}`);
    }
  }

  private async wait(
    strategy: WaitStrategy | undefined,
    defaultTimeout: number,
    defaultStepWaitMs: number,
  ): Promise<void> {
    const waitStrategy = strategy ?? { mode: "none" as const };
    const timeout = waitStrategy.timeout ?? defaultTimeout;

    switch (waitStrategy.mode) {
      case "none":
        if (defaultStepWaitMs > 0) {
          await sleep(defaultStepWaitMs);
        }
        return;

      case "timeout":
        await sleep(timeout);
        return;

      case "network_idle":
        await this.networkMonitor.waitForIdle(timeout);
        return;

      case "element_visible":
        await this.waitForVisible(waitStrategy.selectors ?? [], timeout);
        return;

      default:
        throw new Error(`未知 wait_strategy.mode: ${waitStrategy.mode}`);
    }
  }

  private async assert(assertion: SansAssertion): Promise<void> {
    switch (assertion.type) {
      case "url_match": {
        const expected = assertion.expected ?? "";
        if (!window.location.href.includes(expected)) {
          throw new Error(`URL 断言失败，期望包含：${expected}`);
        }
        return;
      }

      case "element_visible": {
        const element = this.selectorEngine.query(assertion.selectors ?? []);
        if (!element || !isVisible(element)) throw new Error("元素可见性断言失败");
        await this.debugOverlay.flash(element);
        return;
      }

      case "text_contains": {
        const element = this.selectorEngine.query(assertion.selectors ?? []);
        if (!element) throw new Error("文本断言失败：元素不存在");

        await this.debugOverlay.flash(element);
        const expected = assertion.expected ?? "";
        if (!element.textContent?.includes(expected)) {
          throw new Error(`文本断言失败，期望包含：${expected}`);
        }
        return;
      }

      case "value_equals": {
        const element = this.selectorEngine.query(assertion.selectors ?? []);
        if (!element) throw new Error("值断言失败：元素不存在");

        await this.debugOverlay.flash(element);
        const actual = readElementValue(element, assertion.attr ?? "value");
        if (actual !== assertion.expected) {
          throw new Error(`值断言失败，期望 ${assertion.expected ?? ""}，实际 ${actual}`);
        }
        return;
      }

      default:
        throw new Error(`未知断言类型：${assertion.type}`);
    }
  }

  private async requiredElement<T extends Element = Element>(
    step: SansStep,
    options: ElementQueryOptions = {},
  ): Promise<T> {
    const element = this.findBestElement(step.selectors ?? [], options);
    if (!element) throw new Error(`${step.step_id}: 未找到目标元素`);
    return element as T;
  }

  private async focusTarget(element: Element): Promise<void> {
    element.scrollIntoView({ block: "center", inline: "center", behavior: "auto" });
    if (element instanceof HTMLElement) element.focus({ preventScroll: true });
    await this.debugOverlay.flash(element);
  }

  private async waitForVisible(selectors: SelectorCandidate[], timeout: number): Promise<void> {
    const startedAt = Date.now();

    while (Date.now() - startedAt <= timeout) {
      const element = this.findBestElement(selectors, { preferVisible: true, requireVisible: true });
      if (element && isVisible(element)) {
        await this.debugOverlay.flash(element);
        return;
      }

      await sleep(100);
    }

    throw new Error("element_visible 等待超时");
  }

  private findBestElement(selectors: SelectorCandidate[], options: ElementQueryOptions): Element | null {
    const fallback = options.requireVisible ? null : this.selectorEngine.query(selectors);
    const hintedVisible = this.queryMatchingElement(selectors, { ...options, requireVisible: true });
    if (hintedVisible) return hintedVisible;
    if (options.preferVisible) {
      const visible = this.queryMatchingElement(selectors, { requireVisible: true });
      if (visible) return visible;
    }

    return fallback;
  }

  private queryMatchingElement(selectors: SelectorCandidate[], options: ElementQueryOptions): Element | null {
    for (const selector of selectors) {
      const css = this.selectorEngine.toCssSelector(selector);
      if (!css) continue;

      try {
        for (const element of document.querySelectorAll(css)) {
          if (options.requireVisible && !isVisible(element)) continue;
          if (!matchesHints(element, options)) continue;
          return element;
        }
      } catch {
        // 单个等待选择器非法时跳过，不影响后续候选选择器。
      }
    }

    return null;
  }

  private updatePopupWaitTarget(step: SansStep, element: Element): void {
    if (step.wait_strategy?.mode !== "element_visible") return;

    const hasPopup = element.getAttribute("aria-haspopup");
    const controlledId = element.getAttribute("aria-controls");
    if (!hasPopup || hasPopup === "false" || !controlledId) return;

    const currentControlledSelector: SelectorCandidate = { type: "id", value: controlledId };
    const remainingSelectors = (step.wait_strategy.selectors ?? []).filter((selector) => {
      return selector.type !== "id" && selector.value !== `#${CSS.escape(controlledId)}`;
    });

    step.wait_strategy.selectors = [currentControlledSelector, ...remainingSelectors];
  }
}

function createPointerQueryOptions(step: SansStep): ElementQueryOptions {
  const options: ElementQueryOptions = { preferVisible: true };
  const text = asString(step.params?.text);
  const ariaLabel = asString(step.params?.aria_label);
  const role = asString(step.params?.role);

  if (text) options.text = text;
  if (ariaLabel) options.ariaLabel = ariaLabel;
  if (role) options.role = role;

  return options;
}

function readElementValue(element: Element, attr: string): string {
  if (attr === "innerText" && element instanceof HTMLElement) return element.innerText;
  if (attr === "textContent") return element.textContent ?? "";
  if (attr === "value" && "value" in element) return String((element as HTMLInputElement).value);
  return element.getAttribute(attr) ?? "";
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

function matchesHints(element: Element, options: ElementQueryOptions): boolean {
  if (options.role && element.getAttribute("role") !== options.role) return false;

  if (options.ariaLabel) {
    const ariaLabel = normalizeText(element.getAttribute("aria-label"));
    if (ariaLabel !== options.ariaLabel) return false;
  }

  if (options.text) {
    const text = normalizeText(element.textContent);
    if (text !== options.text) return false;
  }

  return true;
}

function normalizeText(value: string | null | undefined): string | undefined {
  const normalized = value?.replace(/\s+/g, " ").trim();
  return normalized || undefined;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

function resolveEnvPlaceholders(value: string, env: PlaybackEnv): string {
  /*
   * SANS-JSON.md 没有定义独立的 env 顶层字段，因此环境值不能写入导出 JSON。
   * 回放时只在内存中替换 {{ENV_NAME}}，既保留脱敏导出，又能让 Dry-Run 使用真实值。
   */
  return value.replace(/\{\{([A-Z0-9_]+)\}\}/g, (matched, name: string) => {
    return Object.prototype.hasOwnProperty.call(env, name) ? env[name] ?? "" : matched;
  });
}

function parseNonNegativeInteger(value: string | undefined): number {
  if (!value) return 0;

  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;

  return parsed;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}
