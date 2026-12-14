import { formatEnum } from "@/lib/format";
import { statusTone } from "@/lib/status";

const TONES = {
  neutral: "",
  brand: "brand",
  ok: "ok",
  warn: "warn",
  bad: "bad",
  info: "info",
  violet: "violet",
  quiet: "",
};

export function Badge({ tone = "neutral", dot = true, className = "", children }) {
  return (
    <span className={`badge ${TONES[tone] ?? ""} ${dot ? "" : "nodot"} ${className}`.trim()}>
      {children}
    </span>
  );
}

export function StatusBadge({ status, dot = true, className = "" }) {
  if (!status) return null;
  return (
    <Badge tone={statusTone(status)} dot={dot} className={className}>
      {formatEnum(status)}
    </Badge>
  );
}
