import { describe, it, expect } from "vitest";
import { ApiError } from "@/api/client";
import { getApiErrorMessageKey, isTransientError } from "@/utils/api-error";

describe("isTransientError", () => {
  it("treats network errors as transient", () => {
    expect(isTransientError(new ApiError("NETWORK_ERROR"))).toBe(true);
  });

  it("treats timeouts as transient", () => {
    expect(isTransientError(new ApiError("TIMEOUT"))).toBe(true);
  });

  it("treats 5xx HTTP errors as transient", () => {
    expect(isTransientError(new ApiError("HTTP_ERROR", { status: 500 }))).toBe(
      true
    );
    expect(isTransientError(new ApiError("HTTP_ERROR", { status: 503 }))).toBe(
      true
    );
  });

  it("treats 4xx HTTP errors as permanent", () => {
    expect(isTransientError(new ApiError("HTTP_ERROR", { status: 404 }))).toBe(
      false
    );
    expect(isTransientError(new ApiError("HTTP_ERROR", { status: 403 }))).toBe(
      false
    );
  });

  it("treats HTTP errors without a status as permanent", () => {
    expect(isTransientError(new ApiError("HTTP_ERROR"))).toBe(false);
  });

  it("treats cancelled requests as permanent (never worth a retry prompt)", () => {
    expect(isTransientError(new ApiError("CANCELLED"))).toBe(false);
  });

  it("maps cancelled errors to the cancelled message key", () => {
    expect(getApiErrorMessageKey(new ApiError("CANCELLED"))).toBe(
      "error.cancelled"
    );
  });

  it("maps every code to its message key", () => {
    expect(getApiErrorMessageKey(new ApiError("TIMEOUT"))).toBe(
      "error.timeout"
    );
    expect(getApiErrorMessageKey(new ApiError("NETWORK_ERROR"))).toBe(
      "error.network"
    );
    expect(getApiErrorMessageKey(new ApiError("PARSE_ERROR"))).toBe(
      "error.invalidData"
    );
    expect(getApiErrorMessageKey(new ApiError("VALIDATION_ERROR"))).toBe(
      "error.invalidData"
    );
    expect(getApiErrorMessageKey(new ApiError("INVALID_INPUT"))).toBe(
      "error.invalidInput"
    );
    expect(
      getApiErrorMessageKey(new ApiError("HTTP_ERROR", { status: 404 }))
    ).toBe("error.notFound");
    expect(
      getApiErrorMessageKey(new ApiError("HTTP_ERROR", { status: 500 }))
    ).toBe("error.loadFailed");
    expect(getApiErrorMessageKey(new ApiError("HTTP_ERROR"))).toBe(
      "error.loadFailed"
    );
  });

  it("treats 408/425/429 as transient HTTP errors", () => {
    expect(isTransientError(new ApiError("HTTP_ERROR", { status: 408 }))).toBe(
      true
    );
    expect(isTransientError(new ApiError("HTTP_ERROR", { status: 425 }))).toBe(
      true
    );
    expect(isTransientError(new ApiError("HTTP_ERROR", { status: 429 }))).toBe(
      true
    );
  });

  it("treats validation, parse, and invalid-input errors as permanent", () => {
    expect(isTransientError(new ApiError("VALIDATION_ERROR"))).toBe(false);
    expect(isTransientError(new ApiError("PARSE_ERROR"))).toBe(false);
    expect(isTransientError(new ApiError("INVALID_INPUT"))).toBe(false);
  });
});
