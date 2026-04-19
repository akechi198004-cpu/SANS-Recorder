"use strict";
(() => {
  // src/shared/sans-types.ts
  var SANS_PROTOCOL = "SANS-Framework-v1";

  // src/shared/sans-schema.ts
  var ACTIONS = /* @__PURE__ */ new Set([
    "navigate",
    "refresh",
    "back",
    "click",
    "input",
    "select",
    "hover",
    "key_press",
    "upload",
    "extract",
    "scroll_to",
    "assert"
  ]);
  var WAIT_MODES = /* @__PURE__ */ new Set(["network_idle", "element_visible", "timeout", "none"]);
  var ASSERTION_TYPES = /* @__PURE__ */ new Set([
    "url_match",
    "text_contains",
    "element_visible",
    "value_equals"
  ]);
  function validateSansScript(value) {
    const root = expectRecord(value, "root");
    if (root.protocol !== SANS_PROTOCOL) {
      throw new Error(`protocol \u5FC5\u987B\u4E3A ${SANS_PROTOCOL}`);
    }
    const metadata = expectRecord(root.metadata, "metadata");
    const config = expectRecord(root.config, "config");
    const viewport = expectRecord(config.viewport, "config.viewport");
    const steps = expectArray(root.steps, "steps");
    if (!isNonEmptyString(metadata.case_id)) throw new Error("metadata.case_id \u5FC5\u987B\u662F\u975E\u7A7A\u5B57\u7B26\u4E32");
    if (!isNonEmptyString(metadata.name)) throw new Error("metadata.name \u5FC5\u987B\u662F\u975E\u7A7A\u5B57\u7B26\u4E32");
    if (metadata.description !== void 0 && typeof metadata.description !== "string") {
      throw new Error("metadata.description \u5FC5\u987B\u662F\u5B57\u7B26\u4E32");
    }
    if (typeof metadata.version !== "number") throw new Error("metadata.version \u5FC5\u987B\u662F\u6570\u5B57");
    if (!isNonEmptyString(config.baseUrl)) throw new Error("config.baseUrl \u5FC5\u987B\u662F\u975E\u7A7A\u5B57\u7B26\u4E32");
    if (typeof viewport.width !== "number") throw new Error("config.viewport.width \u5FC5\u987B\u662F\u6570\u5B57");
    if (typeof viewport.height !== "number") throw new Error("config.viewport.height \u5FC5\u987B\u662F\u6570\u5B57");
    if (typeof config.default_timeout !== "number") throw new Error("config.default_timeout \u5FC5\u987B\u662F\u6570\u5B57");
    steps.forEach((step, index) => validateSansStep(step, `steps[${index}]`));
    return value;
  }
  function validateSansStep(value, path = "step") {
    const step = expectRecord(value, path);
    if (!isNonEmptyString(step.step_id)) throw new Error(`${path}.step_id \u5FC5\u987B\u662F\u975E\u7A7A\u5B57\u7B26\u4E32`);
    if (!ACTIONS.has(step.action)) throw new Error(`${path}.action \u4E0D\u5728 SANS \u52A8\u4F5C\u5E93\u4E2D`);
    if (step.selectors !== void 0) {
      validateSelectors(step.selectors, `${path}.selectors`);
    }
    if (step.params !== void 0) {
      expectRecord(step.params, `${path}.params`);
    }
    if (step.wait_strategy !== void 0) {
      validateWaitStrategy(step.wait_strategy, `${path}.wait_strategy`);
    }
    if (step.options !== void 0) {
      const options = expectRecord(step.options, `${path}.options`);
      if (options.screenshot !== void 0 && typeof options.screenshot !== "boolean") {
        throw new Error(`${path}.options.screenshot \u5FC5\u987B\u662F\u5E03\u5C14\u503C`);
      }
      if (options.failure_policy !== void 0 && options.failure_policy !== "stop" && options.failure_policy !== "continue") {
        throw new Error(`${path}.options.failure_policy \u53EA\u80FD\u662F stop \u6216 continue`);
      }
    }
    if (step.assertion !== void 0) {
      const assertion = expectRecord(step.assertion, `${path}.assertion`);
      if (!ASSERTION_TYPES.has(assertion.type)) {
        throw new Error(`${path}.assertion.type \u4E0D\u5728 SANS \u65AD\u8A00\u5E93\u4E2D`);
      }
      if (assertion.expected !== void 0 && typeof assertion.expected !== "string") {
        throw new Error(`${path}.assertion.expected \u5FC5\u987B\u662F\u5B57\u7B26\u4E32`);
      }
      if (assertion.selectors !== void 0) {
        validateSelectors(assertion.selectors, `${path}.assertion.selectors`);
      }
    }
    return value;
  }
  function validateSelectors(value, path) {
    const selectors = expectArray(value, path);
    selectors.forEach((item, index) => {
      const selector = expectRecord(item, `${path}[${index}]`);
      if (selector.type !== "css" && selector.type !== "id" && selector.type !== "name" && selector.type !== "data-testid") {
        throw new Error(`${path}[${index}].type \u5FC5\u987B\u662F css/id/name/data-testid`);
      }
      if (!isNonEmptyString(selector.value)) {
        throw new Error(`${path}[${index}].value \u5FC5\u987B\u662F\u975E\u7A7A\u5B57\u7B26\u4E32`);
      }
    });
    return value;
  }
  function validateWaitStrategy(value, path) {
    const wait = expectRecord(value, path);
    if (!WAIT_MODES.has(wait.mode)) {
      throw new Error(`${path}.mode \u5FC5\u987B\u662F network_idle/element_visible/timeout/none`);
    }
    if (wait.timeout !== void 0 && typeof wait.timeout !== "number") {
      throw new Error(`${path}.timeout \u5FC5\u987B\u662F\u6570\u5B57`);
    }
    if (wait.mode === "element_visible") {
      validateSelectors(wait.selectors, `${path}.selectors`);
    }
    return value;
  }
  function expectRecord(value, path) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error(`${path} \u5FC5\u987B\u662F\u5BF9\u8C61`);
    }
    return value;
  }
  function expectArray(value, path) {
    if (!Array.isArray(value)) {
      throw new Error(`${path} \u5FC5\u987B\u662F\u6570\u7EC4`);
    }
    return value;
  }
  function isNonEmptyString(value) {
    return typeof value === "string" && value.trim().length > 0;
  }

  // src/shared/sans-factory.ts
  function createEmptySansScript(input) {
    const script = {
      protocol: SANS_PROTOCOL,
      metadata: {
        case_id: createCaseId(),
        name: input.caseName?.trim() || "Untitled SANS Case",
        description: input.description ?? "",
        version: 1
      },
      config: {
        baseUrl: input.baseUrl || location.origin,
        viewport: input.viewport ?? {
          width: window.innerWidth,
          height: window.innerHeight
        },
        default_timeout: input.defaultTimeout ?? 1e4
      },
      steps: []
    };
    return validateSansScript(script);
  }
  function appendStep(script, step) {
    validateSansStep(step);
    const next = {
      ...script,
      steps: [...script.steps, step]
    };
    return validateSansScript(next);
  }
  function replaceSteps(script, steps) {
    const next = { ...script, steps };
    return validateSansScript(next);
  }
  function createStepId(prefix = "s") {
    const now = /* @__PURE__ */ new Date();
    const stamp = now.toISOString().replace(/[-:.TZ]/g, "");
    const entropy = Math.random().toString(36).slice(2, 7);
    return `${prefix}_${stamp}_${entropy}`;
  }
  function createCaseId() {
    return `case_${(/* @__PURE__ */ new Date()).toISOString().replace(/[-:.TZ]/g, "")}`;
  }

  // src/shared/messages.ts
  function toErrorMessage(error) {
    return error instanceof Error ? error.message : String(error);
  }

  // src/content/debug-overlay.ts
  var DebugOverlay = class {
    install() {
      if (document.getElementById("sans-debug-style")) return;
      const style = document.createElement("style");
      style.id = "sans-debug-style";
      style.textContent = `
      .sans-debug-flash {
        outline: 3px solid #facc15 !important;
        box-shadow: 0 0 0 6px rgba(250, 204, 21, 0.36) !important;
        transition: outline 90ms ease, box-shadow 90ms ease !important;
      }
      .sans-assert-cursor, .sans-assert-cursor * {
        cursor: crosshair !important;
      }
    `;
      (document.head || document.documentElement).appendChild(style);
    }
    async flash(element) {
      this.install();
      element.classList.add("sans-debug-flash");
      await sleep(180);
      element.classList.remove("sans-debug-flash");
      await sleep(80);
    }
    setAssertCursor(enabled) {
      this.install();
      document.documentElement.classList.toggle("sans-assert-cursor", enabled);
    }
  };
  function sleep(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  // src/content/network-monitor.ts
  var NetworkMonitor = class {
    pendingCount = 0;
    lastActiveAt = 0;
    installed = false;
    install() {
      if (this.installed) return;
      this.installed = true;
      window.addEventListener("sans:network-count", (event) => {
        const detail = event.detail;
        this.pendingCount = Math.max(0, Number(detail?.pending ?? 0));
        this.lastActiveAt = Date.now();
      });
    }
    snapshot() {
      return {
        pending: this.pendingCount,
        lastActiveAt: this.lastActiveAt
      };
    }
    async waitForIdle(timeout, quietMs = 500) {
      const startedAt = Date.now();
      let idleStartedAt = this.pendingCount === 0 ? Date.now() : 0;
      while (Date.now() - startedAt <= timeout) {
        if (this.pendingCount === 0) {
          if (idleStartedAt === 0) idleStartedAt = Date.now();
          if (Date.now() - idleStartedAt >= quietMs) return;
        } else {
          idleStartedAt = 0;
        }
        await sleep2(100);
      }
      throw new Error("network_idle \u7B49\u5F85\u8D85\u65F6");
    }
  };
  function sleep2(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  // src/content/dom-events.ts
  function setNativeInputValue(element, value) {
    const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(prototype, "value");
    if (descriptor?.set) {
      descriptor.set.call(element, value);
    } else {
      element.value = value;
    }
  }
  function dispatchInputCommitEvents(element) {
    element.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        composed: true,
        inputType: "insertText"
      })
    );
    element.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    element.dispatchEvent(new FocusEvent("blur", { bubbles: false, composed: true }));
    element.dispatchEvent(new FocusEvent("focusout", { bubbles: true, composed: true }));
  }
  function dispatchClickSequence(element, input) {
    const button = input.button === "right" ? 2 : 0;
    const buttons = button === 2 ? 2 : 1;
    const clickCount = input.clickCount ?? 1;
    for (let index = 0; index < clickCount; index++) {
      element.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, button, buttons }));
      element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, composed: true, button, buttons }));
      element.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, composed: true, button }));
      element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, composed: true, button }));
      element.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, button, detail: index + 1 }));
    }
    if (button === 2) {
      element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, composed: true, button }));
    }
  }
  function dispatchHoverSequence(element) {
    element.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, composed: true }));
    element.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, composed: true }));
    element.dispatchEvent(new PointerEvent("pointerenter", { bubbles: false, composed: true }));
    element.dispatchEvent(new MouseEvent("mouseenter", { bubbles: false, composed: true }));
    element.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, composed: true }));
    element.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, composed: true }));
  }
  function dispatchKeySequence(target, key) {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, composed: true }));
    target.dispatchEvent(new KeyboardEvent("keypress", { key, bubbles: true, composed: true }));
    target.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true, composed: true }));
  }

  // src/content/playback-engine.ts
  var PlaybackEngine = class {
    constructor(selectorEngine, networkMonitor, debugOverlay, onProgress) {
      this.selectorEngine = selectorEngine;
      this.networkMonitor = networkMonitor;
      this.debugOverlay = debugOverlay;
      this.onProgress = onProgress;
    }
    stopped = false;
    async run(script, env = {}) {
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
    stop() {
      this.stopped = true;
    }
    async executeStep(step, script, env) {
      switch (step.action) {
        case "navigate": {
          const url = asString(step.params?.url);
          if (!url) throw new Error(`${step.step_id}: navigate \u7F3A\u5C11 params.url`);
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
            clickCount: asNumber(step.params?.click_count) ?? 1
          });
          this.updatePopupWaitTarget(step, element);
          return;
        }
        case "input": {
          const element = await this.requiredElement(step, {
            preferVisible: true
          });
          if (!(element instanceof HTMLInputElement) && !(element instanceof HTMLTextAreaElement)) {
            throw new Error(`${step.step_id}: input \u76EE\u6807\u4E0D\u662F\u8F93\u5165\u5143\u7D20`);
          }
          await this.focusTarget(element);
          const value = resolveEnvPlaceholders(asString(step.params?.value) ?? "", env);
          const clearFirst = step.params?.clear_first !== false;
          setNativeInputValue(element, clearFirst ? value : `${element.value}${value}`);
          dispatchInputCommitEvents(element);
          return;
        }
        case "select": {
          const element = await this.requiredElement(step, { preferVisible: true });
          if (!(element instanceof HTMLSelectElement)) {
            throw new Error(`${step.step_id}: select \u76EE\u6807\u4E0D\u662F\u4E0B\u62C9\u6846`);
          }
          await this.focusTarget(element);
          const option = asString(step.params?.option);
          const method = asString(step.params?.method) ?? "value";
          const matched = Array.from(element.options).find(
            (item) => method === "label" ? item.label === option || item.text === option : item.value === option
          );
          if (!matched) throw new Error(`${step.step_id}: \u4E0B\u62C9\u9009\u9879\u4E0D\u5B58\u5728 ${option ?? ""}`);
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
          if (!key) throw new Error(`${step.step_id}: key_press \u7F3A\u5C11 params.key`);
          const target = step.selectors?.length ? await this.requiredElement(step, { preferVisible: true }) : document.activeElement ?? document.body;
          await this.focusTarget(target);
          dispatchKeySequence(target, key);
          return;
        }
        case "upload": {
          const element = await this.requiredElement(step, { preferVisible: true });
          await this.focusTarget(element);
          if (!(element instanceof HTMLInputElement) || element.type !== "file") {
            throw new Error(`${step.step_id}: upload \u76EE\u6807\u4E0D\u662F file input`);
          }
          return;
        }
        case "extract": {
          const element = await this.requiredElement(step);
          await this.focusTarget(element);
          const attr = asString(step.params?.attr) ?? "innerText";
          const variableName = asString(step.params?.variableName) ?? "";
          const value = readElementValue(element, attr);
          window.dispatchEvent(
            new CustomEvent("sans:extract", {
              detail: { step_id: step.step_id, variableName, value }
            })
          );
          return;
        }
        case "scroll_to": {
          const element = await this.requiredElement(step);
          await this.focusTarget(element);
          return;
        }
        case "assert": {
          if (!step.assertion) throw new Error(`${step.step_id}: assert \u7F3A\u5C11 assertion`);
          await this.assert(step.assertion);
          return;
        }
        default:
          throw new Error(`${step.step_id}: \u4E0D\u652F\u6301\u7684 action ${step.action}`);
      }
    }
    async wait(strategy, defaultTimeout, defaultStepWaitMs) {
      const waitStrategy = strategy ?? { mode: "none" };
      const timeout = waitStrategy.timeout ?? defaultTimeout;
      switch (waitStrategy.mode) {
        case "none":
          if (defaultStepWaitMs > 0) {
            await sleep3(defaultStepWaitMs);
          }
          return;
        case "timeout":
          await sleep3(timeout);
          return;
        case "network_idle":
          await this.networkMonitor.waitForIdle(timeout);
          return;
        case "element_visible":
          await this.waitForVisible(waitStrategy.selectors ?? [], timeout);
          return;
        default:
          throw new Error(`\u672A\u77E5 wait_strategy.mode: ${waitStrategy.mode}`);
      }
    }
    async assert(assertion) {
      switch (assertion.type) {
        case "url_match": {
          const expected = assertion.expected ?? "";
          if (!window.location.href.includes(expected)) {
            throw new Error(`URL \u65AD\u8A00\u5931\u8D25\uFF0C\u671F\u671B\u5305\u542B\uFF1A${expected}`);
          }
          return;
        }
        case "element_visible": {
          const element = this.selectorEngine.query(assertion.selectors ?? []);
          if (!element || !isVisible(element)) throw new Error("\u5143\u7D20\u53EF\u89C1\u6027\u65AD\u8A00\u5931\u8D25");
          await this.debugOverlay.flash(element);
          return;
        }
        case "text_contains": {
          const element = this.selectorEngine.query(assertion.selectors ?? []);
          if (!element) throw new Error("\u6587\u672C\u65AD\u8A00\u5931\u8D25\uFF1A\u5143\u7D20\u4E0D\u5B58\u5728");
          await this.debugOverlay.flash(element);
          const expected = assertion.expected ?? "";
          if (!element.textContent?.includes(expected)) {
            throw new Error(`\u6587\u672C\u65AD\u8A00\u5931\u8D25\uFF0C\u671F\u671B\u5305\u542B\uFF1A${expected}`);
          }
          return;
        }
        case "value_equals": {
          const element = this.selectorEngine.query(assertion.selectors ?? []);
          if (!element) throw new Error("\u503C\u65AD\u8A00\u5931\u8D25\uFF1A\u5143\u7D20\u4E0D\u5B58\u5728");
          await this.debugOverlay.flash(element);
          const actual = readElementValue(element, assertion.attr ?? "value");
          if (actual !== assertion.expected) {
            throw new Error(`\u503C\u65AD\u8A00\u5931\u8D25\uFF0C\u671F\u671B ${assertion.expected ?? ""}\uFF0C\u5B9E\u9645 ${actual}`);
          }
          return;
        }
        default:
          throw new Error(`\u672A\u77E5\u65AD\u8A00\u7C7B\u578B\uFF1A${assertion.type}`);
      }
    }
    async requiredElement(step, options = {}) {
      const element = this.findBestElement(step.selectors ?? [], options);
      if (!element) throw new Error(`${step.step_id}: \u672A\u627E\u5230\u76EE\u6807\u5143\u7D20`);
      return element;
    }
    async focusTarget(element) {
      element.scrollIntoView({ block: "center", inline: "center", behavior: "auto" });
      if (element instanceof HTMLElement) element.focus({ preventScroll: true });
      await this.debugOverlay.flash(element);
    }
    async waitForVisible(selectors, timeout) {
      const startedAt = Date.now();
      while (Date.now() - startedAt <= timeout) {
        const element = this.findBestElement(selectors, { preferVisible: true, requireVisible: true });
        if (element && isVisible(element)) {
          await this.debugOverlay.flash(element);
          return;
        }
        await sleep3(100);
      }
      throw new Error("element_visible \u7B49\u5F85\u8D85\u65F6");
    }
    findBestElement(selectors, options) {
      const fallback = options.requireVisible ? null : this.selectorEngine.query(selectors);
      const hintedVisible = this.queryMatchingElement(selectors, { ...options, requireVisible: true });
      if (hintedVisible) return hintedVisible;
      if (options.preferVisible) {
        const visible = this.queryMatchingElement(selectors, { requireVisible: true });
        if (visible) return visible;
      }
      return fallback;
    }
    queryMatchingElement(selectors, options) {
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
        }
      }
      return null;
    }
    updatePopupWaitTarget(step, element) {
      if (step.wait_strategy?.mode !== "element_visible") return;
      const hasPopup = element.getAttribute("aria-haspopup");
      const controlledId = element.getAttribute("aria-controls");
      if (!hasPopup || hasPopup === "false" || !controlledId) return;
      const currentControlledSelector = { type: "id", value: controlledId };
      const remainingSelectors = (step.wait_strategy.selectors ?? []).filter((selector) => {
        return selector.type !== "id" && selector.value !== `#${CSS.escape(controlledId)}`;
      });
      step.wait_strategy.selectors = [currentControlledSelector, ...remainingSelectors];
    }
  };
  function createPointerQueryOptions(step) {
    const options = { preferVisible: true };
    const text = asString(step.params?.text);
    const ariaLabel = asString(step.params?.aria_label);
    const role = asString(step.params?.role);
    if (text) options.text = text;
    if (ariaLabel) options.ariaLabel = ariaLabel;
    if (role) options.role = role;
    return options;
  }
  function readElementValue(element, attr) {
    if (attr === "innerText" && element instanceof HTMLElement) return element.innerText;
    if (attr === "textContent") return element.textContent ?? "";
    if (attr === "value" && "value" in element) return String(element.value);
    return element.getAttribute(attr) ?? "";
  }
  function isVisible(element) {
    if (element.closest("[hidden], [aria-hidden='true'], [inert]")) return false;
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth && style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) !== 0 && style.pointerEvents !== "none";
  }
  function matchesHints(element, options) {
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
  function normalizeText(value) {
    const normalized = value?.replace(/\s+/g, " ").trim();
    return normalized || void 0;
  }
  function asString(value) {
    return typeof value === "string" ? value : void 0;
  }
  function asNumber(value) {
    return typeof value === "number" ? value : void 0;
  }
  function resolveEnvPlaceholders(value, env) {
    return value.replace(/\{\{([A-Z0-9_]+)\}\}/g, (matched, name) => {
      return Object.prototype.hasOwnProperty.call(env, name) ? env[name] ?? "" : matched;
    });
  }
  function parseNonNegativeInteger(value) {
    if (!value) return 0;
    const parsed = Number.parseInt(value, 10);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return parsed;
  }
  function sleep3(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  // src/content/recorder.ts
  var SansRecorder = class {
    constructor(selectorEngine, networkMonitor, options) {
      this.selectorEngine = selectorEngine;
      this.networkMonitor = networkMonitor;
      this.options = options;
    }
    inputDebounce = /* @__PURE__ */ new WeakMap();
    hoverDebounce = /* @__PURE__ */ new WeakMap();
    lastHoverRecordedAt = /* @__PURE__ */ new WeakMap();
    pendingFlushTasks = /* @__PURE__ */ new Map();
    disposed = false;
    install() {
      document.addEventListener("click", this.onClick, true);
      document.addEventListener("pointerover", this.onPointerOver, true);
      document.addEventListener("mouseover", this.onMouseOver, true);
      document.addEventListener("input", this.onInput, true);
      document.addEventListener("change", this.onChange, true);
      document.addEventListener("submit", this.onSubmit, true);
    }
    dispose() {
      if (this.disposed) return;
      this.disposed = true;
      document.removeEventListener("click", this.onClick, true);
      document.removeEventListener("pointerover", this.onPointerOver, true);
      document.removeEventListener("mouseover", this.onMouseOver, true);
      document.removeEventListener("input", this.onInput, true);
      document.removeEventListener("change", this.onChange, true);
      document.removeEventListener("submit", this.onSubmit, true);
    }
    flushPendingTasks() {
      const entries = Array.from(this.pendingFlushTasks.entries());
      this.pendingFlushTasks.clear();
      for (const [timerId, task] of entries) {
        window.clearTimeout(timerId);
        task();
      }
    }
    onClick = (event) => {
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
          ...createClickTargetHints(clickTarget)
        },
        ...waitStrategy ? { wait_strategy: waitStrategy } : {},
        options: { screenshot: false, failure_policy: "stop" }
      }));
    };
    onPointerOver = (event) => {
      this.recordHoverIntent(event, "pointerover");
    };
    onMouseOver = (event) => {
      this.recordHoverIntent(event, "mouseover");
    };
    recordHoverIntent(event, sourceEvent) {
      if (this.options.getMode() !== "recording") return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (isExtensionInjectedNode(target)) return;
      const hoverTarget = normalizeClickTarget(target);
      if (!isPopupTrigger(hoverTarget)) return;
      const relatedTarget = event.relatedTarget;
      if (relatedTarget instanceof Node && hoverTarget.contains(relatedTarget)) return;
      const lastRecordedAt = this.lastHoverRecordedAt.get(hoverTarget) ?? 0;
      if (Date.now() - lastRecordedAt < 1500) return;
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
              ...createClickTargetHints(hoverTarget)
            },
            ...waitStrategy ? { wait_strategy: waitStrategy } : {},
            options: { screenshot: false, failure_policy: "stop" }
          }),
          0
        );
      };
      const timer = window.setTimeout(() => {
        this.pendingFlushTasks.delete(timer);
        task();
      }, 250);
      this.pendingFlushTasks.set(timer, task);
      this.hoverDebounce.set(hoverTarget, timer);
    }
    onInput = (event) => {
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
            clear_first: true
          },
          options: { screenshot: false, failure_policy: "stop" }
        }));
      };
      const timer = window.setTimeout(() => {
        this.pendingFlushTasks.delete(timer);
        task();
      }, 300);
      this.pendingFlushTasks.set(timer, task);
      this.inputDebounce.set(target, timer);
    };
    onChange = (event) => {
      if (this.options.getMode() !== "recording") return;
      const target = event.target;
      if (target instanceof HTMLInputElement && target.type === "file") {
        this.recordAfterNetworkObservation(() => ({
          step_id: createStepId("upload"),
          action: "upload",
          selectors: this.selectorEngine.createCandidates(target),
          params: {
            files: Array.from(target.files ?? []).map((f) => f.name)
          },
          options: { screenshot: false, failure_policy: "stop" }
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
            method: "value"
          },
          options: { screenshot: false, failure_policy: "stop" }
        }));
        return;
      }
    };
    onSubmit = (event) => {
      this.flushPendingTasks();
      if (this.options.getMode() !== "recording") return;
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      let targetElement = form;
      if (document.activeElement && form.contains(document.activeElement)) {
        targetElement = document.activeElement;
      }
      this.recordAfterNetworkObservation(() => ({
        step_id: createStepId("submit"),
        action: "key_press",
        selectors: this.selectorEngine.createCandidates(targetElement),
        params: {
          key: "Enter",
          source_event: "submit"
        },
        options: { screenshot: false, failure_policy: "stop" }
      }));
    };
    recordAssertion(target) {
      const type = window.confirm("\u662F\u5426\u751F\u6210\u201C\u6587\u672C\u5305\u542B\u201D\u65AD\u8A00\uFF1F\n\u786E\u5B9A\uFF1A\u6587\u672C\u5305\u542B\n\u53D6\u6D88\uFF1A\u5143\u7D20\u53EF\u89C1\u6027") ? "text_contains" : "element_visible";
      const assertion = type === "text_contains" ? {
        type,
        selectors: this.selectorEngine.createCandidates(target),
        expected: target.textContent?.trim().slice(0, 80) ?? ""
      } : {
        type,
        selectors: this.selectorEngine.createCandidates(target)
      };
      const step = {
        step_id: createStepId("assert"),
        action: "assert",
        ...assertion.selectors ? { selectors: assertion.selectors } : {},
        assertion,
        wait_strategy: { mode: "none" },
        options: { screenshot: false, failure_policy: "stop" }
      };
      this.commitStep(step);
      this.options.setMode("recording");
    }
    recordAfterNetworkObservation(factory, delayMs = 80) {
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
    commitStep(step) {
      const nextScript = appendStep(this.options.getScript(), step);
      this.options.setScript(nextScript);
      this.options.onStepRecorded(step, nextScript);
    }
  };
  function createNetworkIdleWait() {
    return {
      mode: "network_idle",
      timeout: 5e3
    };
  }
  var CLICK_TARGET_SELECTOR = [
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
    "[tabindex]:not([tabindex='-1'])"
  ].join(",");
  function normalizeClickTarget(element) {
    return element.closest(CLICK_TARGET_SELECTOR) ?? element;
  }
  function createClickTargetHints(element) {
    const hints = {};
    const ariaLabel = normalizedAttribute(element, "aria-label");
    const role = normalizedAttribute(element, "role");
    const text = normalizeText2(element.textContent);
    if (ariaLabel) hints.aria_label = ariaLabel;
    if (role) hints.role = role;
    if (text && text.length <= 80) hints.text = text;
    return hints;
  }
  function isPopupTrigger(element) {
    const hasPopup = element.getAttribute("aria-haspopup");
    return Boolean(hasPopup && hasPopup !== "false");
  }
  function isPopupOpenForTrigger(element) {
    if (element.getAttribute("aria-expanded") === "true") return true;
    const controlledId = element.getAttribute("aria-controls");
    if (controlledId) {
      const controlled = document.getElementById(controlledId);
      if (controlled && isVisible2(controlled)) return true;
    }
    const hasPopup = element.getAttribute("aria-haspopup");
    if (!hasPopup || hasPopup === "false") return false;
    return createPopupVisibilitySelectors(element, hasPopup).some((selector) => {
      if (selector.type === "id") {
        const byId = document.getElementById(selector.value);
        return Boolean(byId && isVisible2(byId));
      }
      if (selector.type !== "css") return false;
      try {
        return Array.from(document.querySelectorAll(selector.value)).some(isVisible2);
      } catch {
        return false;
      }
    });
  }
  function createPopupOpenWaitStrategy(element, options = {}) {
    const hasPopup = element.getAttribute("aria-haspopup");
    if (!hasPopup || hasPopup === "false") return void 0;
    if (!options.allowExpanded && element.getAttribute("aria-expanded") === "true") return void 0;
    const selectors = createPopupVisibilitySelectors(element, hasPopup);
    if (!selectors.length) return void 0;
    return {
      mode: "element_visible",
      timeout: 3e3,
      selectors
    };
  }
  function createPopupVisibilitySelectors(element, hasPopup) {
    const selectors = [];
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
  function isProbablyDynamicId(id) {
    return /^(el-id|radix-|headlessui-|react-aria|mui-|:r)[-_:\d]/i.test(id);
  }
  function normalizedAttribute(element, name) {
    return normalizeText2(element.getAttribute(name));
  }
  function normalizeText2(value) {
    const normalized = value?.replace(/\s+/g, " ").trim();
    return normalized || void 0;
  }
  function isVisible2(element) {
    if (element.closest("[hidden], [aria-hidden='true'], [inert]")) return false;
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth && style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) !== 0 && style.pointerEvents !== "none";
  }
  function isExtensionInjectedNode(element) {
    return Boolean(element.closest("[data-sans-recorder-ui='true']"));
  }
  function isSensitivePasswordInput(element) {
    if (!(element instanceof HTMLInputElement)) return false;
    if (element.type === "password") return true;
    const hints = [
      element.autocomplete,
      element.name,
      element.id,
      element.getAttribute("aria-label"),
      element.getAttribute("placeholder")
    ].filter(Boolean).join(" ").toLowerCase();
    return /(password|passwd|passcode|pwd)/.test(hints);
  }

  // src/content/selector-engine.ts
  var SelectorEngine = class {
    createCandidates(element) {
      const candidates = [];
      const id = element.getAttribute("id");
      if (id && !isProbablyDynamicId2(id)) {
        candidates.push({ type: "id", value: id });
        candidates.push({ type: "css", value: `#${CSS.escape(id)}` });
      }
      const name = element.getAttribute("name");
      if (name) {
        candidates.push({ type: "name", value: name });
        candidates.push({ type: "css", value: `${element.localName}[name="${CSS.escape(name)}"]` });
      }
      const testId = element.getAttribute("data-testid");
      if (testId) {
        candidates.push({ type: "data-testid", value: testId });
        candidates.push({
          type: "css",
          value: `[data-testid="${CSS.escape(testId)}"]`
        });
      }
      const ariaLabel = element.getAttribute("aria-label");
      if (ariaLabel) {
        candidates.push({
          type: "css",
          value: `${element.localName}[aria-label="${CSS.escape(ariaLabel)}"]`
        });
      }
      const title = element.getAttribute("title");
      if (title) {
        candidates.push({
          type: "css",
          value: `${element.localName}[title="${CSS.escape(title)}"]`
        });
      }
      const role = element.getAttribute("role");
      const ariaHasPopup = element.getAttribute("aria-haspopup");
      const ariaControls = element.getAttribute("aria-controls");
      if (ariaControls && !isProbablyDynamicId2(ariaControls)) {
        candidates.push({
          type: "css",
          value: `${element.localName}[aria-controls="${CSS.escape(ariaControls)}"]`
        });
      }
      const stableClassSelector = createStableClassSelector(element);
      if (stableClassSelector) {
        if (ariaHasPopup) {
          candidates.push({
            type: "css",
            value: `${element.localName}${stableClassSelector}[aria-haspopup="${CSS.escape(ariaHasPopup)}"]`
          });
        }
        if (role) {
          candidates.push({
            type: "css",
            value: `${element.localName}${stableClassSelector}[role="${CSS.escape(role)}"]`
          });
        }
        candidates.push({
          type: "css",
          value: `${element.localName}${stableClassSelector}`
        });
      }
      candidates.push({ type: "css", value: this.createStableCssPath(element) });
      return this.deduplicate(candidates);
    }
    query(selectors) {
      for (const selector of selectors) {
        const css = this.toCssSelector(selector);
        if (!css) continue;
        try {
          const element = document.querySelector(css);
          if (element) return element;
        } catch {
        }
      }
      return null;
    }
    toCssSelector(selector) {
      switch (selector.type) {
        case "css":
          return selector.value;
        case "id":
          return `#${CSS.escape(selector.value)}`;
        case "name":
          return `[name="${CSS.escape(selector.value)}"]`;
        case "data-testid":
          return `[data-testid="${CSS.escape(selector.value)}"]`;
        default:
          return null;
      }
    }
    createStableCssPath(element) {
      const parts = [];
      let cursor = element;
      while (cursor && cursor !== document.documentElement) {
        let part = cursor.localName;
        const parent = cursor.parentElement;
        if (parent) {
          const sameTagSiblings = Array.from(parent.children).filter((child) => child.localName === cursor?.localName);
          if (sameTagSiblings.length > 1) {
            const index = sameTagSiblings.indexOf(cursor) + 1;
            part += `:nth-of-type(${index})`;
          }
        }
        parts.unshift(part);
        const cursorId = cursor.getAttribute("id");
        if (cursorId && !isProbablyDynamicId2(cursorId)) {
          parts[0] = `#${CSS.escape(cursorId)}`;
          break;
        }
        const testId = cursor.getAttribute("data-testid");
        if (testId) {
          parts[0] = `[data-testid="${CSS.escape(testId)}"]`;
          break;
        }
        cursor = cursor.parentElement;
      }
      return parts.join(" > ");
    }
    deduplicate(selectors) {
      const seen = /* @__PURE__ */ new Set();
      return selectors.filter((selector) => {
        const key = `${selector.type}:${selector.value}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
  };
  function createStableClassSelector(element) {
    const classNames = Array.from(element.classList).filter(isStableClassName).slice(0, 3);
    return classNames.length ? `.${classNames.map((className) => CSS.escape(className)).join(".")}` : "";
  }
  function isStableClassName(className) {
    if (!className) return false;
    if (/^(is|has)-/.test(className)) return false;
    if (/^(sm|md|lg|xl|2xl):/.test(className)) return false;
    if (/^(w|h|min-w|min-h|max-w|max-h|m|mx|my|mt|mr|mb|ml|p|px|py|pt|pr|pb|pl)-/.test(className)) {
      return false;
    }
    if (/^(text|bg|border|rounded|shadow|flex|grid|block|hidden|inline|items|justify|gap)-/.test(className)) {
      return false;
    }
    return true;
  }
  function isProbablyDynamicId2(id) {
    return /^(el-id|radix-|headlessui-|react-aria|mui-|:r)[-_:\d]/i.test(id);
  }

  // src/content/controller.ts
  var ContentController = class {
    mode = "idle";
    script = createEmptySansScript({
      baseUrl: window.location.origin,
      viewport: { width: window.innerWidth, height: window.innerHeight }
    });
    playback = { status: "idle" };
    selectorEngine = new SelectorEngine();
    networkMonitor = new NetworkMonitor();
    debugOverlay = new DebugOverlay();
    playbackEngine = new PlaybackEngine(
      this.selectorEngine,
      this.networkMonitor,
      this.debugOverlay,
      (progress) => this.handlePlaybackProgress(progress)
    );
    recorder = new SansRecorder(this.selectorEngine, this.networkMonitor, {
      getScript: () => this.script,
      setScript: (script) => {
        this.script = script;
      },
      getMode: () => this.mode,
      setMode: (mode) => this.setMode(mode),
      onStepRecorded: (step) => this.broadcastStep(step)
    });
    install() {
      this.networkMonitor.install();
      this.debugOverlay.install();
      this.recorder.install();
      chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
        if (!isSidePanelCommand(message)) {
          return false;
        }
        this.handleCommand(message).then((data) => sendResponse({ ok: true, data })).catch((error) => sendResponse({ ok: false, error: toErrorMessage(error) }));
        return true;
      });
      this.broadcastState();
    }
    async handleCommand(command) {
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
            viewport: { width: window.innerWidth, height: window.innerHeight }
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
            this.script.steps.map(
              (step) => step.step_id === command.stepId ? {
                ...step,
                options: {
                  ...step.options,
                  screenshot: command.screenshot
                }
              } : step
            )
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
                  wait_strategy: { mode: "none" }
                };
              }
              return {
                ...step,
                wait_strategy: {
                  mode: "timeout",
                  timeout: command.waitMs
                }
              };
            })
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
          throw new Error(`\u672A\u77E5\u547D\u4EE4\uFF1A${command.type}`);
      }
    }
    setMode(mode) {
      this.mode = mode;
      this.debugOverlay.setAssertCursor(mode === "asserting");
    }
    handlePlaybackProgress(progress) {
      if (progress.status === "started") {
        this.playback = { status: "running" };
      } else if (progress.status === "step:start") {
        this.playback = { status: "running", currentStepId: progress.step.step_id };
      } else if (progress.status === "step:error") {
        this.playback = {
          status: "failed",
          currentStepId: progress.step.step_id,
          error: progress.error
        };
      } else if (progress.status === "finished") {
        this.playback = { status: "passed" };
      }
      const message = {
        type: "SANS_PLAYBACK_PROGRESS",
        status: progress.status,
        state: this.state(),
        ..."step" in progress ? { stepId: progress.step.step_id } : {},
        ..."index" in progress ? { index: progress.index } : {},
        ..."total" in progress ? { total: progress.total } : {},
        ..."error" in progress ? { error: progress.error } : {}
      };
      chrome.runtime.sendMessage(message).catch(() => void 0);
    }
    broadcastStep(step) {
      const message = {
        type: "SANS_STEP_RECORDED",
        step,
        state: this.state()
      };
      chrome.runtime.sendMessage(message).catch(() => void 0);
    }
    broadcastState() {
      const message = {
        type: "SANS_STATE",
        state: this.state()
      };
      chrome.runtime.sendMessage(message).catch(() => void 0);
    }
    state() {
      return {
        mode: this.mode,
        script: this.script,
        playback: this.playback
      };
    }
  };
  function isSidePanelCommand(message) {
    return message.type === "SANS_GET_STATE" || message.type === "SANS_SET_MODE" || message.type === "SANS_CLEAR" || message.type === "SANS_PLAYBACK" || message.type === "SANS_IMPORT" || message.type === "SANS_MARK_SCREENSHOT" || message.type === "SANS_SET_STEP_WAIT";
  }

  // src/content/index.ts
  if (!window.__SANS_RECORDER_CONTENT_INSTALLED__) {
    window.__SANS_RECORDER_CONTENT_INSTALLED__ = true;
    const controller = new ContentController();
    controller.install();
  }
})();
//# sourceMappingURL=content.js.map
