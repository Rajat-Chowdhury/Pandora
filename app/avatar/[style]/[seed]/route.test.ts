import { expect, test, vi } from "vitest";
vi.mock("@/lib/avatar", () => import("../../../../lib/avatar"));
import { GET } from "./route";
import { avatarChoices } from "../../../../lib/avatar";

test("selector thumbnails contain no animation while the portrait retains motion", async () => {
  const params = Promise.resolve({ style: "gaze", seed: "sprout" });
  const response = await GET(new Request("http://localhost/avatar/gaze/sprout?static=1"), { params });
  expect(response.status).toBe(200);
  expect(await response.text()).not.toContain("@keyframes");
  expect(await (await GET(new Request("http://localhost/avatar/gaze/sprout"), { params })).text()).toContain("@keyframes dbgaHop");
});

test("removed voxel styles return 404", async () => {
  for (const style of ["voxel-art", "voxel-bot"]) {
    expect((await GET(new Request("http://localhost/avatar/old"), { params: Promise.resolve({ style, seed: "ada" }) })).status).toBe(404);
  }
});

test("sixteen unique Pastel Wall Gaze SVGs include built-in reduced-motion-aware animation", async () => {
  const pictures = await Promise.all(avatarChoices().map(async value => {
    const [style, seed] = value.split("/");
    const response = await GET(new Request("http://localhost/avatar/" + value), { params: Promise.resolve({ style, seed }) });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/svg+xml");
    const svg = await response.text();
    expect(svg).toContain("dbgaHop");
    expect(svg).toContain("prefers-reduced-motion: no-preference");
    expect(svg).toMatch(/#(?:ffe3ea|e3edff|e2f5e9|fdf1d4|efe6ff)/);
    return svg;
  }));
  expect(new Set(pictures).size).toBe(16);
});
