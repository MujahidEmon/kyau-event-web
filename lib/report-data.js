import { formatEnum, formatMoney, formatNumber } from "./format";

const MAX_DEPTH = 4;
const MONEY_KEY = /amount|revenue|fee|price/i;

function displayValue(path, value) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    return MONEY_KEY.test(path[path.length - 1] ?? "") ? formatMoney(value) : formatNumber(value);
  }
  if (
    typeof value === "string" &&
    value.trim() !== "" &&
    MONEY_KEY.test(path[path.length - 1] ?? "") &&
    Number.isFinite(Number(value))
  ) {
    return formatMoney(Number(value));
  }
  return String(value);
}

export function reportRowLabel(path) {
  if (!path.length) return "Summary";
  return path
    .map((part) => formatEnum(String(part).replace(/([a-z0-9])([A-Z])/g, "$1_$2")))
    .join(" · ");
}

/**
 * Flattens an aggregate response into label/value rows for the generic report
 * renderer. Arrays become a count; nested objects become `Parent · Child` rows.
 * A depth cap keeps an unexpected cyclic/deep payload from hanging the page.
 *
 * @param {unknown} value
 * @param {{ maxDepth?: number }} [options]
 * @returns {{ path: string[], value: string }[]}
 */
export function flattenReport(value, { maxDepth = MAX_DEPTH } = {}) {
  const out = [];

  function walk(current, path, depth) {
    if (current === null || current === undefined) {
      out.push({ path, value: "—" });
      return;
    }
    if (Array.isArray(current)) {
      if (current.length === 0) {
        out.push({ path, value: "0 entries" });
        return;
      }
      if (depth >= maxDepth) {
        out.push({ path, value: `${formatNumber(current.length)} entries` });
        return;
      }
      const MAX_ITEMS = 25;
      current.slice(0, MAX_ITEMS).forEach((item, index) => {
        walk(item, [...path, String(index + 1)], depth + 1);
      });
      if (current.length > MAX_ITEMS) {
        out.push({ path: [...path, "more"], value: `${formatNumber(current.length - MAX_ITEMS)} more` });
      }
      return;
    }
    if (typeof current === "object") {
      if (depth >= maxDepth) {
        out.push({ path, value: "—" });
        return;
      }
      for (const [key, nested] of Object.entries(current)) {
        walk(nested, [...path, key], depth + 1);
      }
      return;
    }
    out.push({ path, value: displayValue(path, current) });
  }

  walk(value, [], 0);
  return out;
}
