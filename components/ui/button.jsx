const VARIANTS = {
  primary: "primary",
  secondary: "secondary",
  ghost: "ghost",
  danger: "danger",
  accent: "accent",
};

const SIZES = { md: "", sm: "s", xs: "xs" };

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  type = "button",
  className = "",
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`btn ${VARIANTS[variant] ?? "primary"} ${SIZES[size] ?? ""} ${loading ? "loading" : ""} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}

export function IconButton({
  label,
  plain = true,
  small = false,
  className = "",
  children,
  ...props
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`ib ${plain ? "plain" : ""} ${small ? "sm" : ""} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}
