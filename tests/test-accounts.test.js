import { describe, expect, it } from "vitest";
import { parseTestAccounts } from "@/lib/test-accounts";

describe("parseTestAccounts", () => {
  it("shows nothing when the setting is missing or empty", () => {
    expect(parseTestAccounts(undefined)).toEqual([]);
    expect(parseTestAccounts("")).toEqual([]);
  });

  it("reads emails and student IDs, and skips incomplete entries", () => {
    expect(
      parseTestAccounts("Admin|a@example.com|2026@pass-x; Student | 0001 | pw1 ;Broken|b@example.com;"),
    ).toEqual([
      { role: "Admin", login: "a@example.com", password: "2026@pass-x" },
      { role: "Student", login: "0001", password: "pw1" },
    ]);
  });
});
