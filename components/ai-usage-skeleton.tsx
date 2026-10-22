export function AiUsageSkeleton({ description = true }: { description?: boolean }) {
  return <div role="status" aria-label="Loading AI usage" data-usage-skeleton>
    <span className="sr-only">Loading AI usage…</span>
    <div aria-hidden className={`${description ? "space-y-2" : "space-y-3"} motion-safe:animate-pulse`}>
      <div className="h-5 w-40 rounded bg-muted" />
      <div className="h-1.5 w-full rounded-full bg-muted" />
      {description && <div className="h-10 w-full rounded bg-muted sm:h-5" />}
    </div>
  </div>;
}
