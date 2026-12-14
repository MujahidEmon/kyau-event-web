export function Card({ className = "", children, ...props }) {
  return (
    <div className={`card ${className}`.trim()} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action, className = "" }) {
  return (
    <div className={`card-h ${className}`.trim()}>
      <div>
        <div className="t-card" role="heading" aria-level={2}>
          {title}
        </div>
        {description ? <div className="sub">{description}</div> : null}
      </div>
      {action ? <div className="row g6">{action}</div> : null}
    </div>
  );
}

export function CardBody({ className = "", children }) {
  return <div className={className}>{children}</div>;
}
