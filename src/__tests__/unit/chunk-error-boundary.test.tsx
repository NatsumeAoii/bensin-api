import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { ChunkErrorBoundary } from "@/components/ChunkErrorBoundary";
import { renderWithI18n } from "@/__tests__/test-utils";

function BrokenChunk(): never {
  throw new Error("chunk load failed");
}

describe("ChunkErrorBoundary", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it("reloads instead of resetting a cached rejected lazy import", () => {
    const reload = vi.fn();
    renderWithI18n(
      <ChunkErrorBoundary onReload={reload}>
        <BrokenChunk />
      </ChunkErrorBoundary>
    );

    fireEvent.click(screen.getByRole("button"));
    expect(reload).toHaveBeenCalledOnce();
  });
});
