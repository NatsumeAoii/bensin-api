import { useState } from "react";
import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { SearchFilter } from "@/components/shared/SearchFilter";
import { renderWithI18n } from "@/__tests__/test-utils";

function Harness({
  onChangeSpy,
  debounceMs,
  withSlot,
}: {
  onChangeSpy?: (value: string) => void;
  debounceMs?: number;
  withSlot?: boolean;
}) {
  const [value, setValue] = useState("");
  return (
    <SearchFilter
      value={value}
      debounceMs={debounceMs}
      resultCountSlot={
        withSlot ? (
          <span>{value ? "3 provinsi" : "40 provinsi"}</span>
        ) : undefined
      }
      onChange={(next) => {
        onChangeSpy?.(next);
        setValue(next);
      }}
    />
  );
}

describe("SearchFilter (CMPX-09)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("exposes role=search form semantics and search hints", () => {
    renderWithI18n(<Harness />);

    expect(screen.getByRole("search")).toBeInTheDocument();
    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("enterkeyhint", "search");
    expect(input).toHaveAttribute("inputmode", "search");
  });

  it("Escape clears the query", () => {
    const onChange = vi.fn();
    renderWithI18n(<Harness onChangeSpy={onChange} />);
    const input = screen.getByRole("textbox");

    fireEvent.change(input, { target: { value: "jawa" } });
    expect(input).toHaveValue("jawa");

    fireEvent.keyDown(input, { key: "Escape" });
    expect(onChange).toHaveBeenCalledWith("");
    expect(input).toHaveValue("");
  });

  it("'/' focuses the field from the page body", () => {
    renderWithI18n(<Harness />);
    const input = screen.getByRole("textbox");

    fireEvent.keyDown(document, { key: "/" });

    expect(document.activeElement).toBe(input);
  });

  it("'/' does not steal focus while typing in another field", () => {
    renderWithI18n(<Harness />);
    const other = document.createElement("input");
    document.body.appendChild(other);
    try {
      other.focus();
      fireEvent.keyDown(other, { key: "/" });
      expect(document.activeElement).toBe(other);
    } finally {
      other.remove();
    }
  });

  it("'/' is ignored with browser modifiers held", () => {
    renderWithI18n(<Harness />);
    const input = screen.getByRole("textbox");

    fireEvent.keyDown(document, { key: "/", ctrlKey: true });

    expect(document.activeElement).not.toBe(input);
  });

  it("debounceMs collapses rapid keystrokes into one onChange", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    renderWithI18n(<Harness onChangeSpy={onChange} debounceMs={250} />);
    const input = screen.getByRole("textbox");

    fireEvent.change(input, { target: { value: "j" } });
    fireEvent.change(input, { target: { value: "ja" } });
    fireEvent.change(input, { target: { value: "jaw" } });
    fireEvent.change(input, { target: { value: "jawa" } });
    expect(onChange).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("jawa");
    expect(input).toHaveValue("jawa");
  });

  it("renders the result-count slot in a polite live region", () => {
    renderWithI18n(<Harness withSlot />);

    const liveRegion = screen.getByText("40 provinsi").closest("[aria-live]");
    expect(liveRegion).not.toBeNull();
    expect(liveRegion).toHaveAttribute("aria-live", "polite");
  });
});
