"use client";

import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Icon } from "./icons";

const MENU_MAX_HEIGHT = 288;
const MENU_GAP = 6;

function readOptions(children) {
  return Children.toArray(children)
    .filter(isValidElement)
    .map((child) => ({
      value: String(child.props.value ?? ""),
      label: child.props.children,
      disabled: Boolean(child.props.disabled),
    }));
}

/**
 * Themed replacement for a native `<select>`.
 *
 * The native popup cannot be styled, so the trigger and the listbox are custom.
 * The API mirrors a controlled select (`value` + `onChange(eventLike)`), which
 * keeps every existing call site and react-hook-form `Controller` unchanged.
 */
export function Select({
  id,
  name,
  value = "",
  onChange,
  onBlur,
  disabled = false,
  invalid = false,
  className = "",
  style,
  children,
  "aria-describedby": describedBy,
  "aria-required": ariaRequired,
  "aria-label": ariaLabel,
}) {
  const options = readOptions(children);
  const currentIndex = options.findIndex((option) => option.value === String(value));
  const current = currentIndex >= 0 ? options[currentIndex] : null;

  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const optionRefs = useRef([]);
  const listId = useId();
  const blurRef = useRef(onBlur);
  useEffect(() => {
    blurRef.current = onBlur;
  });

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [menuStyle, setMenuStyle] = useState(null);

  const firstEnabled = options.findIndex((option) => !option.disabled);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < MENU_MAX_HEIGHT && rect.top > spaceBelow;
    setMenuStyle({
      position: "fixed",
      left: rect.left,
      width: rect.width,
      zIndex: 450,
      maxHeight: Math.min(
        MENU_MAX_HEIGHT,
        Math.max(140, (openUp ? rect.top : spaceBelow) - MENU_GAP - 8),
      ),
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + MENU_GAP }
        : { top: rect.bottom + MENU_GAP }),
    });
  }, []);

  const close = useCallback(
    ({ blur = true } = {}) => {
      setOpen(false);
      if (blur) blurRef.current?.({ target: { name, value } });
    },
    [name, value],
  );

  const choose = (option) => {
    if (!option || option.disabled) return;
    onChange?.({ target: { name, value: option.value } });
    setOpen(false);
    triggerRef.current?.focus();
  };

  const openMenu = (index = currentIndex >= 0 ? currentIndex : firstEnabled) => {
    if (disabled) return;
    setActive(index);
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
        menuRef.current?.contains(event.target) ||
        triggerRef.current?.contains(event.target)
      ) {
        return;
      }
      close();
    };
    // A fixed menu would drift from its trigger; close instead of misplacing
    // it — but ignore scrolling inside the menu itself, which is expected.
    const onScroll = (event) => {
      if (menuRef.current?.contains(event.target)) return;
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
    if (open && menuStyle) {
      menuRef.current?.focus();
    }
  }, [open, menuStyle]);

  useEffect(() => {
    if (open) optionRefs.current[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const move = (direction) => {
    if (!options.length) return;
    let next = active;
    for (let step = 0; step < options.length; step += 1) {
      next = (next + direction + options.length) % options.length;
      if (!options[next].disabled) break;
    }
    setActive(next);
  };

  const onTriggerKeyDown = (event) => {
    if (disabled) return;
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      return;
    }
    if (event.key === "Tab" && open) {
      setOpen(false);
      return;
    }
    if (open) {
      onMenuKeyDown(event);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openMenu();
    }
  };

  const onMenuKeyDown = (event) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        move(1);
        break;
      case "ArrowUp":
        event.preventDefault();
        move(-1);
        break;
      case "Home":
        event.preventDefault();
        setActive(firstEnabled);
        break;
      case "End":
        event.preventDefault();
        setActive(options.length - 1);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        choose(options[active]);
        break;
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
        break;
      case "Tab":
        close({ blur: false });
        break;
      default:
        break;
    }
  };

  return (
    <div className={`sel ${className}`.trim()} data-invalid={invalid || undefined} style={style}>
      <button
        type="button"
        id={id}
        ref={triggerRef}
        className="sel-trigger"
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-describedby={describedBy}
        aria-required={ariaRequired || undefined}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        onClick={() => (open ? close({ blur: false }) : openMenu())}
        onKeyDown={onTriggerKeyDown}
      >
        <span className={`sel-value ${current ? "" : "is-placeholder"}`.trim()}>
          {current ? current.label : "Select…"}
        </span>
        <Icon name="chevd" size={14} />
      </button>

      {open && menuStyle && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menuRef}
              id={listId}
              className="sel-menu"
              style={menuStyle ?? undefined}
              role="listbox"
              tabIndex={-1}
              aria-labelledby={id}
              aria-activedescendant={
                active >= 0 ? `${listId}-option-${active}` : undefined
              }
              onKeyDown={onMenuKeyDown}
            >
              {options.map((option, index) => (
                <div
                  key={`${option.value}-${index}`}
                  ref={(node) => {
                    optionRefs.current[index] = node;
                  }}
                  id={`${listId}-option-${index}`}
                  role="option"
                  aria-selected={option.value === String(value)}
                  aria-disabled={option.disabled || undefined}
                  data-active={index === active || undefined}
                  className="sel-option"
                  onPointerEnter={() => setActive(index)}
                  onClick={() => choose(option)}
                >
                  <span className="sel-option-label">{option.label}</span>
                  {option.value === String(value) ? <Icon name="check" size={13} /> : null}
                </div>
              ))}
              {options.length === 0 ? (
                <div className="sel-option is-empty" aria-disabled="true">
                  No options
                </div>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
