import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ALL_PERMISSION_KEYS, PERMISSION_KEYS } from "@/lib/permissions";

/**
 * The catalog mirrors the backend. This test fails when the documented catalog
 * gains a key the client mirror lacks, so a typo cannot hide behind
 * "fails closed".
 */
function documentedKeys() {
  const markdown = readFileSync(resolve(process.cwd(), "docs/PROJECT-CONTEXT.md"), "utf8");
  const start = markdown.indexOf("### 3.2");
  const end = markdown.indexOf("### 3.3");
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);

  const section = markdown.slice(start, end);
  const keys = [];

  // §3.2 is a table of `| resource | `action`, `action` … |` rows.
  for (const line of section.split("\n")) {
    const row = line.match(/^\|\s*([a-z]+)\s*\|(.*)$/);
    if (!row) continue;
    const [, domain, rest] = row;
    for (const match of rest.matchAll(/`([a-z_]+)`/g)) {
      keys.push(`${domain}:${match[1]}`);
    }
  }

  return [...new Set(keys)];
}

describe("permission catalog", () => {
  it("lists every documented key", () => {
    const documented = documentedKeys();
    expect(documented.length).toBeGreaterThan(50);
    expect(documented.filter((key) => !ALL_PERMISSION_KEYS.includes(key))).toEqual([]);
  });

  it("has unique keys grouped by their domain prefix", () => {
    expect(new Set(ALL_PERMISSION_KEYS).size).toBe(ALL_PERMISSION_KEYS.length);

    for (const [domain, keys] of Object.entries(PERMISSION_KEYS)) {
      for (const key of keys) {
        expect(key.startsWith(`${domain}:`)).toBe(true);
      }
    }
  });

  it("never contains wildcards or role names", () => {
    for (const key of ALL_PERMISSION_KEYS) {
      expect(key).not.toBe("*");
      expect(key).toMatch(/^[a-z]+:[a-z_]+$/);
      expect(key).not.toMatch(/SUPER_ADMIN|DEPT_ADMIN|ORGANIZER|STUDENT/);
    }
  });
});
