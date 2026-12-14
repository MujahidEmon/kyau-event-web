export function CapacityMeter({ registered = 0, capacity, className = "" }) {
  const hasCapacity = Number(capacity) > 0;
  const used = Number(registered) || 0;
  const percent = hasCapacity ? Math.min(100, Math.round((used / Number(capacity)) * 100)) : 0;

  return (
    <div className={className} style={{ minWidth: 90 }}>
      <div className="row between t-cap muted nowrap">
        <span className="tnum">
          {used}
          {hasCapacity ? ` / ${capacity}` : ""}
        </span>
        {hasCapacity ? <span className="tnum">{percent}%</span> : <span>No limit</span>}
      </div>
      <div
        className={`meter ${percent >= 100 ? "bad" : ""}`.trim()}
        style={{ marginTop: 5 }}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={`Capacity used: ${percent}%`}
      >
        <i style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
