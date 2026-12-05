import { describe, expect, it } from "vitest";
import { isInteractiveTarget } from "@/utils/keyboard";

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
