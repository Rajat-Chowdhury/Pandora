import { X } from "lucide-react";

/** Compact display/removal chip; the full tag editor keeps its separate colour picker. */
export function TagChip({ name, color, onRemove, disabled = false }: { name: string; color: string; onRemove?: () => void; disabled?: boolean }) {
  return <span className="inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5 text-[11px] leading-4">
    <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: color }} />
    {name}
    {onRemove && <button disabled={disabled} type="button" aria-label={`Remove tag ${name}`} className="rounded-full p-0.5 text-muted-foreground hover:text-foreground" onClick={onRemove}><X aria-hidden className="size-3" /></button>}
  </span>;
}
