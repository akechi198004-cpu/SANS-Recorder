/**
 * 网络异步请求监控。
 *
 * 录制用途：
 * - 用户点击或输入后，如果页面出现 fetch/XHR，则给步骤追加 wait_strategy.network_idle。
 *
 * 回放用途：
 * - 执行 wait_strategy.network_idle 时，等待当前页面请求数量归零并持续安静一小段时间。
 *
 * 技术说明：
 * - `public/network-probe.js` 通过 manifest 的 `world: "MAIN"` 运行在页面主世界。
 * - 本类只监听主世界探针派发的 CustomEvent，避免在 content script 中插入 inline script。
 * - 这样可以绕开页面 CSP 对 inline script 的限制，也不会在 document_start 早期挂载失败。
 */
export class NetworkMonitor {
  private pendingCount = 0;
  private lastActiveAt = 0;
  private installed = false;

  install(): void {
    if (this.installed) return;
    this.installed = true;

    window.addEventListener("sans:network-count", (event) => {
      const detail = (event as CustomEvent<{ pending: number }>).detail;
      this.pendingCount = Math.max(0, Number(detail?.pending ?? 0));
      this.lastActiveAt = Date.now();
    });
  }

  snapshot(): { pending: number; lastActiveAt: number } {
    return {
      pending: this.pendingCount,
      lastActiveAt: this.lastActiveAt,
    };
  }

  async waitForIdle(timeout: number, quietMs = 500): Promise<void> {
    const startedAt = Date.now();
    let idleStartedAt = this.pendingCount === 0 ? Date.now() : 0;

    while (Date.now() - startedAt <= timeout) {
      if (this.pendingCount === 0) {
        if (idleStartedAt === 0) idleStartedAt = Date.now();
        if (Date.now() - idleStartedAt >= quietMs) return;
      } else {
        idleStartedAt = 0;
      }

      await sleep(100);
    }

    throw new Error("network_idle 等待超时");
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}
