import Link from "next/link";
import { describeError, isForbidden, isNotFound } from "@/lib/errors";
import { Button } from "./button";
import { Icon } from "./icons";

export function EmptyState({
  icon = "registrations",
  title,
  description,
  action,
  className = "",
}) {
  return (
    <div className={`empty ${className}`.trim()}>
      <div className="ei">
        <Icon name={icon} size={20} />
      </div>
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {action}
    </div>
  );
}

/**
 * 403 and 404 both mean "not available to you" on this API, deliberately so
 * existence is not leaked. Render the same state for both and never offer a
 * retry that cannot succeed.
 */
export function AccessDenied({
  title = "Not available to you",
  description = "Your account does not have access to this screen. If you think this is a mistake, ask an administrator to review your permissions.",
  className = "",
  action,
}) {
  return (
    <div className={`empty ${className}`.trim()}>
      <div className="ei" style={{ background: "var(--warn-wash)", color: "var(--warn-ink)" }}>
        <Icon name="shield" size={20} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action ?? (
        <Link className="btn secondary sm" href="/dashboard">
          <Icon name="back" size={13} />
          Back to the dashboard
        </Link>
      )}
    </div>
  );
}

export function ErrorState({ error, title = "Something went wrong", onRetry, className = "" }) {
  if (isForbidden(error) || isNotFound(error)) {
    return <AccessDenied description={describeError(error)} className={className} />;
  }

  return (
    <div className={`empty ${className}`.trim()}>
      <div className="ei" style={{ background: "var(--bad-wash)", color: "var(--bad-ink)" }}>
        <Icon name="alert" size={20} />
      </div>
      <h3>{title}</h3>
      <p>{describeError(error)}</p>
      {onRetry ? (
        <Button variant="secondary" size="s" onClick={onRetry}>
          <Icon name="refresh" size={13} />
          Try again
        </Button>
      ) : null}
    </div>
  );
}
