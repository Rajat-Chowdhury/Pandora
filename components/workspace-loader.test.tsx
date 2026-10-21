import { renderToString } from "react-dom/server";
import React from "react";
import { expect, test, vi } from "vitest";
vi.stubGlobal("React", React);
vi.mock("@/components/ui/breathe", () => ({ Breathe: () => null }));
vi.mock("@/lib/loading-progress", () => import("../lib/loading-progress"));
import { WorkspaceLoader, WorkspaceScreen } from "./workspace-loader";

test("one persistent screen loader replaces every nested loading phase", () => {
  const html = renderToString(<WorkspaceScreen><WorkspaceLoader label="Loading data" /><WorkspaceLoader label="Importing graph" /><WorkspaceLoader label="Arranging graph" /></WorkspaceScreen>);
  expect(html.match(/workspace-loader-bar/g)).toHaveLength(1);
  expect(html.match(/Setting up your workspace/g)).toHaveLength(1);
  expect(html).not.toContain("Loading data");
  expect(html).not.toContain("Importing graph");
  expect(html).not.toContain("Arranging graph");
  expect(html).toContain('visibility:hidden');
  expect(html).toContain('inert=""');
});
