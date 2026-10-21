let started: number | null = null;
let active = 0;
let reset: ReturnType<typeof setTimeout>;

/** Adjacent loading phases share one fill; a new operation starts fresh after a quiet gap. */
export function beginLoading() {
  clearTimeout(reset);
  if (!active && started === null) started = Date.now();
  active++;
  return Date.now() - started!;
}

export function endLoading() {
  active = Math.max(0, active - 1);
  if (!active) reset = setTimeout(() => { started = null; }, 750);
}
