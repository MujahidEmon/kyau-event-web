export function Skeleton({ className = "", style }) {
  return <div aria-hidden="true" className={`skel ${className}`.trim()} style={style} />;
}

export function SkeletonText({ lines = 3, className = "" }) {
  return (
    <div className={className} aria-hidden="true">
      {Array.from({ length: lines }).map((_, index) => (
        <div
          key={index}
          className="skel"
          style={{ height: 12, marginTop: index === 0 ? 0 : 8 }}
        />
      ))}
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
