/** Keep the usable viewport over the content; centre an axis when the graph is smaller than it. */
export function constrainGraphCenter(center: { x: number; y: number }, bounds: { x: number[]; y: number[] }, width: number, height: number, zoom: number, points: readonly { x?: number; y?: number }[]) {
  const axis = (value: number, range: number[], span: number) => {
    const half = Math.max(0, span) / (2 * zoom);
    const min = range[0] + half, max = range[1] - half;
    return min > max ? (range[0] + range[1]) / 2 : Math.max(min, Math.min(max, value));
  };
  const result = { x: axis(center.x, bounds.x, width), y: axis(center.y, bounds.y, height) };
  const halfX = Math.max(0, width) / (4 * zoom), halfY = Math.max(0, height) / (4 * zoom);
  let nearest: { x: number; y: number } | undefined, distance = Infinity;
  for (const point of points) {
    if (point.x === undefined || point.y === undefined) continue;
    const dx = Math.max(0, Math.abs(point.x - result.x) - halfX), dy = Math.max(0, Math.abs(point.y - result.y) - halfY);
    const d = dx * dx + dy * dy;
    if (!d) return result;
    if (d < distance) { distance = d; nearest = { x: point.x, y: point.y }; }
  }
  // Keep content in the central half rather than leaving one thumbnail barely visible at an empty corner.
  if (nearest) {
    result.x = Math.max(nearest.x - halfX, Math.min(nearest.x + halfX, result.x));
    result.y = Math.max(nearest.y - halfY, Math.min(nearest.y + halfY, result.y));
  }
  return result;
}
/** A dragged node and its label/thumbnail must remain clear of the frame and dock. */
export function constrainGraphDrag(point: { x: number; y: number }, bounds: { left: number; top: number; right: number; bottom: number }) {
  const axis = (value: number, min: number, max: number) => min > max ? (min + max) / 2 : Math.max(min, Math.min(max, value));
  return { x: axis(point.x, bounds.left, bounds.right), y: axis(point.y, bounds.top, bounds.bottom) };
}

