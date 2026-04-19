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
 * - Content Script 默认运行在 isolated world，直接 patch window.fetch 只能影响隔离世界。
 * - 所以这里向页面主世界注入脚本，再通过 CustomEvent 把 pending 数同步回 content script。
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

function appendScriptWhenReady(script: HTMLScriptElement): void {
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
    { once: true },
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}
