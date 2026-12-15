import { describe, expect, it } from "vitest";
import {
  hasModifierKey,
  isComposingEvent,
  isEditableTarget,
  isInteractiveTarget,
  shouldHandleGlobalShortcut,
} from "@/utils/keyboard";

describe("isInteractiveTarget", () => {
  it("ignores form controls, links, and buttons", () => {
    for (const tag of ["input", "textarea", "select", "button", "a"]) {
      const element = document.createElement(tag);
      if (tag === "a") element.setAttribute("href", "#");
      document.body.appendChild(element);
      expect(isInteractiveTarget(element)).toBe(true);
      element.remove();
    }
  });

  it("ignores contenteditable and custom interactive roles", () => {
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "true");
    expect(isInteractiveTarget(editable)).toBe(true);

    const chartPoint = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "rect"
    );
    chartPoint.setAttribute("role", "button");
    expect(isInteractiveTarget(chartPoint)).toBe(true);
  });

  it("ignores any element with a non-negative tabindex", () => {
    const div = document.createElement("div");
    div.setAttribute("tabindex", "0");
    expect(isInteractiveTarget(div)).toBe(true);

    const negative = document.createElement("div");
    negative.setAttribute("tabindex", "-1");
    expect(isInteractiveTarget(negative)).toBe(false);
  });

  it("allows the page body and non-interactive text", () => {
    expect(isInteractiveTarget(document.body)).toBe(false);
    const paragraph = document.createElement("p");
    expect(isInteractiveTarget(paragraph)).toBe(false);
    expect(isInteractiveTarget(null)).toBe(false);
  });
});

describe("IME and modifier guards (UT-09)", () => {
  it("detects composing events via isComposing and the 229 sentinel", () => {
    expect(isComposingEvent({ isComposing: true })).toBe(true);
    expect(isComposingEvent({ keyCode: 229 })).toBe(true);
    expect(isComposingEvent({ isComposing: false, keyCode: 13 })).toBe(false);
    expect(isComposingEvent({})).toBe(false);
  });

  it("detects browser/OS modifier chords", () => {
    expect(hasModifierKey({ ctrlKey: true })).toBe(true);
    expect(hasModifierKey({ metaKey: true })).toBe(true);
    expect(hasModifierKey({ altKey: true })).toBe(true);
    expect(hasModifierKey({})).toBe(false);
  });

  it("classifies editable targets", () => {
    for (const tag of ["input", "textarea", "select"]) {
      const element = document.createElement(tag);
      document.body.appendChild(element);
      expect(isEditableTarget(element)).toBe(true);
      element.remove();
    }
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "");
    document.body.appendChild(editable);
    expect(isEditableTarget(editable)).toBe(true);
    editable.remove();

    const button = document.createElement("button");
    document.body.appendChild(button);
    expect(isEditableTarget(button)).toBe(false);
    button.remove();
    expect(isEditableTarget(document.body)).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });

  it("shouldHandleGlobalShortcut blocks composing/modifier/editable only", () => {
    const input = document.createElement("input");
    document.body.appendChild(input);
    try {
      expect(shouldHandleGlobalShortcut({ target: document.body })).toBe(true);
      expect(
        shouldHandleGlobalShortcut({ target: document.body, isComposing: true })
      ).toBe(false);
      expect(
        shouldHandleGlobalShortcut({ target: document.body, metaKey: true })
      ).toBe(false);
      expect(shouldHandleGlobalShortcut({ target: input })).toBe(false);
      expect(shouldHandleGlobalShortcut({})).toBe(true);
    } finally {
      input.remove();
    }
  });
});
