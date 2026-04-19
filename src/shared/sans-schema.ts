import {
  SANS_PROTOCOL,
  type AssertionType,
  type SansAction,
  type SansScript,
  type SansStep,
  type SelectorCandidate,
  type WaitStrategy,
  type WaitStrategyMode,
} from "./sans-types";

const ACTIONS = new Set<SansAction>([
  "navigate",
  "refresh",
  "back",
  "click",
  "input",
  "select",
  "hover",
  "key_press",
  "upload",
  "extract",
  "scroll_to",
  "assert",
]);

const WAIT_MODES = new Set<WaitStrategyMode>(["network_idle", "element_visible", "timeout", "none"]);

const ASSERTION_TYPES = new Set<AssertionType>([
  "url_match",
  "text_contains",
  "element_visible",
  "value_equals",
]);

type JsonRecord = Record<string, unknown>;

/**
 * 极轻量 Schema 校验器。
 *
 * 这里没有引入 Ajv 等运行时依赖，原因是扩展内容脚本会注入到任意页面，
 * 运行时代码越小、依赖越少，越容易排查 CSP 和隔离世界问题。
 */
export function validateSansScript(value: unknown): SansScript {
  const root = expectRecord(value, "root");

  if (root.protocol !== SANS_PROTOCOL) {
    throw new Error(`protocol 必须为 ${SANS_PROTOCOL}`);
  }

  const metadata = expectRecord(root.metadata, "metadata");
  const config = expectRecord(root.config, "config");
  const viewport = expectRecord(config.viewport, "config.viewport");
  const steps = expectArray(root.steps, "steps");

  if (!isNonEmptyString(metadata.case_id)) throw new Error("metadata.case_id 必须是非空字符串");
  if (!isNonEmptyString(metadata.name)) throw new Error("metadata.name 必须是非空字符串");
  if (metadata.description !== undefined && typeof metadata.description !== "string") {
    throw new Error("metadata.description 必须是字符串");
  }
  if (typeof metadata.version !== "number") throw new Error("metadata.version 必须是数字");

  if (!isNonEmptyString(config.baseUrl)) throw new Error("config.baseUrl 必须是非空字符串");
  if (typeof viewport.width !== "number") throw new Error("config.viewport.width 必须是数字");
  if (typeof viewport.height !== "number") throw new Error("config.viewport.height 必须是数字");
  if (typeof config.default_timeout !== "number") throw new Error("config.default_timeout 必须是数字");

  steps.forEach((step, index) => validateSansStep(step, `steps[${index}]`));

  return value as SansScript;
}

export function validateSansStep(value: unknown, path = "step"): SansStep {
  const step = expectRecord(value, path);

  if (!isNonEmptyString(step.step_id)) throw new Error(`${path}.step_id 必须是非空字符串`);
  if (!ACTIONS.has(step.action as SansAction)) throw new Error(`${path}.action 不在 SANS 动作库中`);

  if (step.selectors !== undefined) {
    validateSelectors(step.selectors, `${path}.selectors`);
  }

  if (step.params !== undefined) {
    expectRecord(step.params, `${path}.params`);
  }

  if (step.wait_strategy !== undefined) {
    validateWaitStrategy(step.wait_strategy, `${path}.wait_strategy`);
  }

  if (step.options !== undefined) {
    const options = expectRecord(step.options, `${path}.options`);
    if (options.screenshot !== undefined && typeof options.screenshot !== "boolean") {
      throw new Error(`${path}.options.screenshot 必须是布尔值`);
    }
    if (
      options.failure_policy !== undefined &&
      options.failure_policy !== "stop" &&
      options.failure_policy !== "continue"
    ) {
      throw new Error(`${path}.options.failure_policy 只能是 stop 或 continue`);
    }
  }

  if (step.assertion !== undefined) {
    const assertion = expectRecord(step.assertion, `${path}.assertion`);
    if (!ASSERTION_TYPES.has(assertion.type as AssertionType)) {
      throw new Error(`${path}.assertion.type 不在 SANS 断言库中`);
    }
    if (assertion.expected !== undefined && typeof assertion.expected !== "string") {
      throw new Error(`${path}.assertion.expected 必须是字符串`);
    }
    if (assertion.selectors !== undefined) {
      validateSelectors(assertion.selectors, `${path}.assertion.selectors`);
    }
  }

  return value as SansStep;
}

export function validateSelectors(value: unknown, path: string): SelectorCandidate[] {
  const selectors = expectArray(value, path);

  selectors.forEach((item, index) => {
    const selector = expectRecord(item, `${path}[${index}]`);
    if (
      selector.type !== "css" &&
      selector.type !== "id" &&
      selector.type !== "name" &&
      selector.type !== "data-testid"
    ) {
      throw new Error(`${path}[${index}].type 必须是 css/id/name/data-testid`);
    }
    if (!isNonEmptyString(selector.value)) {
      throw new Error(`${path}[${index}].value 必须是非空字符串`);
    }
  });

  return value as SelectorCandidate[];
}

export function validateWaitStrategy(value: unknown, path: string): WaitStrategy {
  const wait = expectRecord(value, path);

  if (!WAIT_MODES.has(wait.mode as WaitStrategyMode)) {
    throw new Error(`${path}.mode 必须是 network_idle/element_visible/timeout/none`);
  }

  if (wait.timeout !== undefined && typeof wait.timeout !== "number") {
    throw new Error(`${path}.timeout 必须是数字`);
  }

  if (wait.mode === "element_visible") {
    validateSelectors(wait.selectors, `${path}.selectors`);
  }

  return value as WaitStrategy;
}

export function parseSansJson(json: string): SansScript {
  try {
    return validateSansScript(JSON.parse(json));
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`JSON 解析失败：${error.message}`);
    }
    throw error;
  }
}

export function stringifySansJson(script: SansScript): string {
  validateSansScript(script);
  return `${JSON.stringify(script, null, 2)}\n`;
}

function expectRecord(value: unknown, path: string): JsonRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${path} 必须是对象`);
  }
  return value as JsonRecord;
}

function expectArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) {
    throw new Error(`${path} 必须是数组`);
  }
  return value;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
