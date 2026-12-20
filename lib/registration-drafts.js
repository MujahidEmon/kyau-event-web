const STORAGE_PREFIX = "kyau:registration-drafts";
export const REGISTRATION_DRAFTS_EVENT = "kyau:registration-drafts-changed";

function storageKey(userId) {
  return `${STORAGE_PREFIX}:${userId || "anonymous"}`;
}

function readMap(userId) {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeMap(userId, map) {
  if (typeof window === "undefined") return;
  try {
    if (Object.keys(map).length > 0) {
      window.localStorage.setItem(storageKey(userId), JSON.stringify(map));
    } else {
      window.localStorage.removeItem(storageKey(userId));
    }
  } catch {
    // Storage may be unavailable (private mode/quota); drafts are best-effort.
  }
  window.dispatchEvent(new CustomEvent(REGISTRATION_DRAFTS_EVENT));
}

export function getRegistrationDrafts(userId) {
  return Object.values(readMap(userId)).sort(
    (a, b) => (b?.updatedAt ?? 0) - (a?.updatedAt ?? 0),
  );
}

export function getRegistrationDraft(userId, eventId) {
  if (!eventId) return null;
  return readMap(userId)[eventId] ?? null;
}

export function saveRegistrationDraft(userId, draft) {
  if (!draft?.eventId) return;
  const map = readMap(userId);
  map[draft.eventId] = draft;
  writeMap(userId, map);
}

export function clearRegistrationDraft(userId, eventId) {
  if (!eventId) return;
  const map = readMap(userId);
  if (!(eventId in map)) return;
  delete map[eventId];
  writeMap(userId, map);
}
