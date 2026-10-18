export const DELETE_UNDO_MS = 10_000;

/** Defer the destructive action so Undo preserves the original record and its links. */
export function deferDelete(commit: () => void) {
  let pending = true;
  const timer = setTimeout(() => {
    pending = false;
    commit();
  }, DELETE_UNDO_MS);
  return () => {
    if (!pending) return false;
    pending = false;
    clearTimeout(timer);
    return true;
  };
}
