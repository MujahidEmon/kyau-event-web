import { describe, expect, it } from "vitest";
import { resolvePostLoginPath } from "@/lib/auth-redirect";

describe("resolvePostLoginPath", () => {
  it("defaults to the dashboard", () => {
    expect(resolvePostLoginPath("")).toBe("/dashboard");
    expect(resolvePostLoginPath("?foo=bar")).toBe("/dashboard");
  });

  it("honours a same-origin next path", () => {
    expect(resolvePostLoginPath("?next=/events/new")).toBe("/events/new");
    expect(resolvePostLoginPath("?next=/registrations/42")).toBe("/registrations/42");
  });

  it("rejects absolute or protocol-relative redirects", () => {
    expect(resolvePostLoginPath("?next=https://evil.example")).toBe("/dashboard");
    expect(resolvePostLoginPath("?next=//evil.example")).toBe("/dashboard");
    expect(resolvePostLoginPath("?next=javascript:alert(1)")).toBe("/dashboard");
  });

  it("uses the supplied fallback when one is passed", () => {
    expect(resolvePostLoginPath("", "/events")).toBe("/events");
    expect(resolvePostLoginPath("?next=/events", "/dashboard")).toBe("/events");
  });
});
