import Image from "next/image";

/* Icon paths copied from the design prototype (KYAU-Admin-Dashboard.html). */
const ICONS = {
  overview:
    '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  events:
    '<rect x="3.2" y="4.8" width="17.6" height="15.6" rx="2.6"/><path d="M8 2.8v4M16 2.8v4M3.2 10h17.6"/><path d="m9.6 15 1.8 1.8 3.4-3.4"/>',
  registrations:
    '<path d="M4 8.2V6.4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1.8a2.4 2.4 0 0 0 0 4.4v1.8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1.8a2.4 2.4 0 0 0 0-4.4Z"/><path d="M13.5 6.4v8.2" stroke-dasharray="1.6 2"/>',
  payments:
    '<rect x="2.6" y="6" width="18.8" height="12" rx="2.6"/><circle cx="12" cy="12" r="2.6"/><path d="M6.2 9.6v.1M17.8 14.4v.1"/>',
  scan: '<path d="M3.5 8.5V5.5a2 2 0 0 1 2-2h3M15.5 3.5h3a2 2 0 0 1 2 2v3M20.5 15.5v3a2 2 0 0 1-2 2h-3M8.5 20.5h-3a2 2 0 0 1-2-2v-3"/><path d="M3.5 12h17"/>',
  certificate: '<circle cx="12" cy="9" r="5.2"/><path d="m8.6 13.4-1.2 6.4 4.6-2.4 4.6 2.4-1.2-6.4"/>',
  feedback:
    '<path d="M20.5 12.4c0 3.8-3.8 6.9-8.5 6.9-1 0-2-.1-2.9-.4L4 20.6l1.5-3.6A6.6 6.6 0 0 1 3.5 12.4C3.5 8.6 7.3 5.5 12 5.5s8.5 3.1 8.5 6.9Z"/><path d="M8.6 12.4h.1M12 12.4h.1M15.4 12.4h.1"/>',
  departments:
    '<rect x="4.4" y="3" width="15.2" height="18" rx="2.2"/><path d="M9 7.4h1.2M13.8 7.4H15M9 11.4h1.2M13.8 11.4H15M9 15.4h1.2M13.8 15.4H15"/>',
  users:
    '<circle cx="9.2" cy="8.4" r="3.6"/><path d="M2.8 20c.8-3.4 3.3-5.4 6.4-5.4s5.6 2 6.4 5.4"/><path d="M16 4.9a3.4 3.4 0 0 1 0 6.6M17.8 14.9c2 .8 3.3 2.6 3.8 5.1"/>',
  committee:
    '<circle cx="9" cy="7.6" r="3"/><path d="M3.4 19.4c.7-3.1 2.9-4.9 5.6-4.9s4.9 1.8 5.6 4.9"/><circle cx="17" cy="8.6" r="2.4"/><path d="M15.6 14.2c2.3.2 4 1.9 4.6 4.6"/>',
  categories:
    '<path d="M3.6 12.1V4.7a1.1 1.1 0 0 1 1.1-1.1h7.4l8.3 8.3-8.5 8.5-8.3-8.3Z"/><circle cx="8.1" cy="8.1" r="1.4"/>',
  reports: '<path d="M4 3.8v16.4h16"/><path d="M8.4 16.4v-4.2M12.4 16.4V7.6M16.4 16.4v-6.2"/>',
  audit: '<path d="M3.6 12a8.4 8.4 0 1 0 2.6-6.1L3.6 8.4"/><path d="M3.6 3.6v4.8h4.8"/><path d="M12 7.8v4.4l3 1.8"/>',
  settings: '<path d="M3.8 7.2h8.6M17.2 7.2h3M3.8 16.8h3.4M11.8 16.8h8.4"/><circle cx="15" cy="7.2" r="2.2"/><circle cx="9.2" cy="16.8" r="2.2"/>',
  search: '<circle cx="11" cy="11" r="6.6"/><path d="m19.8 19.8-4-4"/>',
  bell: '<path d="M6.2 9.2a5.8 5.8 0 1 1 11.6 0c0 6.2 2.4 7.6 2.4 7.6H3.8S6.2 15.4 6.2 9.2Z"/><path d="M10 20.2a2.1 2.1 0 0 0 4 0"/>',
  plus: '<path d="M12 5.2v13.6M5.2 12h13.6"/>',
  minus: '<path d="M5.2 12h13.6"/>',
  chevd: '<path d="m6.6 9.6 5.4 5.4 5.4-5.4"/>',
  chevr: '<path d="m9.6 6.6 5.4 5.4-5.4 5.4"/>',
  chevl: '<path d="m14.4 6.6-5.4 5.4 5.4 5.4"/>',
  back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
  x: '<path d="M6.6 6.6l10.8 10.8M17.4 6.6 6.6 17.4"/>',
  check: '<path d="m5 12.6 4.4 4.4L19 7.4"/>',
  more: '<circle cx="5.4" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="18.6" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  calendar: '<rect x="3.4" y="4.8" width="17.2" height="15.4" rx="2.4"/><path d="M8 2.8v4M16 2.8v4M3.4 10h17.2"/>',
  clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l3 1.8"/>',
  pin: '<path d="M12 20.6s-6.6-5.9-6.6-10.9a6.6 6.6 0 0 1 13.2 0c0 5-6.6 10.9-6.6 10.9Z"/><circle cx="12" cy="9.6" r="2.3"/>',
  user: '<circle cx="12" cy="8" r="3.9"/><path d="M4.6 20.4c.9-3.7 3.8-5.7 7.4-5.7s6.5 2 7.4 5.7"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.4"/><path d="m3.6 7 8.4 5.8L20.4 7"/>',
  phone: '<path d="M5.6 3.6h2.9l1.7 4.4-2.2 1.4a11 11 0 0 0 6.4 6.4l1.4-2.2 4.4 1.7v2.9a2 2 0 0 1-2 2A16.3 16.3 0 0 1 3.6 5.6a2 2 0 0 1 2-2Z"/>',
  edit: '<path d="M4 20h3.8L19 8.8a2.7 2.7 0 0 0-3.8-3.8L4 16.2V20Z"/><path d="m13.4 6.8 3.8 3.8"/>',
  trash: '<path d="M4 7h16M9.6 7V4.6h4.8V7M6.2 7l.9 12.4a1.4 1.4 0 0 0 1.4 1.3h7a1.4 1.4 0 0 0 1.4-1.3L17.8 7"/><path d="M10.2 11v5.4M13.8 11v5.4"/>',
  alert: '<path d="M10.4 4.4 2.9 17.4a1.9 1.9 0 0 0 1.6 2.9h14.9a1.9 1.9 0 0 0 1.6-2.9L13.6 4.4a1.9 1.9 0 0 0-3.2 0Z"/><path d="M12 9.4v4.2M12 16.9v.1"/>',
  info: '<circle cx="12" cy="12" r="8.4"/><path d="M12 11v5.2M12 7.9v.1"/>',
  arrowur: '<path d="M7.2 16.8 16.8 7.2M8.8 7.2h8v8"/>',
  arrowr: '<path d="M4.8 12h14.4M13.2 6l6 6-6 6"/>',
  download: '<path d="M12 3.8v11.4M7.6 11l4.4 4.4 4.4-4.4"/><path d="M4.2 15.4v3.2a2.4 2.4 0 0 0 2.4 2.4h10.8a2.4 2.4 0 0 0 2.4-2.4v-3.2"/>',
  upload: '<path d="M12 15.2V3.8M7.6 8.2 12 3.8l4.4 4.4"/><path d="M4.2 15.4v3.2a2.4 2.4 0 0 0 2.4 2.4h10.8a2.4 2.4 0 0 0 2.4-2.4v-3.2"/>',
  file: '<path d="M13.8 3.6H6.6a2 2 0 0 0-2 2v12.8a2 2 0 0 0 2 2h10.8a2 2 0 0 0 2-2V9L13.8 3.6Z"/><path d="M13.6 3.6V9h5.4"/>',
  image: '<rect x="3.2" y="4.4" width="17.6" height="15.2" rx="2.4"/><circle cx="8.6" cy="9.6" r="1.7"/><path d="m20.4 15.6-4.8-4.8-9.2 9.2"/>',
  shield: '<path d="M12 3.2 4.8 6.1v5.4c0 4.4 3.1 7.8 7.2 9.3 4.1-1.5 7.2-4.9 7.2-9.3V6.1L12 3.2Z"/>',
  key: '<circle cx="8.2" cy="15" r="4.3"/><path d="m11.3 11.9 8.5-8.5M16.8 6.4l2.4 2.4M14.4 8.8 16.4 10.8"/>',
  refresh: '<path d="M19.8 11a8 8 0 0 0-14.5-4.4L4 8M4 4.2v4h4M4.2 13a8 8 0 0 0 14.5 4.4L20 16M20 19.8v-4h-4"/>',
  undo: '<path d="M9 14.2 4.2 9.4 9 4.6"/><path d="M4.2 9.4h10.4a5.4 5.4 0 0 1 0 10.8H11"/>',
  eye: '<path d="M2.6 12S6.2 5.6 12 5.6 21.4 12 21.4 12 17.8 18.4 12 18.4 2.6 12 2.6 12Z"/><circle cx="12" cy="12" r="2.9"/>',
  lock: '<rect x="5" y="10.4" width="14" height="10" rx="2.4"/><path d="M8.2 10.4V8a3.8 3.8 0 0 1 7.6 0v2.4"/>',
  logout: '<path d="M14.4 4.2H18a2 2 0 0 1 2 2v11.6a2 2 0 0 1-2 2h-3.6"/><path d="M9.4 16.4 4.8 12l4.6-4.4M4.8 12h10.4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.6v2.2M12 19.2v2.2M4.5 4.5 6 6M18 18l1.5 1.5M2.6 12h2.2M19.2 12h2.2M4.5 19.5 6 18M18 6l1.5-1.5"/>',
  moon: '<path d="M20 14.6A8.1 8.1 0 1 1 9.4 4a6.6 6.6 0 0 0 10.6 10.6Z"/>',
  filter: '<path d="M4 5h16l-6.3 7.4v5.4L10.3 19.6v-7.2L4 5Z"/>',
  grid: '<rect x="4" y="4" width="6.6" height="6.6" rx="1.8"/><rect x="13.4" y="4" width="6.6" height="6.6" rx="1.8"/><rect x="4" y="13.4" width="6.6" height="6.6" rx="1.8"/><rect x="13.4" y="13.4" width="6.6" height="6.6" rx="1.8"/>',
  sparkle: '<path d="M12 3.4 13.9 9a2 2 0 0 0 1.2 1.2l5.5 1.8-5.5 1.8a2 2 0 0 0-1.2 1.2L12 20.6l-1.9-5.6a2 2 0 0 0-1.2-1.2L3.4 12l5.5-1.8A2 2 0 0 0 10.1 9L12 3.4Z"/>',
  building:
    '<rect x="4.4" y="3" width="15.2" height="18" rx="2.2"/><path d="M9 7.4h1.2M13.8 7.4H15M9 11.4h1.2M13.8 11.4H15M9 15.4h1.2M13.8 15.4H15"/>',
  copy: '<rect x="8.4" y="8.4" width="11.8" height="11.8" rx="2.4"/><path d="M15.4 8.4V6a2.4 2.4 0 0 0-2.4-2.4H6a2.4 2.4 0 0 0-2.4 2.4v7a2.4 2.4 0 0 0 2.4 2.4h2.4"/>',
  send: '<path d="M20.6 3.4 10.2 13.8M20.6 3.4 14.2 20.6l-4-6.8-6.8-4 17.2-6.4Z"/>',
  play: '<path d="M7.6 4.6 18.4 12 7.6 19.4V4.6Z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2.4"/>',
  archive: '<rect x="3" y="4" width="18" height="4.4" rx="1.6"/><path d="M5 8.4v9.4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.4M10 12.4h4"/>',
  ticket:
    '<path d="M4 8.2V6.4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1.8a2.4 2.4 0 0 0 0 4.4v1.8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1.8a2.4 2.4 0 0 0 0-4.4Z"/><path d="M13.5 6.4v8.2" stroke-dasharray="1.6 2"/>',
  wallet:
    '<path d="M20.4 9.4V7.6a2 2 0 0 0-2-2H5.2a2.2 2.2 0 0 0 0 4.4h15.2a1.8 1.8 0 0 1 1.8 1.8v5.6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7.6"/><circle cx="16.6" cy="14.4" r="1.1" fill="currentColor" stroke="none"/>',
  approve: '<path d="M20.4 11.4V12a8.4 8.4 0 1 1-5-7.7"/><path d="m8.4 11.6 3.6 3.6L21 6.6"/>',
  reject: '<circle cx="12" cy="12" r="8.4"/><path d="m9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6"/>',
  waitlist: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l3 1.8"/>',
  qr: '<rect x="3.6" y="3.6" width="6.4" height="6.4" rx="1.4"/><rect x="14" y="3.6" width="6.4" height="6.4" rx="1.4"/><rect x="3.6" y="14" width="6.4" height="6.4" rx="1.4"/><path d="M14 14h3v3h-3zM20 14v.1M20 20v.1M17 20v.1M14 20h.1"/>',
  layers: '<path d="m12 3.6 8.4 4.4-8.4 4.4L3.6 8 12 3.6Z"/><path d="m3.6 12.4 8.4 4.4 8.4-4.4M3.6 16.4 12 20.8l8.4-4.4"/>',
  star: '<path d="m12 3.6 2.6 5.4 5.8.8-4.2 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.2-4.1 5.8-.8L12 3.6Z"/>',
  external: '<path d="M13.6 4.4h6v6M19.6 4.4 11 13"/><path d="M18.4 13.6v4.8a2 2 0 0 1-2 2H5.4a2 2 0 0 1-2-2V7.4a2 2 0 0 1 2-2h4.8"/>',
  note: '<path d="M5 4.4h14v10.2l-4.6 4.8H5V4.4Z"/><path d="M14.4 19.4v-4.6h4.4M8.6 9h6.8M8.6 12.4h4"/>',
};

export function Icon({ name = "info", size = 17, className = "" }) {
  return (
    <svg
      className={`i ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ICONS[name] ?? ICONS.info }}
    />
  );
}

/**
 * The official university event logo. Rendered inside the `.crest` tile so the
 * same asset is used in the shell, auth screens, landing page, error pages and
 * the splash loader.
 */
export function Crest({ size = 24, transparent = false }) {
  // Request a higher-resolution source than the CSS display size so the mark
  // stays sharp when the container scales it up (the login emblem renders the
  // logo much larger than the nominal size).
  const sourceSize = Math.max(size * 3, 64);
  return (
    <Image
      src={transparent ? "/kyau-event-transparent.png" : "/kyau-event.png"}
      alt=""
      aria-hidden="true"
      width={sourceSize}
      height={sourceSize}
      className="crest-logo"
      draggable={false}
    />
  );
}
