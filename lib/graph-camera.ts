/** Keep the usable viewport over the content; centre an axis when the graph is smaller than it. */
export function constrainGraphCenter(center: { x: number; y: number }, bounds: { x: number[]; y: number[] }, width: number, height: number, zoom: number) {
  const axis = (value: number, range: number[], span: number) => {
    const half = Math.max(0, span) / (2 * zoom);
    const min = range[0] + half, max = range[1] - half;
    return min > max ? (range[0] + range[1]) / 2 : Math.max(min, Math.min(max, value));
  };
  return { x: axis(center.x, bounds.x, width), y: axis(center.y, bounds.y, height) };
}
