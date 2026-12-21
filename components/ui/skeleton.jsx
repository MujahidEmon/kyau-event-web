export function Skeleton({ className = "", style }) {
  return <div aria-hidden="true" className={`skel ${className}`.trim()} style={style} />;
}

export function SkeletonBlock({ width = "100%", height = 12, radius = 8, className = "", style }) {
  return (
    <Skeleton
      className={className}
      style={{ width, height, borderRadius: radius, ...style }}
    />
  );
}

export function SkeletonText({ lines = 3, widths, className = "", gap = 8, lineHeight = 12 }) {
  return (
    <div
      className={className}
      aria-hidden="true"
      style={{ display: "flex", flexDirection: "column", gap }}
    >
      {Array.from({ length: lines }).map((_, index) => (
        <div
          key={index}
          className="skel"
          style={{
            height: lineHeight,
            width: widths?.[index] ?? (index === lines - 1 ? "64%" : "100%"),
            borderRadius: 6,
          }}
        />
      ))}
    </div>
  );
}

export function SkeletonRow({ avatar = true, lines = 2, className = "" }) {
  return (
    <div className={`skel-row ${className}`.trim()} aria-hidden="true">
      {avatar ? <div className="skel skel-avatar" /> : null}
      <div className="skel-row-body">
        {Array.from({ length: lines }).map((_, index) => (
          <div
            key={index}
            className="skel"
            style={{ height: 11, width: index === 0 ? "68%" : "44%", borderRadius: 6 }}
          />
        ))}
      </div>
      <div className="skel skel-pill" />
    </div>
  );
}

export function SkeletonCard({ rows = 3, className = "" }) {
  return (
    <div className={`skel-card ${className}`.trim()} aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <SkeletonRow key={index} lines={index === 0 ? 2 : 1} />
      ))}
    </div>
  );
}

export function SkeletonList({ rows = 4, avatar = true, lines = 2, className = "" }) {
  return (
    <div className={`skel-list ${className}`.trim()} aria-hidden="true" aria-busy="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div className="skel-card" key={index}>
          <SkeletonRow avatar={avatar} lines={lines} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5, columns = 4, className = "" }) {
  return (
    <div className={`skel-table ${className}`.trim()} aria-hidden="true" aria-busy="true">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div className="skel-table-row" key={rowIndex}>
          {Array.from({ length: columns }).map((__, columnIndex) => (
            <div
              key={columnIndex}
              className="skel"
              style={{
                height: 10,
                width: columnIndex === 0 ? "78%" : columnIndex === columns - 1 ? "58%" : "66%",
                borderRadius: 6,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonStats({ count = 4, className = "" }) {
  return (
    <div className={`skel-stats ${className}`.trim()} aria-hidden="true" aria-busy="true">
      {Array.from({ length: count }).map((_, index) => (
        <div className="skel-stat" key={index}>
          <div className="skel" style={{ height: 10, width: "52%", borderRadius: 5 }} />
          <div className="skel" style={{ height: 22, width: "42%", borderRadius: 7 }} />
          <div className="skel" style={{ height: 9, width: "68%", borderRadius: 5 }} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonDetail({ className = "" }) {
  return (
    <div className={`skel-detail ${className}`.trim()} aria-hidden="true" aria-busy="true">
      <div className="skel-card">
        <div className="skel-detail-head">
          <div className="skel skel-avatar lg" />
          <div className="skel-row-body">
            <div className="skel" style={{ height: 16, width: "48%", borderRadius: 6 }} />
            <div className="skel" style={{ height: 10, width: "34%", borderRadius: 5 }} />
          </div>
        </div>
        <SkeletonText lines={2} widths={["100%", "62%"]} />
      </div>
      <div className="skel-card">
        <div className="skel" style={{ height: 12, width: "36%", borderRadius: 6 }} />
        <div className="skel-detail-grid">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <div key={index} style={{ display: "grid", gap: 7 }}>
              <div className="skel" style={{ height: 9, width: "44%", borderRadius: 5 }} />
              <div className="skel" style={{ height: 12, width: "76%", borderRadius: 6 }} />
            </div>
          ))}
        </div>
      </div>
      <div className="skel-card">
        <SkeletonRow />
        <SkeletonRow />
      </div>
    </div>
  );
}

export function Spinner({ size = 18 }) {
  return (
    <span
      className="spinner"
      role="status"
      aria-label="Loading"
      style={{
        display: "inline-block",
        width: size,
        height: size,
        borderRadius: "50%",
        border: "2px solid var(--brand)",
        borderRightColor: "transparent",
        animation: "spin .65s linear infinite",
      }}
    />
  );
}
