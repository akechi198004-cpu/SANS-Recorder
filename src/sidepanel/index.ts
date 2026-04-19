import type { RuntimeResponse, SansRuntimeMessage, SidePanelCommand } from "../shared/messages";
import { parseSansJson, stringifySansJson } from "../shared/sans-schema";
import type { RecorderMode, RecorderState, SansScript, SansStep } from "../shared/sans-types";

/**
 * Side Panel 表现层。
 *
 * 职责：
 * - 只处理界面状态、用户点击、JSON 文本导入导出。
 * - 不直接监听页面 DOM，不直接生成步骤，业务动作全部发给 content script。
 */

const elements = {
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
  jsonBox: byId("jsonBox", HTMLTextAreaElement),
};

let currentState: RecorderState | null = null;

void init();

async function init(): Promise<void> {
  elements.envPwdInput.value = localStorage.getItem("SANS_ENV_PWD") ?? "";
  elements.defaultWaitInput.value = localStorage.getItem("SANS_DEFAULT_STEP_WAIT_MS") ?? "500";
  bindEvents();
  chrome.runtime.onMessage.addListener((message: SansRuntimeMessage) => {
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

function bindEvents(): void {
  const withError = (fn: () => Promise<void>) => async () => {
    try {
      await fn();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    }
  };

  elements.recordBtn.addEventListener("click", withError(async () => {
    const nextMode: RecorderMode = currentState?.mode === "recording" ? "idle" : "recording";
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
      ...(script ? { script } : {}),
      env: collectPlaybackEnv(),
    });
  }));

  elements.clearBtn.addEventListener("click", withError(async () => {
    if (!window.confirm("确定清空当前标签页已录制步骤？")) return;
    await sendCommand({ type: "SANS_CLEAR" });
    await refreshState();
  }));

  elements.exportBtn.addEventListener("click", withError(async () => {
    await saveMetadataToJsonState();
    if (!currentState) return;
    elements.jsonBox.value = stringifySansJson(currentState.script);
    setStatus("JSON 已导出并通过 SANS Schema 校验");
  }));

  elements.importBtn.addEventListener("click", withError(async () => {
    const script = parseSansJson(elements.jsonBox.value);
    await sendCommand({ type: "SANS_IMPORT", script });
    await refreshState();
    setStatus("JSON 已导入并通过 SANS Schema 校验");
  }));

  elements.caseNameInput.addEventListener("change", () => {
    void saveMetadataToJsonState();
  });

  elements.caseDescriptionInput.addEventListener("change", () => {
    void saveMetadataToJsonState();
  });

  elements.envPwdInput.addEventListener("input", () => {
    /*
     * 环境参数只存在 Side Panel 本地，不写入 SANS-JSON。
     * 这样导出的脚本仍然是脱敏的，回放时再临时注入真实值。
     */
    localStorage.setItem("SANS_ENV_PWD", elements.envPwdInput.value);
  });

  elements.defaultWaitInput.addEventListener("input", () => {
    localStorage.setItem("SANS_DEFAULT_STEP_WAIT_MS", normalizeWaitInput(elements.defaultWaitInput.value));
  });
}

async function refreshState(): Promise<void> {
  try {
    const state = await sendCommand<RecorderState>({ type: "SANS_GET_STATE" });
    render(state);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : String(error));
  }
}

function render(state: RecorderState): void {
  currentState = state;

  elements.recordBtn.dataset.active = String(state.mode === "recording");
  elements.assertBtn.dataset.active = String(state.mode === "asserting");
  elements.recordBtn.textContent = state.mode === "recording" ? "停止录制" : "开始录制";

  elements.caseNameInput.value = state.script.metadata.name;
  elements.caseDescriptionInput.value = state.script.metadata.description ?? "";
  elements.stepCount.textContent = String(state.script.steps.length);

  elements.stepsList.replaceChildren(...state.script.steps.map((step, index) => renderStepCard(step, index, state)));

  if (state.playback.status === "running") {
    setStatus(`回放中：${state.playback.currentStepId ?? ""}`);
  } else if (state.mode === "recording") {
    setStatus("录制中：页面操作会实时转换为 SANS Step");
  } else if (state.mode === "asserting") {
    setStatus("断言模式：点击页面元素生成断言步骤");
  } else if (state.playback.status === "failed") {
    setStatus(`回放失败：${state.playback.error ?? ""}`);
  } else if (state.playback.status === "passed") {
    setStatus("回放完成");
  } else {
    setStatus("已连接当前标签页");
  }
}

function renderStepCard(step: SansStep, index: number, state: RecorderState): HTMLElement {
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
  screenshotButton.textContent = step.options?.screenshot ? "取消截图标记" : "标记截图";
  screenshotButton.addEventListener("click", async () => {
    await sendCommand({
      type: "SANS_MARK_SCREENSHOT",
      stepId: step.step_id,
      screenshot: !step.options?.screenshot,
    });
    await refreshState();
  });

  const waitEditor = document.createElement("label");
  waitEditor.className = "step-wait";
  waitEditor.textContent = "等待";

  const waitInput = document.createElement("input");
  waitInput.type = "number";
  waitInput.min = "0";
  waitInput.step = "100";
  waitInput.placeholder = "默认";
  waitInput.value = step.wait_strategy?.mode === "timeout" ? String(step.wait_strategy.timeout ?? 0) : "";
  waitInput.title = "留空使用默认步骤间等待；0 表示不等待；大于 0 会写入该步骤 wait_strategy.timeout。";
  waitInput.addEventListener("change", async () => {
    await sendCommand({
      type: "SANS_SET_STEP_WAIT",
      stepId: step.step_id,
      waitMs: parseStepWaitInput(waitInput.value),
    });
    await refreshState();
  });

  waitEditor.append(waitInput);
  actions.append(screenshotButton, waitEditor);
  item.append(title, meta, actions);

  return item;
}

function createStepSummary(step: SansStep): string {
  const selector = step.selectors?.[0];
  const wait = formatWaitStrategy(step);
  const screenshot = step.options?.screenshot ? "，截图：true" : "";
  const assertion = step.assertion ? `，断言：${step.assertion.type}` : "";

  return `选择器：${selector ? `${selector.type}=${selector.value}` : "无"}，等待：${wait}${screenshot}${assertion}`;
}

function formatWaitStrategy(step: SansStep): string {
  if (!step.wait_strategy) return "默认";

  if (step.wait_strategy.mode === "timeout") {
    return `timeout ${step.wait_strategy.timeout ?? 0}ms`;
  }

  if (step.wait_strategy.mode === "network_idle") {
    return `network_idle ${step.wait_strategy.timeout ?? "默认"}ms`;
  }

  if (step.wait_strategy.mode === "element_visible") {
    return `element_visible ${step.wait_strategy.timeout ?? "默认"}ms`;
  }

  return "none";
}

function renderPlaybackStatus(message: Extract<SansRuntimeMessage, { type: "SANS_PLAYBACK_PROGRESS" }>): void {
  if (message.status === "step:error") {
    setStatus(`步骤 ${message.stepId ?? ""} 失败：${message.error ?? ""}`);
  }
}

function collectPlaybackEnv(): Record<string, string> {
  return {
    ENV_PWD: elements.envPwdInput.value,
    SANS_DEFAULT_STEP_WAIT_MS: normalizeWaitInput(elements.defaultWaitInput.value),
  };
}

function parseStepWaitInput(value: string): number | null {
  if (value.trim() === "") return null;

  const waitMs = Number.parseInt(value, 10);
  if (!Number.isFinite(waitMs) || waitMs < 0) return null;

  return waitMs;
}

function normalizeWaitInput(value: string): string {
  const waitMs = Number.parseInt(value, 10);
  if (!Number.isFinite(waitMs) || waitMs < 0) return "0";

  return String(waitMs);
}

async function saveMetadataToJsonState(): Promise<void> {
  if (!currentState) return;

  const nextScript: SansScript = {
    ...currentState.script,
    metadata: {
      ...currentState.script.metadata,
      name: elements.caseNameInput.value.trim() || "Untitled SANS Case",
      description: elements.caseDescriptionInput.value,
    },
  };

  currentState = {
    ...currentState,
    script: nextScript,
  };

  await sendCommand({ type: "SANS_IMPORT", script: nextScript });
}

async function sendCommand<T>(command: SidePanelCommand): Promise<T> {
  const response = (await chrome.runtime.sendMessage(command)) as RuntimeResponse<T>;
  if (!response?.ok) throw new Error(response?.error ?? "扩展消息调用失败");
  return response.data as T;
}

function setStatus(text: string): void {
  elements.statusText.textContent = text;
}

function byId<T extends HTMLElement>(id: string, ctor: { new (): T }): T {
  const element = document.getElementById(id);
  if (!(element instanceof ctor)) {
    throw new Error(`Side Panel 缺少元素 #${id}`);
  }
  return element;
}
