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
  stepsList: byId("stepsList", HTMLOListElement),
  stepCount: byId("stepCount", HTMLElement),
  jsonBox: byId("jsonBox", HTMLTextAreaElement),
};

let currentState: RecorderState | null = null;

void init();

async function init(): Promise<void> {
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
  elements.recordBtn.addEventListener("click", async () => {
    const nextMode: RecorderMode = currentState?.mode === "recording" ? "idle" : "recording";
    await sendCommand({ type: "SANS_SET_MODE", mode: nextMode });
    await refreshState();
  });

  elements.assertBtn.addEventListener("click", async () => {
    await sendCommand({ type: "SANS_SET_MODE", mode: "asserting" });
    await refreshState();
  });

  elements.playBtn.addEventListener("click", async () => {
    await saveMetadataToJsonState();
    const script = currentState?.script;
    await sendCommand({ type: "SANS_PLAYBACK", ...(script ? { script } : {}) });
  });

  elements.clearBtn.addEventListener("click", async () => {
    if (!window.confirm("确定清空当前标签页已录制步骤？")) return;
    await sendCommand({ type: "SANS_CLEAR" });
    await refreshState();
  });

  elements.exportBtn.addEventListener("click", async () => {
    await saveMetadataToJsonState();
    if (!currentState) return;
    elements.jsonBox.value = stringifySansJson(currentState.script);
    setStatus("JSON 已导出并通过 SANS Schema 校验");
  });

  elements.importBtn.addEventListener("click", async () => {
    const script = parseSansJson(elements.jsonBox.value);
    await sendCommand({ type: "SANS_IMPORT", script });
    await refreshState();
    setStatus("JSON 已导入并通过 SANS Schema 校验");
  });

  elements.caseNameInput.addEventListener("change", () => {
    void saveMetadataToJsonState();
  });

  elements.caseDescriptionInput.addEventListener("change", () => {
    void saveMetadataToJsonState();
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

  actions.append(screenshotButton);
  item.append(title, meta, actions);

  return item;
}

function createStepSummary(step: SansStep): string {
  const selector = step.selectors?.[0];
  const wait = step.wait_strategy?.mode ?? "none";
  const screenshot = step.options?.screenshot ? "，截图：true" : "";
  const assertion = step.assertion ? `，断言：${step.assertion.type}` : "";

  return `选择器：${selector ? `${selector.type}=${selector.value}` : "无"}，等待：${wait}${screenshot}${assertion}`;
}

function renderPlaybackStatus(message: Extract<SansRuntimeMessage, { type: "SANS_PLAYBACK_PROGRESS" }>): void {
  if (message.status === "step:error") {
    setStatus(`步骤 ${message.stepId ?? ""} 失败：${message.error ?? ""}`);
  }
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
