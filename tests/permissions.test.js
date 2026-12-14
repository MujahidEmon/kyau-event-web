import { describe, expect, it } from "vitest";
import {
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  permissionMatches,
} from "@/lib/permissions";

describe("permission matching", () => {
  it("matches an exact key", () => {
    expect(permissionMatches("event:publish", "event:publish")).toBe(true);
  });

  it("matches a domain wildcard", () => {
    expect(permissionMatches("event:*", "event:publish")).toBe(true);
    expect(permissionMatches("event:*", "payment:publish")).toBe(false);
  });

  it("matches the global wildcard", () => {
    expect(permissionMatches("*", "anything:at_all")).toBe(true);
  });

  it("does not match a partial prefix", () => {
    expect(permissionMatches("event:read", "event:read_dept")).toBe(false);
  });

  it("fails closed for empty or malformed input", () => {
    expect(hasPermission(null, "event:read")).toBe(false);
    expect(hasPermission([], "event:read")).toBe(false);
    expect(hasPermission(["event:read"], "")).toBe(false);
    expect(hasPermission(["event:read"], "event:reed")).toBe(false);
  });

  it("evaluates any/all", () => {
    const grants = ["event:read_dept", "payment:verify"];
    expect(hasAnyPermission(grants, ["user:create", "payment:verify"])).toBe(true);
    expect(hasAnyPermission(grants, ["user:create"])).toBe(false);
    expect(hasAllPermissions(grants, ["event:read_dept", "payment:verify"])).toBe(true);
    expect(hasAllPermissions(grants, ["event:read_dept", "event:publish"])).toBe(false);
    expect(hasAllPermissions(["event:*"], ["event:read_dept", "event:publish"])).toBe(true);
    expect(hasAnyPermission(grants, [])).toBe(false);
    expect(hasAllPermissions(grants, [])).toBe(false);
  });
});
