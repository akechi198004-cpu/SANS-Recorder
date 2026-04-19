/**
 * 原生 DOM 事件模拟层。
 *
 * 业务目标：
 * - 回放不能只改 DOM 属性，还必须触发框架能感知的事件。
 * - React/Vue/Angular/表单校验库通常监听 input/change/blur/focusout。
 */

export function setNativeInputValue(element: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(prototype, "value");

  if (descriptor?.set) {
    // React 对 value 做过拦截，调用原生 setter 可以绕开实例属性覆盖问题。
    descriptor.set.call(element, value);
  } else {
    element.value = value;
  }
}

export function dispatchInputCommitEvents(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): void {
  element.dispatchEvent(
    new InputEvent("input", {
      bubbles: true,
      composed: true,
      inputType: "insertText",
    }),
  );
  element.dispatchEvent(new Event("change", { bubbles: true, composed: true }));

  // blur 不冒泡，但很多组件库监听 focusout，所以两个事件都发。
  element.dispatchEvent(new FocusEvent("blur", { bubbles: false, composed: true }));
  element.dispatchEvent(new FocusEvent("focusout", { bubbles: true, composed: true }));
}

export function dispatchClickSequence(element: Element, input: { button?: "left" | "right"; clickCount?: number }): void {
  const button = input.button === "right" ? 2 : 0;
  const buttons = button === 2 ? 2 : 1;
  const clickCount = input.clickCount ?? 1;

  for (let index = 0; index < clickCount; index++) {
    element.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, button, buttons }));
    element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, composed: true, button, buttons }));
    element.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, composed: true, button }));
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, composed: true, button }));
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, button, detail: index + 1 }));
  }

  if (button === 2) {
    element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, composed: true, button }));
  }
}

export function dispatchHoverSequence(element: Element): void {
  element.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, composed: true }));
  element.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, composed: true }));
  element.dispatchEvent(new PointerEvent("pointerenter", { bubbles: false, composed: true }));
  element.dispatchEvent(new MouseEvent("mouseenter", { bubbles: false, composed: true }));
  element.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, composed: true }));
  element.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, composed: true }));
}

export function dispatchKeySequence(target: Element, key: string): void {
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, composed: true }));
  target.dispatchEvent(new KeyboardEvent("keypress", { key, bubbles: true, composed: true }));
  target.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true, composed: true }));
}
