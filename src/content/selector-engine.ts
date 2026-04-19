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
    if (id) {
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

      if (cursor.id || cursor.getAttribute("data-testid")) break;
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
