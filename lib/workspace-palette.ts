// Lovable's supplied glow stops, mirrored in globals.css for CSS effects.
// The landing footer's pale peach (--workspace-peach) closes the brand gradient (D-235); keep it last, callers destructure by position.
export const WORKSPACE_MESH_COLORS = ["#82BCFF", "#2483FF", "#FF66F4", "#FF3029", "#FE7B02", "#FFDED2"];
export const WORKSPACE_AURORA_COLORS = WORKSPACE_MESH_COLORS.slice(0, 5);
export const AI_PROVIDER_COLORS = { openai: "#10A37F", groq: "#F55036" };
// Transparent stops leave dark space between the ambient colour pockets.
export const WORKSPACE_AMBIENT_COLORS = ["rgba(0,0,0,0)", WORKSPACE_AURORA_COLORS[1], "rgba(0,0,0,0)", WORKSPACE_AURORA_COLORS[0], "rgba(0,0,0,0)", WORKSPACE_AURORA_COLORS[2], WORKSPACE_AURORA_COLORS[3], WORKSPACE_AURORA_COLORS[4], "rgba(0,0,0,0)"];
