import { describe, expect, it } from "vitest";
import { flattenReport, reportRowLabel } from "@/lib/report-data";

describe("flattenReport", () => {
  it("flattens nested aggregates into labelled rows", () => {
    const rows = flattenReport({
      events: { total: 3, byStatus: { DRAFT: 1, PUBLISHED: 2 } },
      payments: { verifiedAmount: 500 },
    });

    expect(rows.slice(0, 3)).toEqual([
      { path: ["events", "total"], value: "3" },
      { path: ["events", "byStatus", "DRAFT"], value: "1" },
      { path: ["events", "byStatus", "PUBLISHED"], value: "2" },
    ]);
    expect(rows[3].path).toEqual(["payments", "verifiedAmount"]);
    expect(rows[3].value).toMatch(/BDT.*500/);
  });

  it("expands arrays into indexed rows and booleans as yes/no", () => {
    const rows = flattenReport({ departments: [{ id: "1" }, { id: "2" }], scope: true, empty: null });

    expect(rows).toEqual([
      { path: ["departments", "1", "id"], value: "1" },
      { path: ["departments", "2", "id"], value: "2" },
      { path: ["scope"], value: "Yes" },
      { path: ["empty"], value: "—" },
    ]);
  });

  it("stops at the depth cap instead of recursing forever", () => {
    const deep = { a: { b: { c: { d: { e: { f: 1 } } } } } };
    const rows = flattenReport(deep, { maxDepth: 3 });
    expect(rows.at(-1).value).toBe("—");
    expect(rows.length).toBe(1);
  });

  it("handles an empty payload", () => {
    expect(flattenReport({})).toEqual([]);
    expect(flattenReport(null)).toEqual([{ path: [], value: "—" }]);
  });
});

describe("reportRowLabel", () => {
  it("splits camelCase and snake_case keys", () => {
    expect(reportRowLabel(["events", "byStatus", "DRAFT"])).toBe("Events · By status · Draft");
    expect(reportRowLabel(["payments", "verifiedAmount"])).toBe("Payments · Verified amount");
    expect(reportRowLabel([])).toBe("Summary");
  });
});
