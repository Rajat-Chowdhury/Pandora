// Links added while the device is offline wait here, on this device, until it's back online (D-103).
// shortcut: per-browser localStorage; a link added offline on one device isn't seen by another until that one syncs.
const KEY = "pandora:pending-adds";

const read = (): string[] => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((u): u is string => typeof u === "string") : [];
  } catch {
    return [];
  }
};

export function queueAdd(url: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set([...read(), url])]));
    return true;
  } catch {
    return false; // storage blocked: the caller says the link couldn't be kept
  }
}

/** Empties the queue and returns what was in it. */
export function takeQueued() {
  const list = read();
  try {
    localStorage.removeItem(KEY);
  } catch {
    return [];
  }
  return list;
}
