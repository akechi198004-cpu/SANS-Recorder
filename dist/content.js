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
      const script = document.createElement("script");
      script.textContent = `
      (() => {
        if (window.__SANS_NETWORK_PROBE_INSTALLED__) return;
        window.__SANS_NETWORK_PROBE_INSTALLED__ = true;

        let pending = 0;
        const publish = () => {
          window.dispatchEvent(new CustomEvent("sans:network-count", { detail: { pending } }));
        };
        const inc = () => {
          pending += 1;
          publish();
        };
        const dec = () => {
          pending = Math.max(0, pending - 1);
          publish();
        };

        const rawFetch = window.fetch;
        if (typeof rawFetch === "function") {
          window.fetch = async (...args) => {
            inc();
            try {
              return await rawFetch.apply(window, args);
            } finally {
              dec();
            }
          };
        }

        const rawOpen = XMLHttpRequest.prototype.open;
        const rawSend = XMLHttpRequest.prototype.send;

        XMLHttpRequest.prototype.open = function (...args) {
          this.__SANS_TRACKED__ = false;
          return rawOpen.apply(this, args);
        };

        XMLHttpRequest.prototype.send = function (...args) {
          if (!this.__SANS_TRACKED__) {
            this.__SANS_TRACKED__ = true;
            inc();
            this.addEventListener("loadend", dec, { once: true });
          }
          return rawSend.apply(this, args);
        };
      })();
    `;
      appendScriptWhenReady(script);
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
  function appendScriptWhenReady(script) {
    const target = document.documentElement || document.head || document.body;
    if (target) {
      target.appendChild(script);
      script.remove();
      return;
    }
    document.addEventListener(
      "DOMContentLoaded",
      () => {
        (document.documentElement || document.head || document.body)?.appendChild(script);
        script.remove();
      },
      { once: true }
    );
  }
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
    async run(script) {
      validateSansScript(script);
      this.stopped = false;
      const total = script.steps.length;
      this.onProgress({ status: "started", total });
      for (let index = 0; index < script.steps.length; index++) {
        if (this.stopped) break;
        const step = script.steps[index];
        if (!step) continue;
        this.onProgress({ status: "step:start", step, index, total });
        try {
          await this.executeStep(step, script);
          if (step.assertion) {
            await this.assert(step.assertion);
          }
          await this.wait(step.wait_strategy, script.config.default_timeout);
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
    async executeStep(step, script) {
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
          const element = await this.requiredElement(step);
          await this.focusTarget(element);
          dispatchClickSequence(element, {
            button: step.params?.button === "right" ? "right" : "left",
            clickCount: asNumber(step.params?.click_count) ?? 1
          });
          return;
        }
        case "input": {
          const element = await this.requiredElement(step);
          if (!(element instanceof HTMLInputElement) && !(element instanceof HTMLTextAreaElement)) {
            throw new Error(`${step.step_id}: input \u76EE\u6807\u4E0D\u662F\u8F93\u5165\u5143\u7D20`);
          }
          await this.focusTarget(element);
          const value = asString(step.params?.value) ?? "";
          const clearFirst = step.params?.clear_first !== false;
          setNativeInputValue(element, clearFirst ? value : `${element.value}${value}`);
          dispatchInputCommitEvents(element);
          return;
        }
        case "select": {
          const element = await this.requiredElement(step);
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
          const element = await this.requiredElement(step);
          await this.focusTarget(element);
          dispatchHoverSequence(element);
          return;
        }
        case "key_press": {
          const key = asString(step.params?.key);
          if (!key) throw new Error(`${step.step_id}: key_press \u7F3A\u5C11 params.key`);
          const target = step.selectors?.length ? await this.requiredElement(step) : document.activeElement ?? document.body;
          await this.focusTarget(target);
          dispatchKeySequence(target, key);
          return;
        }
        case "upload": {
          const element = await this.requiredElement(step);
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
    async wait(strategy, defaultTimeout) {
      const waitStrategy = strategy ?? { mode: "none" };
      const timeout = waitStrategy.timeout ?? defaultTimeout;
      switch (waitStrategy.mode) {
        case "none":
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
    async requiredElement(step) {
      const element = this.selectorEngine.query(step.selectors ?? []);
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
        const element = this.selectorEngine.query(selectors);
        if (element && isVisible(element)) {
          await this.debugOverlay.flash(element);
          return;
        }
        await sleep3(100);
      }
      throw new Error("element_visible \u7B49\u5F85\u8D85\u65F6");
    }
  };
  function readElementValue(element, attr) {
    if (attr === "innerText" && element instanceof HTMLElement) return element.innerText;
    if (attr === "textContent") return element.textContent ?? "";
    if (attr === "value" && "value" in element) return String(element.value);
    return element.getAttribute(attr) ?? "";
  }
  function isVisible(element) {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) !== 0;
  }
  function asString(value) {
    return typeof value === "string" ? value : void 0;
  }
  function asNumber(value) {
    return typeof value === "number" ? value : void 0;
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
    disposed = false;
    install() {
      document.addEventListener("click", this.onClick, true);
      document.addEventListener("input", this.onInput, true);
      document.addEventListener("change", this.onChange, true);
      document.addEventListener("submit", this.onSubmit, true);
    }
    dispose() {
      if (this.disposed) return;
      this.disposed = true;
      document.removeEventListener("click", this.onClick, true);
      document.removeEventListener("input", this.onInput, true);
      document.removeEventListener("change", this.onChange, true);
      document.removeEventListener("submit", this.onSubmit, true);
    }
    onClick = (event) => {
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
          click_count: event.detail || 1
        },
        options: { screenshot: false, failure_policy: "stop" }
      }));
    };
    onInput = (event) => {
      if (this.options.getMode() !== "recording") return;
      const target = event.target;
      if (!(target instanceof HTMLInputElement) && !(target instanceof HTMLTextAreaElement)) return;
      if (target instanceof HTMLInputElement && target.type === "file") return;
      const previous = this.inputDebounce.get(target);
      if (previous) window.clearTimeout(previous);
      const timer = window.setTimeout(() => {
        const value = target instanceof HTMLInputElement && target.type === "password" ? "{{ENV_PWD}}" : target.value;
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
      }, 300);
      this.inputDebounce.set(target, timer);
    };
    onChange = (event) => {
      if (this.options.getMode() !== "recording") return;
      const target = event.target;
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
      if (target instanceof HTMLInputElement && (target.type === "checkbox" || target.type === "radio")) {
        this.recordAfterNetworkObservation(() => ({
          step_id: createStepId("click"),
          action: "click",
          selectors: this.selectorEngine.createCandidates(target),
          params: {
            button: "left",
            click_count: 1,
            checked: target.checked
          },
          options: { screenshot: false, failure_policy: "stop" }
        }));
      }
    };
    onSubmit = (event) => {
      if (this.options.getMode() !== "recording") return;
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      this.recordAfterNetworkObservation(() => ({
        step_id: createStepId("submit"),
        action: "key_press",
        selectors: this.selectorEngine.createCandidates(form),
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
        if (networkChanged) {
          step.wait_strategy = createNetworkIdleWait();
        } else {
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
  function isExtensionInjectedNode(element) {
    return Boolean(element.closest("[data-sans-recorder-ui='true']"));
  }

  // src/content/selector-engine.ts
  var SelectorEngine = class {
    createCandidates(element) {
      const candidates = [];
      const id = element.getAttribute("id");
      if (id) {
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
        if (cursor.id || cursor.getAttribute("data-testid")) break;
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
        case "SANS_PLAYBACK": {
          const script = command.script ? validateSansScript(command.script) : this.script;
          this.script = script;
          this.setMode("idle");
          await this.playbackEngine.run(script);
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
    return message.type === "SANS_GET_STATE" || message.type === "SANS_SET_MODE" || message.type === "SANS_CLEAR" || message.type === "SANS_PLAYBACK" || message.type === "SANS_IMPORT" || message.type === "SANS_MARK_SCREENSHOT";
  }

  // src/content/index.ts
  if (!window.__SANS_RECORDER_CONTENT_INSTALLED__) {
    window.__SANS_RECORDER_CONTENT_INSTALLED__ = true;
    const controller = new ContentController();
    controller.install();
  }
})();
//# sourceMappingURL=content.js.map
