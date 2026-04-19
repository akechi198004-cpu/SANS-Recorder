import { ContentController } from "./controller";

declare global {
  interface Window {
    __SANS_RECORDER_CONTENT_INSTALLED__?: boolean;
  }
}

if (!window.__SANS_RECORDER_CONTENT_INSTALLED__) {
  window.__SANS_RECORDER_CONTENT_INSTALLED__ = true;

  const controller = new ContentController();
  controller.install();
}
