import { describe, expect, it } from "vitest";
import { resolvePostLoginPath } from "@/lib/auth-redirect";

describe("resolvePostLoginPath", () => {
  it("defaults to the participant calendar", () => {
    expect(resolvePostLoginPath("")).toBe("/discover");
    expect(resolvePostLoginPath("?foo=bar")).toBe("/discover");
  });

  it("honours a same-origin next path", () => {
    expect(resolvePostLoginPath("?next=/discover/abc")).toBe("/discover/abc");
    expect(resolvePostLoginPath("?next=/registrations/42")).toBe("/registrations/42");
  });

  it("rejects absolute or protocol-relative redirects", () => {
    expect(resolvePostLoginPath("?next=https://evil.example")).toBe("/discover");
    expect(resolvePostLoginPath("?next=//evil.example")).toBe("/discover");
    expect(resolvePostLoginPath("?next=javascript:alert(1)")).toBe("/discover");
  });
});
