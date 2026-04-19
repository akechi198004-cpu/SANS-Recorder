import type { SelectorCandidate } from "../shared/sans-types";

/**
 * 选择器业务层。
 *
 * 录制时为同一个元素生成多个候选选择器，回放时按顺序尝试。
 * 这能降低页面样式变动导致回放失败的概率。
 */
export class SelectorEngine {
  createCandidates(element: Element): SelectorCandidate[] {
    const candidates: SelectorCandidate[] = [];

    const id = element.getAttribute("id");
    if (id && !isProbablyDynamicId(id)) {
      candidates.push({ type: "id", value: id });
      candidates.push({ type: "css", value: `#${CSS.escape(id)}` });
    }

    const name = element.getAttribute("name");
    if (name) {
      candidates.push({ type: "name", value: name });
      candidates.push({ type: "css", value: `${element.localName}[name="${CSS.escape(name)}"]` });
    }

    const testId = element.getAttribute("data-testid");
    if (testId) {
      candidates.push({ type: "data-testid", value: testId });
      candidates.push({
        type: "css",
        value: `[data-testid="${CSS.escape(testId)}"]`,
      });
    }

    const ariaLabel = element.getAttribute("aria-label");
    if (ariaLabel) {
      candidates.push({
        type: "css",
        value: `${element.localName}[aria-label="${CSS.escape(ariaLabel)}"]`,
      });
    }

    const title = element.getAttribute("title");
    if (title) {
      candidates.push({
        type: "css",
        value: `${element.localName}[title="${CSS.escape(title)}"]`,
      });
    }

    const role = element.getAttribute("role");
    const ariaHasPopup = element.getAttribute("aria-haspopup");

    const ariaControls = element.getAttribute("aria-controls");
    if (ariaControls && !isProbablyDynamicId(ariaControls)) {
      candidates.push({
        type: "css",
        value: `${element.localName}[aria-controls="${CSS.escape(ariaControls)}"]`,
      });
    }

    const stableClassSelector = createStableClassSelector(element);
    if (stableClassSelector) {
      if (ariaHasPopup) {
        candidates.push({
          type: "css",
          value: `${element.localName}${stableClassSelector}[aria-haspopup="${CSS.escape(ariaHasPopup)}"]`,
        });
      }

      if (role) {
        candidates.push({
          type: "css",
          value: `${element.localName}${stableClassSelector}[role="${CSS.escape(role)}"]`,
        });
      }

      candidates.push({
        type: "css",
        value: `${element.localName}${stableClassSelector}`,
      });
    }

    candidates.push({ type: "css", value: this.createStableCssPath(element) });

    return this.deduplicate(candidates);
  }

  query(selectors: SelectorCandidate[]): Element | null {
    for (const selector of selectors) {
      const css = this.toCssSelector(selector);
      if (!css) continue;

      try {
        const element = document.querySelector(css);
        if (element) return element;
      } catch {
        // 单个候选选择器非法时跳过，不影响后续候选选择器。
      }
    }

    return null;
  }

  toCssSelector(selector: SelectorCandidate): string | null {
    switch (selector.type) {
      case "css":
        return selector.value;
      case "id":
        return `#${CSS.escape(selector.value)}`;
      case "name":
        return `[name="${CSS.escape(selector.value)}"]`;
      case "data-testid":
        return `[data-testid="${CSS.escape(selector.value)}"]`;
      default:
        return null;
    }
  }

  private createStableCssPath(element: Element): string {
    const parts: string[] = [];
    let cursor: Element | null = element;

    while (cursor && cursor !== document.documentElement) {
      let part = cursor.localName;

      const parent = cursor.parentElement;
      if (parent) {
        const sameTagSiblings = Array.from(parent.children).filter((child) => child.localName === cursor?.localName);
        if (sameTagSiblings.length > 1) {
          const index = sameTagSiblings.indexOf(cursor) + 1;
          part += `:nth-of-type(${index})`;
        }
      }

      parts.unshift(part);

      const cursorId = cursor.getAttribute("id");
      if (cursorId && !isProbablyDynamicId(cursorId)) {
        parts[0] = `#${CSS.escape(cursorId)}`;
        break;
      }
      const testId = cursor.getAttribute("data-testid");
      if (testId) {
        parts[0] = `[data-testid="${CSS.escape(testId)}"]`;
        break;
      }

      cursor = cursor.parentElement;
    }

    return parts.join(" > ");
  }

  private deduplicate(selectors: SelectorCandidate[]): SelectorCandidate[] {
    const seen = new Set<string>();

    return selectors.filter((selector) => {
      const key = `${selector.type}:${selector.value}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
}

function createStableClassSelector(element: Element): string {
  const classNames = Array.from(element.classList)
    .filter(isStableClassName)
    .slice(0, 3);

  return classNames.length ? `.${classNames.map((className) => CSS.escape(className)).join(".")}` : "";
}

function isStableClassName(className: string): boolean {
  if (!className) return false;
  if (/^(is|has)-/.test(className)) return false;
  if (/^(sm|md|lg|xl|2xl):/.test(className)) return false;
  if (/^(w|h|min-w|min-h|max-w|max-h|m|mx|my|mt|mr|mb|ml|p|px|py|pt|pr|pb|pl)-/.test(className)) {
    return false;
  }
  if (/^(text|bg|border|rounded|shadow|flex|grid|block|hidden|inline|items|justify|gap)-/.test(className)) {
    return false;
  }

  return true;
}

function isProbablyDynamicId(id: string): boolean {
  return /^(el-id|radix-|headlessui-|react-aria|mui-|:r)[-_:\d]/i.test(id);
}
