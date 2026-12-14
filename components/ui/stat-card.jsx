import { Icon } from "./icons";

export function StatCard({ label, value, hint, icon = "overview", tone = "", onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag className="stat" onClick={onClick} type={onClick ? "button" : undefined}>
      <span className="lab">
        <Icon name={icon} size={13} />
        {label}
      </span>
      <span className="val">{value}</span>
      {hint ? <span className={`delta ${tone}`.trim()}>{hint}</span> : null}
    </Tag>
  );
}

export function StatCardSkeleton() {
  return (
    <div className="stat">
      <span className="skel" style={{ display: "block", height: 12, width: 90 }} />
      <span className="skel" style={{ display: "block", height: 26, width: 64, marginTop: 10 }} />
      <span className="skel" style={{ display: "block", height: 11, width: 110, marginTop: 8 }} />
    </div>
  );
}
