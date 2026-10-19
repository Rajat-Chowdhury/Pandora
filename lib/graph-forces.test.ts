import { expect, test } from "vitest";
import { buildGraph, type GraphItem } from "./graph";
import { clusterPull } from "./graph-forces";

const item = (id: string, tags: string[]): GraphItem => ({ id, tags, title: id, url: `https://example.com/${id}`, host: "example.com", thumb: null });
const node = (id: string, tags: string[], x: number, degree = 1) => ({ id, kind: "item" as const, label: id, color: "", degree, item: item(id, tags), x, y: 0, vx: 0, vy: 0 });

test("loose links move outside the tagged cluster, including ones with manual links", () => {
  const tagged = node("tagged", ["motion"], 100);
  const untagged = node("untagged", [], 10);
  const force = clusterPull(0.02, 72, true);
  force.initialize([tagged, untagged]);
  force(1);
  expect(tagged.vx).toBe(-2);
  expect(untagged.vx).toBeGreaterThan(0);
  untagged.x = 300; untagged.vx = 0;
  force(1);
  expect(untagged.vx).toBeLessThan(0); // keep it nearby instead of drifting away
});

test("tag visibility does not turn tagged inspirations into loose links", () => {
  const tagged = node("tagged", ["motion"], 100, 0);
  const untagged = node("untagged", [], 10, 0);
  const force = clusterPull(0.02, 72, false);
  force.initialize([tagged, untagged]);
  force(1);
  expect(tagged.vx).toBeLessThan(0);
  expect(untagged.vx).toBeGreaterThan(0);
});

test("disconnected tagged links and coincident nodes receive finite outer targets", () => {
  const tagged = node("tagged", ["motion"], 100);
  const disconnected = node("disconnected", ["motion"], 0, 0);
  const force = clusterPull(0.02, 72, true);
  force.initialize([tagged, disconnected]);
  force(1);
  expect(disconnected.vx).toBeGreaterThan(0);
  expect(Number.isFinite(disconnected.vy)).toBe(true);
  force.initialize([disconnected]);
  disconnected.x = 100; disconnected.vx = 0;
  force(1);
  expect(disconnected.vx).toBeLessThan(0); // no cluster: keep an all-untagged library centred
});

test("hiding orphans still removes disconnected items from graph data", () => {
  const data = buildGraph([item("tagged", ["motion"]), item("loose", [])], new Map(), [], { showOrphans: false });
  expect(data.nodes.some((n) => n.id === "loose")).toBe(false);
});

test("nearby orphans target a narrow outer gap and distant ones return promptly", () => {
  const tagged = node("tagged", ["motion"], 100);
  const loose = node("loose", [], 125);
  const force = clusterPull(0.02, 24, true);
  force.initialize([tagged, loose]);
  force(1);
  expect(loose.vx).toBeCloseTo(-0.16); // target is 124, just outside the cluster
  loose.x = 123; loose.vx = 0;
  force(1);
  expect(loose.vx).toBeCloseTo(0.16);
  loose.x = 300; loose.vx = 0;
  force(1);
  expect(loose.vx).toBeCloseTo(-28.16);
  expect(tagged.vx).toBeCloseTo(-6); // ordinary cluster pull stays unchanged
});
