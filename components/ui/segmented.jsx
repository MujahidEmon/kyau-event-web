"use client";

import { Icon } from "./icons";

export function Segmented({ options, value, onChange, className = "", label = "Filter options" }) {
  return (
    <div className={`seg ${className}`.trim()} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          className={value === option.value ? "on" : undefined}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined && option.count !== null ? (
            <span className="n">{option.count}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = "Search" }) {
  return (
    <div className="searchrow">
      <Icon name="search" size={15} />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        type="search"
      />
    </div>
  );
}

export function Toolbar({ children, className = "" }) {
  return (
    <div className={`row between wrap g10 ${className}`.trim()} style={{ marginBottom: 12 }}>
      {children}
    </div>
  );
}
