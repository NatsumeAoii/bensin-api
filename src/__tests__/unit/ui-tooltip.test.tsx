import { describe, it, expect } from "vitest";
import { screen, fireEvent, act } from "@testing-library/react";
import { Tooltip } from "@/components/ui/Tooltip";
import { renderWithI18n } from "@/__tests__/test-utils";

function renderTooltip(describedBy?: string) {
  return renderWithI18n(
    <div>
      <span id="existing-hint">hint lain</span>
      <Tooltip label="Penjelasan cakupan">
        <button
          type="button"
          aria-describedby={describedBy}
          aria-label="Info cakupan"
        >
          i
        </button>
      </Tooltip>
    </div>
  );
}

describe("ui/Tooltip (CMP-01)", () => {
  it("shows on focus and merges aria-describedby instead of replacing it", () => {
    renderTooltip("existing-hint");
    const button = screen.getByRole("button", { name: "Info cakupan" });

    fireEvent.focus(button);

    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveTextContent("Penjelasan cakupan");
    const describedBy = button.getAttribute("aria-describedby") ?? "";
    expect(describedBy).toContain("existing-hint");
    expect(describedBy).toContain(tooltip.id);
  });

  it("shows on hover and survives moving onto the bubble (1.4.13)", () => {
    renderTooltip();
    const button = screen.getByRole("button", { name: "Info cakupan" });

    fireEvent.mouseEnter(button);
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toBeInTheDocument();

    // Pointer travels trigger -> bubble: still inside the wrapper, so the
    // tooltip must stay (relatedTarget models that real path in jsdom).
    fireEvent.mouseLeave(button, { relatedTarget: tooltip });
    fireEvent.mouseEnter(tooltip);
    expect(screen.getByRole("tooltip")).toBeInTheDocument();

    // Leaving the whole wrapper dismisses it.
    fireEvent.mouseLeave(tooltip, { relatedTarget: document.body });
    const wrapper = tooltip.parentElement;
    if (wrapper)
      fireEvent.mouseLeave(wrapper, { relatedTarget: document.body });
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("dismisses on Escape without moving focus", () => {
    renderTooltip();
    const button = screen.getByRole("button", { name: "Info cakupan" });
    act(() => button.focus());
    expect(screen.getByRole("tooltip")).toBeInTheDocument();

    fireEvent.keyDown(button, { key: "Escape" });

    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(button);
  });

  it("hides on blur", () => {
    renderTooltip();
    const button = screen.getByRole("button", { name: "Info cakupan" });

    fireEvent.focus(button);
    expect(screen.getByRole("tooltip")).toBeInTheDocument();

    fireEvent.blur(button);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });
});
