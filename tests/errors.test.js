import { describe, expect, it } from "vitest";
import {
  ApiError,
  describeError,
  fieldErrors,
  isForbidden,
  isNotFound,
  shouldRetryQuery,
  toApiError,
} from "@/lib/errors";

describe("toApiError", () => {
  it("keeps an ApiError untouched", () => {
    const original = new ApiError("Nope", { status: 403, code: "forbidden" });
    expect(toApiError(original)).toBe(original);
  });

  it("maps an axios error body to code, status and field errors", () => {
    const error = toApiError({
      response: {
        status: 400,
        data: {
          code: "validation_error",
          message: "One or more fields are invalid.",
          errors: [{ field: "title", message: "Too short" }],
        },
      },
    });

    expect(error.status).toBe(400);
    expect(error.code).toBe("validation_error");
    expect(fieldErrors(error)).toEqual({ title: "Too short" });
  });

  it("treats a missing response as a network error", () => {
    const error = toApiError(new Error("boom"));
    expect(error.status).toBe(0);
    expect(error.isNetwork).toBe(true);
  });

  it("recognises 403 and 404 as the same denied condition", () => {
    const forbidden = { response: { status: 403, data: {} } };
    const missing = { response: { status: 404, data: {} } };
    expect(isForbidden(forbidden)).toBe(true);
    expect(isNotFound(missing)).toBe(true);
    expect(isForbidden(missing)).toBe(false);
  });
});

describe("describeError", () => {
  it("prefers the catalog message over the raw server text", () => {
    const message = describeError({ response: { status: 403, data: {} } });
    expect(message).toMatch(/access/i);
  });

  it("prefers a specific server message when one is provided", () => {
    const message = describeError({
      response: { status: 409, data: { code: "invalid_transition", message: "Cannot cancel now" } },
    });
    expect(message).toBe("Cannot cancel now");
  });
});

describe("shouldRetryQuery", () => {
  it("retries network and 5xx failures only twice", () => {
    const network = new Error("down");
    const server = { response: { status: 503, data: {} } };
    const validation = { response: { status: 400, data: {} } };

    expect(shouldRetryQuery(0, network)).toBe(true);
    expect(shouldRetryQuery(2, network)).toBe(false);
    expect(shouldRetryQuery(0, server)).toBe(true);
    expect(shouldRetryQuery(0, validation)).toBe(false);
  });
});

describe("fieldErrors", () => {
  it("ignores bodies without a field list", () => {
    expect(fieldErrors({ response: { status: 400, data: {} } })).toEqual({});
    expect(fieldErrors({ response: { status: 500, data: {} } })).toEqual({});
  });
});
