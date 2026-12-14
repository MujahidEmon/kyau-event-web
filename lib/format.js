const DEFAULT_TIMEZONE = "Asia/Dhaka";
const EMPTY = "—";

function datetimeFormatter(options, timeZone) {
  try {
    return new Intl.DateTimeFormat("en-GB", { ...options, timeZone });
  } catch {
    return new Intl.DateTimeFormat("en-GB", options);
  }
}

function toDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateTime(value, { timeZone = DEFAULT_TIMEZONE } = {}) {
  const date = toDate(value);
  if (!date) return EMPTY;
  return datetimeFormatter({ dateStyle: "medium", timeStyle: "short" }, timeZone).format(date);
}

export function formatDate(value, { timeZone = DEFAULT_TIMEZONE } = {}) {
  const date = toDate(value);
  if (!date) return EMPTY;
  return datetimeFormatter({ dateStyle: "medium" }, timeZone).format(date);
}

export function formatTime(value, { timeZone = DEFAULT_TIMEZONE } = {}) {
  const date = toDate(value);
  if (!date) return EMPTY;
  return datetimeFormatter({ timeStyle: "short" }, timeZone).format(date);
}

export function formatRelativeTime(value, now = Date.now()) {
  const date = toDate(value);
  if (!date) return EMPTY;
  const diffMs = date.getTime() - now;
  const abs = Math.abs(diffMs);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (abs < minute) return relative.format(Math.round(diffMs / 1000), "second");
  if (abs < hour) return relative.format(Math.round(diffMs / minute), "minute");
  if (abs < day) return relative.format(Math.round(diffMs / hour), "hour");
  if (abs < 30 * day) return relative.format(Math.round(diffMs / day), "day");
  return formatDate(value);
}

export function formatMoney(value, { currency = "BDT" } = {}) {
  if (value === null || value === undefined || value === "") return EMPTY;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return EMPTY;
  try {
    return new Intl.NumberFormat("en-BD", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("en-GB")}`;
  }
}

export function formatNumber(value) {
  if (value === null || value === undefined || value === "") return EMPTY;
  const number = Number(value);
  if (!Number.isFinite(number)) return EMPTY;
  return new Intl.NumberFormat("en-GB").format(number);
}

export function formatPercent(value) {
  if (value === null || value === undefined || value === "") return EMPTY;
  const number = Number(value);
  if (!Number.isFinite(number)) return EMPTY;
  return `${new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 }).format(number)}%`;
}

/** `PAYMENT_VERIFIED` → `Payment verified` */
export function formatEnum(value) {
  if (!value) return EMPTY;
  const words = String(value).toLowerCase().split(/[_\s]+/).filter(Boolean);
  if (!words.length) return EMPTY;
  return words
    .map((word, index) => (index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(" ");
}

/** `SUPER_ADMIN` → `Super Admin` — for role names and other proper labels. */
export function formatTitle(value) {
  if (!value) return EMPTY;
  return String(value)
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function toDateTimeInput(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromDateTimeInput(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

export function initials(name) {  if (!name) return "?";
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}
