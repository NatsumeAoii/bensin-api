import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { exportToCsv } from "@/utils/csv-export";

let capturedBlob: Blob | null = null;
let clickSpy: ReturnType<typeof vi.spyOn>;
let revokeSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  capturedBlob = null;
  vi.spyOn(URL, "createObjectURL").mockImplementation((obj) => {
    capturedBlob = obj as Blob;
    return "blob:mock";
  });
  revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  clickSpy = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

async function getBlobBytes(): Promise<Uint8Array> {
  expect(capturedBlob).not.toBeNull();
  const buf = await capturedBlob!.arrayBuffer();
  return new Uint8Array(buf);
}

async function getBlobContent(): Promise<string> {
  const bytes = await getBlobBytes();
  const decoder = new TextDecoder("utf-8", { ignoreBOM: true });
  return decoder.decode(bytes);
}

describe("exportToCsv", () => {
  it("produces a header-only CSV when rows is empty", async () => {
    exportToCsv("test.csv", ["A", "B"], []);
    const text = await getBlobContent();
    expect(text).toBe("\uFEFFA,B");
  });

  it("includes header and data rows", async () => {
    exportToCsv("test.csv", ["Name", "Value"], [["foo", 42]]);
    const text = await getBlobContent();
    expect(text).toBe("\uFEFFName,Value\nfoo,42");
  });

  it("escapes commas, quotes, and newlines", async () => {
    exportToCsv("test.csv", ["X"], [["a,b", 'say "hi"', "line1\nline2"]]);
    const text = await getBlobContent();
    expect(text).toBe('\uFEFFX\n"a,b","say ""hi""","line1\nline2"');
  });

  it("neutralizes formula-leading cells", async () => {
    exportToCsv(
      "test.csv",
      ["X"],
      [["=SUM(1,1)"], ["+1"], ["-1"], ["@cmd"], ["\tfoo"], ["\rbar"]]
    );
    const text = await getBlobContent();
    expect(text).toContain(`"'=SUM(1,1)"`);
    expect(text).toContain("'+1");
    expect(text).toContain("'-1");
    expect(text).toContain("'@cmd");
    expect(text).toContain("'\tfoo");
    expect(text).toContain(`"'\rbar"`);
  });

  it("starts with UTF-8 BOM for Excel compatibility", async () => {
    exportToCsv("test.csv", ["H"], [[1]]);
    const bytes = await getBlobBytes();
    expect(bytes[0]).toBe(0xef);
    expect(bytes[1]).toBe(0xbb);
    expect(bytes[2]).toBe(0xbf);
  });

  it("appends the anchor, clicks it, and removes it", () => {
    const appendSpy = vi.spyOn(document.body, "appendChild");
    exportToCsv("riwayat-aceh-pertalite-1y.csv", ["A"], []);
    expect(appendSpy).toHaveBeenCalledOnce();
    expect(clickSpy).toHaveBeenCalledOnce();
    expect(document.querySelector("a[download]")).toBeNull();
  });

  it("defers object-URL revocation until after the click task", () => {
    vi.useFakeTimers();
    exportToCsv("test.csv", ["A"], []);
    expect(revokeSpy).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revokeSpy).toHaveBeenCalledWith("blob:mock");
  });
});
