"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./icons";

const POPOVER_WIDTH = 292;
const POPOVER_HEIGHT = 344;
const POPOVER_GAP = 6;
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const MONTH_NAME_FORMAT = new Intl.DateTimeFormat("en-GB", { month: "long" });
const DAY_LABEL_FORMAT = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

function pad2(value) {
  return String(value).padStart(2, "0");
}

function partsFromDate(date) {
  return {
    year: date.getFullYear(),
    month: date.getMonth(),
    day: date.getDate(),
    hour: date.getHours(),
    minute: date.getMinutes(),
  };
}

function parseLocalDateTime(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(value ?? ""));
  if (!match) return null;
  const parts = {
    year: Number(match[1]),
    month: Number(match[2]) - 1,
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
  };
  if (
    parts.month < 0 ||
    parts.month > 11 ||
    parts.day < 1 ||
    parts.day > 31 ||
    parts.hour > 23 ||
    parts.minute > 59
  ) {
    return null;
  }
  return parts;
}

function dateKey(year, month, day) {
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

function formatDisplay(parts) {
  const date = new Date(parts.year, parts.month, parts.day);
  const period = parts.hour >= 12 ? "PM" : "AM";
  const hour12 = parts.hour % 12 || 12;
  return `${DATE_FORMAT.format(date)} · ${hour12}:${pad2(parts.minute)} ${period}`;
}

function clampNumber(text, max, fallback) {
  if (text.trim() === "") return 0;
  const parsed = Number(text);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(0, Math.trunc(parsed)));
}

function toHour12(hour24) {
  return hour24 % 12 || 12;
}

function toHour24(hour12, period) {
  const wrapped = hour12 % 12;
  return period === "PM" ? wrapped + 12 : wrapped;
}

function normalizeHour12(text, fallback) {
  if (String(text).trim() === "") return fallback;
  const parsed = Number(text);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(12, Math.max(1, Math.trunc(parsed)));
}

/**
 * Themed date-time picker. Emits the same `YYYY-MM-DDTHH:mm` local-time string
 * as a native `datetime-local` input, so existing form serialization and
 * react-hook-form `Controller` usage stay unchanged.
 */
export function DateTimePicker({
  id,
  name,
  value = "",
  onChange,
  onBlur,
  disabled = false,
  invalid = false,
  placeholder = "Select date & time",
  className = "",
  style,
  "aria-describedby": describedBy,
  "aria-required": ariaRequired,
  "aria-label": ariaLabel,
}) {
  const parsed = useMemo(() => parseLocalDateTime(value), [value]);
  const popoverId = useId();

  const triggerRef = useRef(null);
  const popRef = useRef(null);
  const onBlurRef = useRef(onBlur);
  const valueRef = useRef(value);
  useEffect(() => {
    onBlurRef.current = onBlur;
  });
  useEffect(() => {
    valueRef.current = value;
  });

  const [open, setOpen] = useState(false);
  const [popStyle, setPopStyle] = useState(null);
  const [view, setView] = useState(() => {
    const source = parsed ?? partsFromDate(new Date());
    return { year: source.year, month: source.month };
  });
  const [hourText, setHourText] = useState("");
  const [minuteText, setMinuteText] = useState("");
  const [period, setPeriod] = useState("AM");
  const [viewMode, setViewMode] = useState("days");
  const [yearPageStart, setYearPageStart] = useState(() => {
    const source = parsed ?? partsFromDate(new Date());
    return Math.floor(source.year / 12) * 12;
  });

  const close = useCallback(
    ({ blur = true } = {}) => {
      setOpen(false);
      if (blur) onBlurRef.current?.({ target: { name, value: valueRef.current } });
    },
    [name],
  );

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(POPOVER_WIDTH, window.innerWidth - 16);
    const height = popRef.current?.offsetHeight ?? POPOVER_HEIGHT;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < height + POPOVER_GAP && rect.top > spaceBelow;
    const left = Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - width - 8),
    );
    setPopStyle({
      position: "fixed",
      left,
      width,
      zIndex: 450,
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + POPOVER_GAP }
        : { top: rect.bottom + POPOVER_GAP }),
    });
  }, []);

  const openPicker = () => {
    if (disabled) return;
    const source = parsed ?? partsFromDate(new Date());
    setView({ year: source.year, month: source.month });
    setHourText(pad2(toHour12(source.hour)));
    setMinuteText(pad2(source.minute));
    setPeriod(source.hour >= 12 ? "PM" : "AM");
    setViewMode("days");
    setYearPageStart(Math.floor(source.year / 12) * 12);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return undefined;
    place();
    const onResize = () => place();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open, place]);

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (
        popRef.current?.contains(event.target) ||
        triggerRef.current?.contains(event.target)
      ) {
        return;
      }
      close({ blur: true });
    };
    const onScroll = () => {
      if (popRef.current?.contains(document.activeElement)) return;
      close({ blur: false });
    };

    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open, close]);

  useEffect(() => {
    if (open && popStyle) {
      popRef.current?.focus({ preventScroll: true });
    }
  }, [open, popStyle]);

  const currentParts = parsed ?? partsFromDate(new Date());

  const emitParts = (parts, overrides = {}) => {
    const next = { ...parts, ...overrides };
    onChange?.({
      target: {
        name,
        value: `${dateKey(next.year, next.month, next.day)}T${pad2(next.hour)}:${pad2(next.minute)}`,
      },
    });
  };

  const selectDay = (cell) => {
    setView({ year: cell.year, month: cell.month });
    emitParts(currentParts, cell);
  };

  const shiftMonth = (delta) => {
    setView((current) => {
      const next = new Date(current.year, current.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const openYears = () => {
    setYearPageStart(Math.floor(view.year / 12) * 12);
    setViewMode("years");
  };

  const shiftYearPage = (delta) => {
    setYearPageStart((current) => current + delta * 12);
  };

  const selectYear = (year) => {
    setView((current) => ({ ...current, year }));
    setViewMode("days");
  };

  const pickToday = () => {
    const now = new Date();
    const today = partsFromDate(now);
    setView({ year: today.year, month: today.month });
    emitParts(currentParts, {
      year: today.year,
      month: today.month,
      day: today.day,
    });
  };

  const handleHourChange = (event) => {
    const digits = event.target.value.replace(/\D/g, "").slice(0, 2);
    setHourText(digits);
    const hour12 = Number(digits);
    if (digits !== "" && hour12 >= 1 && hour12 <= 12) {
      emitParts(currentParts, { hour: toHour24(hour12, period) });
    }
  };

  const handleMinuteChange = (event) => {
    const digits = event.target.value.replace(/\D/g, "").slice(0, 2);
    setMinuteText(digits);
    const minute = Number(digits);
    if (digits !== "" && minute <= 59) {
      emitParts(currentParts, { minute });
    }
  };

  const commitTime = (unit) => {
    if (unit === "hour") {
      const hour12 = normalizeHour12(hourText, toHour12(currentParts.hour));
      setHourText(pad2(hour12));
      emitParts(currentParts, { hour: toHour24(hour12, period) });
      return;
    }
    const minute = clampNumber(minuteText, 59, currentParts.minute);
    setMinuteText(pad2(minute));
    emitParts(currentParts, { minute });
  };

  const stepTime = (unit, delta) => {
    const hour =
      unit === "hour" ? (currentParts.hour + delta + 24) % 24 : currentParts.hour;
    const minute =
      unit === "minute" ? (currentParts.minute + delta + 60) % 60 : currentParts.minute;
    setHourText(pad2(toHour12(hour)));
    setMinuteText(pad2(minute));
    setPeriod(hour >= 12 ? "PM" : "AM");
    emitParts(currentParts, { hour, minute });
  };

  const selectPeriod = (nextPeriod) => {
    const hour12 = normalizeHour12(hourText, toHour12(currentParts.hour));
    setHourText(pad2(hour12));
    setPeriod(nextPeriod);
    emitParts(currentParts, { hour: toHour24(hour12, nextPeriod) });
  };

  const onTimeKeyDown = (event, unit) => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      stepTime(unit, 1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      stepTime(unit, -1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    }
  };

  const onTriggerKeyDown = (event) => {
    if (disabled) return;
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      close({ blur: false });
      return;
    }
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) {
        close({ blur: false });
      } else {
        openPicker();
      }
    }
  };

  const onPopoverKeyDown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close({ blur: true });
      triggerRef.current?.focus();
    }
  };

  const todayParts = partsFromDate(new Date());
  const todayKey = dateKey(todayParts.year, todayParts.month, todayParts.day);
  const selectedKey = parsed ? dateKey(parsed.year, parsed.month, parsed.day) : null;

  const firstWeekday = (new Date(view.year, view.month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const cells = Array.from({ length: cellCount }, (_, index) => {
    const date = new Date(view.year, view.month, 1 - firstWeekday + index);
    return {
      year: date.getFullYear(),
      month: date.getMonth(),
      day: date.getDate(),
      outside: date.getMonth() !== view.month,
    };
  });

  return (
    <div className={`dtp ${className}`.trim()} data-invalid={invalid || undefined} style={style}>
      <button
        type="button"
        id={id}
        ref={triggerRef}
        className="dtp-trigger"
        disabled={disabled}
        role="combobox"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-required={ariaRequired || undefined}
        aria-label={ariaLabel}
        onClick={() => (open ? close({ blur: false }) : openPicker())}
        onKeyDown={onTriggerKeyDown}
      >
        <Icon name="calendar" size={15} />
        <span className={`dtp-value ${parsed ? "" : "is-placeholder"}`.trim()}>
          {parsed ? formatDisplay(parsed) : placeholder}
        </span>
        <Icon name="chevd" size={14} className="dtp-chev" />
      </button>

      {open && popStyle && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popRef}
              id={popoverId}
              className="dtp-pop"
              style={popStyle}
              role="dialog"
              aria-label="Choose date and time"
              tabIndex={-1}
              onKeyDown={onPopoverKeyDown}
            >
              <div className="dtp-head">
                <button
                  type="button"
                  className="dtp-nav"
                  aria-label={viewMode === "years" ? "Previous years" : "Previous month"}
                  onClick={() => (viewMode === "years" ? shiftYearPage(-1) : shiftMonth(-1))}
                >
                  <Icon name="chevl" size={15} />
                </button>

                {viewMode === "years" ? (
                  <div className="dtp-range" aria-live="polite">
                    {yearPageStart} – {yearPageStart + 11}
                  </div>
                ) : (
                  <div className="dtp-title" aria-live="polite">
                    <span className="dtp-month">
                      {MONTH_NAME_FORMAT.format(new Date(view.year, view.month, 1))}
                    </span>
                    <button
                      type="button"
                      className="dtp-year"
                      aria-label={`Choose year, currently ${view.year}`}
                      onClick={openYears}
                    >
                      {view.year}
                      <Icon name="chevd" size={12} />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  className="dtp-nav"
                  aria-label={viewMode === "years" ? "Next years" : "Next month"}
                  onClick={() => (viewMode === "years" ? shiftYearPage(1) : shiftMonth(1))}
                >
                  <Icon name="chevr" size={15} />
                </button>
              </div>

              {viewMode === "years" ? (
                <div className="dtp-years" role="group" aria-label="Choose a year">
                  {Array.from({ length: 12 }, (_, index) => yearPageStart + index).map((year) => {
                    const isSelected = year === view.year;
                    return (
                      <button
                        key={year}
                        type="button"
                        className={`dtp-year-cell ${isSelected ? "is-selected" : ""}`.trim()}
                        aria-pressed={isSelected}
                        onClick={() => selectYear(year)}
                      >
                        {year}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <>
                  <div className="dtp-week" aria-hidden="true">
                    {WEEKDAYS.map((weekday) => (
                      <span key={weekday}>{weekday}</span>
                    ))}
                  </div>

                  <div className="dtp-grid" role="group" aria-label="Choose a date">
                    {cells.map((cell) => {
                      const key = dateKey(cell.year, cell.month, cell.day);
                      const isSelected = key === selectedKey;
                      const isToday = key === todayKey;
                      const date = new Date(cell.year, cell.month, cell.day);
                      return (
                        <button
                          key={key}
                          type="button"
                          className={[
                            "dtp-day",
                            cell.outside ? "is-outside" : "",
                            isToday ? "is-today" : "",
                            isSelected ? "is-selected" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          aria-label={DAY_LABEL_FORMAT.format(date)}
                          aria-pressed={isSelected}
                          aria-current={isToday ? "date" : undefined}
                          onClick={() => selectDay(cell)}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>

                  <div className="dtp-foot">
                <button type="button" className="dtp-quick" onClick={pickToday}>
                  Today
                </button>

                <div className="dtp-time" role="group" aria-label="Time">
                  <input
                    className="dtp-time-input"
                    value={hourText}
                    inputMode="numeric"
                    autoComplete="off"
                    aria-label="Hour (12-hour)"
                    onChange={handleHourChange}
                    onBlur={() => commitTime("hour")}
                    onKeyDown={(event) => onTimeKeyDown(event, "hour")}
                  />
                  <span className="dtp-time-sep" aria-hidden="true">
                    :
                  </span>
                  <input
                    className="dtp-time-input"
                    value={minuteText}
                    inputMode="numeric"
                    autoComplete="off"
                    aria-label="Minute"
                    onChange={handleMinuteChange}
                    onBlur={() => commitTime("minute")}
                    onKeyDown={(event) => onTimeKeyDown(event, "minute")}
                  />
                  <div className="dtp-period" role="group" aria-label="AM or PM">
                    {["AM", "PM"].map((option) => (
                      <button
                        key={option}
                        type="button"
                        className={`dtp-period-btn ${period === option ? "is-active" : ""}`.trim()}
                        aria-pressed={period === option}
                        onClick={() => selectPeriod(option)}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  className="dtp-done"
                  onClick={() => {
                    close({ blur: true });
                    triggerRef.current?.focus();
                  }}
                >
                  Done
                </button>
                  </div>
                </>
              )}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
