import type { GraphNode } from "./graph";

type Node = GraphNode & { x?: number; y?: number; vx?: number; vy?: number };

/** Keep the tagged cluster centred and loose inspirations on a nearby outer rim. */
export function clusterPull(strength: number, gap: number, showTags: boolean) {
  let core: Node[] = [], loose: Node[] = [];
  const force = (alpha: number) => {
    let radius = 0;
    for (const n of core) {
      const x = n.x ?? 0, y = n.y ?? 0;
      radius = Math.max(radius, Math.hypot(x, y));
      n.vx = (n.vx ?? 0) - x * strength * alpha;
      n.vy = (n.vy ?? 0) - y * strength * alpha;
    }
    loose.forEach((n, index) => {
      const x = n.x ?? 0, y = n.y ?? 0, distance = Math.hypot(x, y);
      const angle = distance ? Math.atan2(y, x) : index * Math.PI * 2 / loose.length;
      const target = core.length ? radius + gap : 0;
      const k = Math.max(strength * 4, 0.16) * alpha;
      n.vx = (n.vx ?? 0) + (Math.cos(angle) * target - x) * k;
      n.vy = (n.vy ?? 0) + (Math.sin(angle) * target - y) * k;
    });
  };
  force.initialize = (nodes: Node[]) => {
    core = []; loose = [];
    for (const n of nodes) {
      (n.kind === "item" && (!n.item?.tags.length || (showTags && !n.degree)) ? loose : core).push(n);
    }
  };
  return force;
}
