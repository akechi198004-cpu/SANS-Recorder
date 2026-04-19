import type { RecorderMode, RecorderState, SansScript, SansStep } from "./sans-types";

/**
 * Runtime Message 协议。
 *
 * Chrome runtime message 没有类型系统保护，因此将所有消息集中定义在这里。
 * background、content、sidepanel 只能通过这些消息协作，避免字符串散落在各层。
 */

export type SidePanelCommand =
  | { type: "SANS_GET_STATE" }
  | { type: "SANS_SET_MODE"; mode: RecorderMode }
  | { type: "SANS_CLEAR" }
  | { type: "SANS_PLAYBACK"; script?: SansScript; env?: Record<string, string> }
  | { type: "SANS_IMPORT"; script: SansScript }
  | { type: "SANS_MARK_SCREENSHOT"; stepId: string; screenshot: boolean }
  | { type: "SANS_SET_STEP_WAIT"; stepId: string; waitMs: number | null };

export type ContentEvent =
  | { type: "SANS_STATE"; state: RecorderState }
  | { type: "SANS_STEP_RECORDED"; step: SansStep; state: RecorderState }
  | {
      type: "SANS_PLAYBACK_PROGRESS";
      status: "started" | "step:start" | "step:done" | "step:error" | "finished";
      stepId?: string;
      index?: number;
      total?: number;
      error?: string;
      state: RecorderState;
    };

export type SansRuntimeMessage = SidePanelCommand | ContentEvent;

export type RuntimeResponse<T = unknown> = {
  ok: boolean;
  data?: T;
  error?: string;
};

export function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
