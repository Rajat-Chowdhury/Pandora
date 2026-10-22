/** Writes typed or pasted text into the code boxes starting at `index`: digits only, in order, never past the end. */
export function fillDigits(digits: string[], index: number, text: string): { digits: string[]; focus: number } {
  const incoming = text.replace(/\D/g, "");
  // A whole code pasted into any box fills from the first box.
  const start = incoming.length >= digits.length ? 0 : index;
  const next = [...digits];
  let i = start;
  for (const d of incoming.slice(0, digits.length - start)) next[i++] = d;
  return { digits: next, focus: Math.min(i, digits.length - 1) };
}
