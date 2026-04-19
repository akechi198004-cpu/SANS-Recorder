// src/shared/messages.ts
function toErrorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/background/index.ts
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => void 0);
});
chrome.action.onClicked.addListener((tab) => {
  if (tab.id === void 0) return;
  chrome.sidePanel.open({ tabId: tab.id }).catch(() => void 0);
});
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!isSidePanelCommand(message)) {
    return false;
  }
  forwardToActiveTab(message).then((data) => sendResponse({ ok: true, data })).catch((error) => sendResponse({ ok: false, error: toErrorMessage(error) }));
  return true;
});
async function forwardToActiveTab(command) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error("\u672A\u627E\u5230\u5F53\u524D\u6D3B\u52A8\u6807\u7B7E\u9875");
  try {
    const response = await chrome.tabs.sendMessage(tab.id, command);
    if (!response?.ok) throw new Error(response?.error ?? "content script \u8FD4\u56DE\u5931\u8D25");
    return response.data;
  } catch (error) {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["network-probe.js"],
      world: "MAIN"
    });
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"]
    });
    const response = await chrome.tabs.sendMessage(tab.id, command);
    if (!response?.ok) throw new Error(response?.error ?? "content script \u8FD4\u56DE\u5931\u8D25");
    return response.data;
  }
}
function isSidePanelCommand(message) {
  return message.type === "SANS_GET_STATE" || message.type === "SANS_SET_MODE" || message.type === "SANS_CLEAR" || message.type === "SANS_PLAYBACK" || message.type === "SANS_IMPORT" || message.type === "SANS_MARK_SCREENSHOT" || message.type === "SANS_SET_STEP_WAIT";
}
//# sourceMappingURL=background.js.map
