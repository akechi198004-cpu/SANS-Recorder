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
  function parseSansJson(json) {
    try {
      return validateSansScript(JSON.parse(json));
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error(`JSON \u89E3\u6790\u5931\u8D25\uFF1A${error.message}`);
      }
      throw error;
    }
  }
  function stringifySansJson(script) {
    validateSansScript(script);
    return `${JSON.stringify(script, null, 2)}
`;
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

  // src/sidepanel/index.ts
  var elements = {
    statusText: byId("statusText", HTMLElement),
    recordBtn: byId("recordBtn", HTMLButtonElement),
    assertBtn: byId("assertBtn", HTMLButtonElement),
    playBtn: byId("playBtn", HTMLButtonElement),
    clearBtn: byId("clearBtn", HTMLButtonElement),
    exportBtn: byId("exportBtn", HTMLButtonElement),
    importBtn: byId("importBtn", HTMLButtonElement),
    caseNameInput: byId("caseNameInput", HTMLInputElement),
    caseDescriptionInput: byId("caseDescriptionInput", HTMLTextAreaElement),
    envPwdInput: byId("envPwdInput", HTMLInputElement),
    defaultWaitInput: byId("defaultWaitInput", HTMLInputElement),
    stepsList: byId("stepsList", HTMLOListElement),
    stepCount: byId("stepCount", HTMLElement),
    jsonBox: byId("jsonBox", HTMLTextAreaElement)
  };
  var currentState = null;
  void init();
  async function init() {
    elements.envPwdInput.value = localStorage.getItem("SANS_ENV_PWD") ?? "";
    elements.defaultWaitInput.value = localStorage.getItem("SANS_DEFAULT_STEP_WAIT_MS") ?? "500";
    bindEvents();
    chrome.runtime.onMessage.addListener((message) => {
      if (message.type === "SANS_STATE" || message.type === "SANS_STEP_RECORDED") {
        render(message.state);
      }
      if (message.type === "SANS_PLAYBACK_PROGRESS") {
        render(message.state);
        renderPlaybackStatus(message);
      }
    });
    await refreshState();
  }
  function bindEvents() {
    const withError = (fn) => async () => {
      try {
        await fn();
      } catch (error) {
        setStatus(error instanceof Error ? error.message : String(error));
      }
    };
    elements.recordBtn.addEventListener("click", withError(async () => {
      const nextMode = currentState?.mode === "recording" ? "idle" : "recording";
      await sendCommand({ type: "SANS_SET_MODE", mode: nextMode });
      await refreshState();
    }));
    elements.assertBtn.addEventListener("click", withError(async () => {
      await sendCommand({ type: "SANS_SET_MODE", mode: "asserting" });
      await refreshState();
    }));
    elements.playBtn.addEventListener("click", withError(async () => {
      await saveMetadataToJsonState();
      const script = currentState?.script;
      await sendCommand({
        type: "SANS_PLAYBACK",
        ...script ? { script } : {},
        env: collectPlaybackEnv()
      });
    }));
    elements.clearBtn.addEventListener("click", withError(async () => {
      if (!window.confirm("\u786E\u5B9A\u6E05\u7A7A\u5F53\u524D\u6807\u7B7E\u9875\u5DF2\u5F55\u5236\u6B65\u9AA4\uFF1F")) return;
      await sendCommand({ type: "SANS_CLEAR" });
      await refreshState();
    }));
    elements.exportBtn.addEventListener("click", withError(async () => {
      await saveMetadataToJsonState();
      if (!currentState) return;
      elements.jsonBox.value = stringifySansJson(currentState.script);
      setStatus("JSON \u5DF2\u5BFC\u51FA\u5E76\u901A\u8FC7 SANS Schema \u6821\u9A8C");
    }));
    elements.importBtn.addEventListener("click", withError(async () => {
      const script = parseSansJson(elements.jsonBox.value);
      await sendCommand({ type: "SANS_IMPORT", script });
      await refreshState();
      setStatus("JSON \u5DF2\u5BFC\u5165\u5E76\u901A\u8FC7 SANS Schema \u6821\u9A8C");
    }));
    elements.caseNameInput.addEventListener("change", () => {
      void saveMetadataToJsonState();
    });
    elements.caseDescriptionInput.addEventListener("change", () => {
      void saveMetadataToJsonState();
    });
    elements.envPwdInput.addEventListener("input", () => {
      localStorage.setItem("SANS_ENV_PWD", elements.envPwdInput.value);
    });
    elements.defaultWaitInput.addEventListener("input", () => {
      localStorage.setItem("SANS_DEFAULT_STEP_WAIT_MS", normalizeWaitInput(elements.defaultWaitInput.value));
    });
  }
  async function refreshState() {
    try {
      const state = await sendCommand({ type: "SANS_GET_STATE" });
      render(state);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    }
  }
  function render(state) {
    currentState = state;
    elements.recordBtn.dataset.active = String(state.mode === "recording");
    elements.assertBtn.dataset.active = String(state.mode === "asserting");
    elements.recordBtn.textContent = state.mode === "recording" ? "\u505C\u6B62\u5F55\u5236" : "\u5F00\u59CB\u5F55\u5236";
    elements.caseNameInput.value = state.script.metadata.name;
    elements.caseDescriptionInput.value = state.script.metadata.description ?? "";
    elements.stepCount.textContent = String(state.script.steps.length);
    elements.stepsList.replaceChildren(...state.script.steps.map((step, index) => renderStepCard(step, index, state)));
    if (state.playback.status === "running") {
      setStatus(`\u56DE\u653E\u4E2D\uFF1A${state.playback.currentStepId ?? ""}`);
    } else if (state.mode === "recording") {
      setStatus("\u5F55\u5236\u4E2D\uFF1A\u9875\u9762\u64CD\u4F5C\u4F1A\u5B9E\u65F6\u8F6C\u6362\u4E3A SANS Step");
    } else if (state.mode === "asserting") {
      setStatus("\u65AD\u8A00\u6A21\u5F0F\uFF1A\u70B9\u51FB\u9875\u9762\u5143\u7D20\u751F\u6210\u65AD\u8A00\u6B65\u9AA4");
    } else if (state.playback.status === "failed") {
      setStatus(`\u56DE\u653E\u5931\u8D25\uFF1A${state.playback.error ?? ""}`);
    } else if (state.playback.status === "passed") {
      setStatus("\u56DE\u653E\u5B8C\u6210");
    } else {
      setStatus("\u5DF2\u8FDE\u63A5\u5F53\u524D\u6807\u7B7E\u9875");
    }
  }
  function renderStepCard(step, index, state) {
    const item = document.createElement("li");
    item.className = "step-card";
    if (state.playback.currentStepId === step.step_id && state.playback.status === "running") {
      item.dataset.state = "running";
    }
    if (state.playback.currentStepId === step.step_id && state.playback.status === "failed") {
      item.dataset.state = "failed";
    }
    const title = document.createElement("div");
    title.className = "step-title";
    const actionLabel = document.createElement("span");
    actionLabel.textContent = `${index + 1}. ${step.action}`;
    const stepIdLabel = document.createElement("span");
    stepIdLabel.textContent = step.step_id;
    title.append(actionLabel, stepIdLabel);
    const meta = document.createElement("div");
    meta.className = "step-meta";
    meta.textContent = createStepSummary(step);
    const actions = document.createElement("div");
    actions.className = "step-actions";
    const screenshotButton = document.createElement("button");
    screenshotButton.type = "button";
    screenshotButton.textContent = step.options?.screenshot ? "\u53D6\u6D88\u622A\u56FE\u6807\u8BB0" : "\u6807\u8BB0\u622A\u56FE";
    screenshotButton.addEventListener("click", async () => {
      await sendCommand({
        type: "SANS_MARK_SCREENSHOT",
        stepId: step.step_id,
        screenshot: !step.options?.screenshot
      });
      await refreshState();
    });
    const waitEditor = document.createElement("label");
    waitEditor.className = "step-wait";
    waitEditor.textContent = "\u7B49\u5F85";
    const waitInput = document.createElement("input");
    waitInput.type = "number";
    waitInput.min = "0";
    waitInput.step = "100";
    waitInput.placeholder = "\u9ED8\u8BA4";
    waitInput.value = step.wait_strategy?.mode === "timeout" ? String(step.wait_strategy.timeout ?? 0) : "";
    waitInput.title = "\u7559\u7A7A\u4F7F\u7528\u9ED8\u8BA4\u6B65\u9AA4\u95F4\u7B49\u5F85\uFF1B0 \u8868\u793A\u4E0D\u7B49\u5F85\uFF1B\u5927\u4E8E 0 \u4F1A\u5199\u5165\u8BE5\u6B65\u9AA4 wait_strategy.timeout\u3002";
    waitInput.addEventListener("change", async () => {
      await sendCommand({
        type: "SANS_SET_STEP_WAIT",
        stepId: step.step_id,
        waitMs: parseStepWaitInput(waitInput.value)
      });
      await refreshState();
    });
    waitEditor.append(waitInput);
    actions.append(screenshotButton, waitEditor);
    item.append(title, meta, actions);
    return item;
  }
  function createStepSummary(step) {
    const selector = step.selectors?.[0];
    const wait = formatWaitStrategy(step);
    const screenshot = step.options?.screenshot ? "\uFF0C\u622A\u56FE\uFF1Atrue" : "";
    const assertion = step.assertion ? `\uFF0C\u65AD\u8A00\uFF1A${step.assertion.type}` : "";
    return `\u9009\u62E9\u5668\uFF1A${selector ? `${selector.type}=${selector.value}` : "\u65E0"}\uFF0C\u7B49\u5F85\uFF1A${wait}${screenshot}${assertion}`;
  }
  function formatWaitStrategy(step) {
    if (!step.wait_strategy) return "\u9ED8\u8BA4";
    if (step.wait_strategy.mode === "timeout") {
      return `timeout ${step.wait_strategy.timeout ?? 0}ms`;
    }
    if (step.wait_strategy.mode === "network_idle") {
      return `network_idle ${step.wait_strategy.timeout ?? "\u9ED8\u8BA4"}ms`;
    }
    if (step.wait_strategy.mode === "element_visible") {
      return `element_visible ${step.wait_strategy.timeout ?? "\u9ED8\u8BA4"}ms`;
    }
    return "none";
  }
  function renderPlaybackStatus(message) {
    if (message.status === "step:error") {
      setStatus(`\u6B65\u9AA4 ${message.stepId ?? ""} \u5931\u8D25\uFF1A${message.error ?? ""}`);
    }
  }
  function collectPlaybackEnv() {
    return {
      ENV_PWD: elements.envPwdInput.value,
      SANS_DEFAULT_STEP_WAIT_MS: normalizeWaitInput(elements.defaultWaitInput.value)
    };
  }
  function parseStepWaitInput(value) {
    if (value.trim() === "") return null;
    const waitMs = Number.parseInt(value, 10);
    if (!Number.isFinite(waitMs) || waitMs < 0) return null;
    return waitMs;
  }
  function normalizeWaitInput(value) {
    const waitMs = Number.parseInt(value, 10);
    if (!Number.isFinite(waitMs) || waitMs < 0) return "0";
    return String(waitMs);
  }
  async function saveMetadataToJsonState() {
    if (!currentState) return;
    const nextScript = {
      ...currentState.script,
      metadata: {
        ...currentState.script.metadata,
        name: elements.caseNameInput.value.trim() || "Untitled SANS Case",
        description: elements.caseDescriptionInput.value
      }
    };
    currentState = {
      ...currentState,
      script: nextScript
    };
    await sendCommand({ type: "SANS_IMPORT", script: nextScript });
  }
  async function sendCommand(command) {
    const response = await chrome.runtime.sendMessage(command);
    if (!response?.ok) throw new Error(response?.error ?? "\u6269\u5C55\u6D88\u606F\u8C03\u7528\u5931\u8D25");
    return response.data;
  }
  function setStatus(text) {
    elements.statusText.textContent = text;
  }
  function byId(id, ctor) {
    const element = document.getElementById(id);
    if (!(element instanceof ctor)) {
      throw new Error(`Side Panel \u7F3A\u5C11\u5143\u7D20 #${id}`);
    }
    return element;
  }
})();
//# sourceMappingURL=sidepanel.js.map
