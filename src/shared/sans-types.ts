/**
 * SANS-JSON v1.0 的唯一 TypeScript 类型入口。
 *
 * 业务约束：
 * - 扩展内部所有数据都以这些类型为准，不在 UI、录制器、回放器中重复定义结构。
 * - 字段命名保持与 SANS-JSON.md 一致，避免导出时出现二次映射错误。
 */

export const SANS_PROTOCOL = "SANS-Framework-v1" as const;

export type SansProtocol = typeof SANS_PROTOCOL;

export type SelectorType = "css" | "id" | "name" | "data-testid";

export type SelectorCandidate = {
  /** 选择器类型，回放时会按数组顺序逐个尝试。 */
  type: SelectorType;
  /** 选择器原始值，例如 id 值、name 值或完整 css selector。 */
  value: string;
};

export type SansAction =
  | "navigate"
  | "refresh"
  | "back"
  | "click"
  | "input"
  | "select"
  | "hover"
  | "key_press"
  | "upload"
  | "extract"
  | "scroll_to"
  | "assert";

export type WaitStrategyMode = "network_idle" | "element_visible" | "timeout" | "none";

export type WaitStrategy = {
  /** 与 SANS-JSON.md 第 5 节保持一致。 */
  mode: WaitStrategyMode;
  /** 等待超时，单位毫秒。timeout/network_idle/element_visible 均可使用。 */
  timeout?: number;
  /** element_visible 模式需要等待的目标元素选择器。 */
  selectors?: SelectorCandidate[];
};

export type FailurePolicy = "stop" | "continue";

export type StepOptions = {
  /** 录制导出保留该标记；Dry-Run 回放阶段不会执行真实截图。 */
  screenshot?: boolean;
  /** 单步失败策略，默认 stop。 */
  failure_policy?: FailurePolicy;
};

export type AssertionType = "url_match" | "text_contains" | "element_visible" | "value_equals";

export type SansAssertion = {
  type: AssertionType;
  expected?: string;
  selectors?: SelectorCandidate[];
  /** value_equals 可读取 value，也可读取指定 attribute。 */
  attr?: string;
};

export type SansStep = {
  step_id: string;
  action: SansAction;
  selectors?: SelectorCandidate[];
  params?: Record<string, unknown>;
  wait_strategy?: WaitStrategy;
  options?: StepOptions;
  assertion?: SansAssertion;
};

export type SansMetadata = {
  case_id: string;
  name: string;
  description?: string;
  version: number;
};

export type SansConfig = {
  baseUrl: string;
  viewport: {
    width: number;
    height: number;
  };
  default_timeout: number;
};

export type SansScript = {
  protocol: SansProtocol;
  metadata: SansMetadata;
  config: SansConfig;
  steps: SansStep[];
};

export type PlaybackStatus = "idle" | "running" | "passed" | "failed";

export type RecorderMode = "idle" | "recording" | "asserting";

export type RecorderState = {
  mode: RecorderMode;
  script: SansScript;
  playback: {
    status: PlaybackStatus;
    currentStepId?: string;
    error?: string;
  };
};
