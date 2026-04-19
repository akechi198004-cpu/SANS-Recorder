(() => {
  /*
   * 该脚本由 manifest 以 world: "MAIN" 注入页面主世界。
   * 目的：监控页面自身发起的 fetch/XHR，供 content script 判断 network_idle。
   * 不要在这里使用 chrome.* API；主世界脚本只通过 CustomEvent 与隔离世界通信。
   */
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
