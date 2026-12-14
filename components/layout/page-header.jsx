export function PageHeader({ title, description, meta, actions, className = "" }) {
  return (
    <div className={`phead ${className}`.trim()}>
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="row wrap g10">
          <h1 className="t-page">{title}</h1>
          {meta}
        </div>
        {description ? <div className="lede">{description}</div> : null}
      </div>
      <div className="phead-actions">{actions}</div>
    </div>
  );
}
