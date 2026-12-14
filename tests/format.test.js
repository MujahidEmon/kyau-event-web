import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDateTime,
  formatEnum,
  formatMoney,
  formatNumber,
  formatPercent,
  formatTitle,
  fromDateTimeInput,
  toDateTimeInput,
} from "@/lib/format";

describe("timestamps", () => {
  it("renders UTC instants in Asia/Dhaka by default", () => {
    expect(formatDate("2026-12-10T09:00:00Z")).toBe("10 Dec 2026");
    expect(formatDateTime("2026-12-10T09:00:00Z")).toBe("10 Dec 2026, 15:00");
  });

  it("honours an explicit event timezone", () => {
    expect(formatDateTime("2026-12-10T09:00:00Z", { timeZone: "UTC" })).toBe("10 Dec 2026, 09:00");
  });

  it("renders an em dash for missing or invalid values", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDateTime("not-a-date")).toBe("—");
  });

  it("round-trips a datetime-local value in local time", () => {
    const local = "2026-12-10T09:30";
    const iso = fromDateTimeInput(local);
    expect(iso).toMatch(/Z$/);
    expect(toDateTimeInput(iso)).toBe(local);
    expect(fromDateTimeInput("")).toBe("");
    expect(toDateTimeInput("not-a-date")).toBe("");
  });
});

describe("numbers and labels", () => {
  it("formats money without decimals", () => {
    expect(formatMoney(1250)).toMatch(/1,250/);
    expect(formatMoney(null)).toBe("—");
    expect(formatMoney("nope")).toBe("—");
  });

  it("formats counts and percentages", () => {
    expect(formatNumber(1234567)).toBe("1,234,567");
    expect(formatPercent(42.55)).toBe("42.6%");
    expect(formatPercent("")).toBe("—");
  });

  it("humanises enums and titles", () => {
    expect(formatEnum("PAYMENT_VERIFIED")).toBe("Payment verified");
    expect(formatTitle("SUPER_ADMIN")).toBe("Super Admin");
    expect(formatEnum(null)).toBe("—");
  });
});
