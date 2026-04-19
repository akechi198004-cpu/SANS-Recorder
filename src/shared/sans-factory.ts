import { SANS_PROTOCOL, type SansScript, type SansStep } from "./sans-types";
import { validateSansScript, validateSansStep } from "./sans-schema";

/**
 * 创建一个符合 SANS-JSON.md 顶层结构的空脚本。
 *
 * Side Panel 初始化、清空录制、导入失败回退都会走这里，保证输出结构一致。
 */
export function createEmptySansScript(input: {
  caseName?: string;
  description?: string;
  baseUrl?: string;
  viewport?: { width: number; height: number };
  defaultTimeout?: number;
}): SansScript {
  const script: SansScript = {
    protocol: SANS_PROTOCOL,
    metadata: {
      case_id: createCaseId(),
      name: input.caseName?.trim() || "Untitled SANS Case",
      description: input.description ?? "",
      version: 1,
    },
    config: {
      baseUrl: input.baseUrl || location.origin,
      viewport: input.viewport ?? {
        width: window.innerWidth,
        height: window.innerHeight,
      },
      default_timeout: input.defaultTimeout ?? 10_000,
    },
    steps: [],
  };

  return validateSansScript(script);
}

export function appendStep(script: SansScript, step: SansStep): SansScript {
  validateSansStep(step);

  const next: SansScript = {
    ...script,
    steps: [...script.steps, step],
  };

  return validateSansScript(next);
}

export function replaceSteps(script: SansScript, steps: SansStep[]): SansScript {
  const next: SansScript = { ...script, steps };
  return validateSansScript(next);
}

export function createStepId(prefix = "s"): string {
  const now = new Date();
  const stamp = now.toISOString().replace(/[-:.TZ]/g, "");
  const entropy = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${stamp}_${entropy}`;
}

function createCaseId(): string {
  return `case_${new Date().toISOString().replace(/[-:.TZ]/g, "")}`;
}
