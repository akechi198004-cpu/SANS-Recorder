import type { RuntimeResponse, SansRuntimeMessage, SidePanelCommand } from "../shared/messages";
import { toErrorMessage } from "../shared/messages";

/**
 * MV3 Background Service Worker。
 *
 * 职责：
 * - 打开 Side Panel。
 * - 接收 Side Panel 命令。
 * - 将命令转发给当前活动标签页的 content script。
 *
 * 注意：
 * - Background 不保存业务状态，状态归属当前页面 content script。
 * - 这样每个标签页都可以有独立录制上下文。
 */

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => undefined);
});

chrome.action.onClicked.addListener((tab) => {
  if (tab.id === undefined) return;
  chrome.sidePanel.open({ tabId: tab.id }).catch(() => undefined);
});

chrome.runtime.onMessage.addListener((message: SansRuntimeMessage, _sender, sendResponse) => {
  if (!isSidePanelCommand(message)) {
    return false;
  }

  forwardToActiveTab(message)
    .then((data) => sendResponse({ ok: true, data } satisfies RuntimeResponse))
    .catch((error) => sendResponse({ ok: false, error: toErrorMessage(error) } satisfies RuntimeResponse));

  return true;
});

async function forwardToActiveTab(command: SidePanelCommand): Promise<unknown> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error("未找到当前活动标签页");

  try {
    const response = (await chrome.tabs.sendMessage(tab.id, command)) as RuntimeResponse;
    if (!response?.ok) throw new Error(response?.error ?? "content script 返回失败");
    return response.data;
  } catch (error) {
    /*
     * 如果页面在扩展安装前已经打开，content script 可能尚未注入。
     * 尝试主动注入一次，再重发命令。
     */
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["network-probe.js"],
      world: "MAIN",
    });
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"],
    });

    const response = (await chrome.tabs.sendMessage(tab.id, command)) as RuntimeResponse;
    if (!response?.ok) throw new Error(response?.error ?? "content script 返回失败");
    return response.data;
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
