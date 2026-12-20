import { describe, expect, it } from "vitest";
import {
  changePasswordSchema,
  loginSchema,
  profileSchema,
  resetPasswordSchema,
} from "@/lib/schemas/auth";

describe("loginSchema", () => {
  it("accepts an email or a student ID", () => {
    expect(loginSchema.safeParse({ identifier: "admin@kyau.edu.bd", password: "ChangeMe12345" }).success).toBe(true);
    expect(loginSchema.safeParse({ identifier: "DEV-2021001", password: "DevPass12345" }).success).toBe(true);
  });

  it("trims the identifier", () => {
    const result = loginSchema.parse({ identifier: "  admin@kyau.edu.bd  ", password: "ChangeMe12345" });
    expect(result.identifier).toBe("admin@kyau.edu.bd");
  });

  it("rejects a short identifier or password", () => {
    expect(loginSchema.safeParse({ identifier: "ab", password: "ChangeMe12345" }).success).toBe(false);
    expect(loginSchema.safeParse({ identifier: "admin@kyau.edu.bd", password: "short" }).success).toBe(false);
    expect(loginSchema.safeParse({ identifier: "admin@kyau.edu.bd", password: "x".repeat(129) }).success).toBe(false);
  });
});

describe("changePasswordSchema", () => {
  const base = { currentPassword: "OldPass12345", newPassword: "NewPass12345", confirmPassword: "NewPass12345" };

  it("accepts a matching new password", () => {
    expect(changePasswordSchema.safeParse(base).success).toBe(true);
  });

  it("rejects a mismatch", () => {
    const result = changePasswordSchema.safeParse({ ...base, confirmPassword: "Different123" });
    expect(result.success).toBe(false);
    expect(result.error.issues[0].path).toEqual(["confirmPassword"]);
  });

  it("rejects reusing the current password", () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: "SamePass12345",
      newPassword: "SamePass12345",
      confirmPassword: "SamePass12345",
    });
    expect(result.success).toBe(false);
    expect(result.error.issues[0].path).toEqual(["newPassword"]);
  });
});

describe("resetPasswordSchema", () => {
  it("requires a repeated password", () => {
    expect(resetPasswordSchema.safeParse({ newPassword: "NewPass12345", confirmPassword: "NewPass12345" }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ newPassword: "NewPass12345", confirmPassword: "Other12345" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ newPassword: "short", confirmPassword: "short" }).success).toBe(false);
  });
});

describe("profileSchema", () => {
  it("accepts an empty or valid phone", () => {
    expect(
      profileSchema.safeParse({
        fullName: "Example Student",
        email: "student@kyau.edu.bd",
        phone: "",
      }).success,
    ).toBe(true);
    expect(
      profileSchema.safeParse({
        fullName: "Example Student",
        email: "student@kyau.edu.bd",
        phone: "+880 1712-345678",
      }).success,
    ).toBe(true);
  });

  it("rejects an over-short name, missing/invalid email, and malformed phone", () => {
    expect(
      profileSchema.safeParse({ fullName: "A", email: "student@kyau.edu.bd", phone: "" }).success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ fullName: "Example Student", phone: "" }).success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ fullName: "Example Student", email: "not-an-email", phone: "" })
        .success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({
        fullName: "Example Student",
        email: "student@kyau.edu.bd",
        phone: "abc",
      }).success,
    ).toBe(false);
  });
});
