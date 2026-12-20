"use client";

import { Children, cloneElement, isValidElement, useId } from "react";
import { Icon } from "./icons";

export function Field({ label, htmlFor, hint, error, required, className = "", children }) {
  const generatedId = useId();
  const controlId = htmlFor ?? generatedId;
  const errorId = `${controlId}-error`;
  const hintId = `${controlId}-hint`;
  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  const list = Children.toArray(children);
  const only = list.length === 1 && isValidElement(list[0]) ? list[0] : null;
  // A plain DOM container (e.g. the wrapper around a file input) cannot be
  // labelled; cloning an id onto it would duplicate the inner control's id and
  // steal the `<label for>` association.
  const isDomWrapper =
    Boolean(only) &&
    typeof only.type === "string" &&
    !["input", "textarea", "select"].includes(only.type);
  const extra = {};
  if (!isDomWrapper) {
    if (describedBy) extra["aria-describedby"] = describedBy;
    if (required) extra["aria-required"] = true;
    if (only && !only.props.id) extra.id = controlId;
  }

  const control =
    only && Object.keys(extra).length ? cloneElement(only, extra) : children;

  return (
    <div className={`fld ${className}`.trim()}>
      {label ? (
        <label htmlFor={controlId}>
          {label}
          {required ? " *" : ""}
        </label>
      ) : null}
      {control}
      {error ? (
        <div className="err-t" id={errorId} aria-live="polite">
          <Icon name="alert" size={12} />
          {error}
        </div>
      ) : hint ? (
        <div className="help" id={hintId}>
          {hint}
        </div>
      ) : null}
    </div>
  );
}

export function Input({ invalid = false, icon, trailing, className = "", ...props }) {
  return (
    <div className={`input ${invalid ? "error" : ""} ${className}`.trim()}>
      {icon ? <Icon name={icon} size={15} /> : null}
      <input aria-invalid={invalid || undefined} {...props} />
      {trailing}
    </div>
  );
}

// Themed listbox; re-exported here so existing imports keep working.
export { Select } from "./select";

export function Textarea({ invalid = false, className = "", ...props }) {
  return (
    <div className={`input area ${invalid ? "error" : ""} ${className}`.trim()}>
      <textarea aria-invalid={invalid || undefined} {...props} />
    </div>
  );
}

export function Checkbox({ label, id, className = "", ...props }) {
  return (
    <label htmlFor={id} className={`check ${className}`.trim()}>
      <input id={id} type="checkbox" {...props} />
      <span className="box">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m5 12.6 4.4 4.4L19 7.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {label}
    </label>
  );
}

export function Switch({ label, description, id, className = "", ...props }) {
  return (
    <label htmlFor={id} className={`sw-row ${className}`.trim()}>
      <span className="grow">
        <span className="t-sm strong" style={{ display: "block" }}>
          {label}
        </span>
        {description ? <span className="t-cap muted">{description}</span> : null}
      </span>
      <input id={id} type="checkbox" className="sr-only" {...props} />
      <span className={`switch ${props.checked ? "on" : ""}`} aria-hidden="true" />
    </label>
  );
}
