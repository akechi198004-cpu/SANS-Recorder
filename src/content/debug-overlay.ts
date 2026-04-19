/**
 * 视觉调试层。
 *
 * 回放时对当前步骤命中的元素做黄色闪烁，便于用户在页面上确认选择器定位是否正确。
 */
export class DebugOverlay {
  install(): void {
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

  async flash(element: Element): Promise<void> {
    this.install();
    element.classList.add("sans-debug-flash");
    await sleep(180);
    element.classList.remove("sans-debug-flash");
    await sleep(80);
  }

  setAssertCursor(enabled: boolean): void {
    this.install();
    document.documentElement.classList.toggle("sans-assert-cursor", enabled);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}
