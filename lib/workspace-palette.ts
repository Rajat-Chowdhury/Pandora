import { color } from "./color-tokens";

// The brand spectrum for WebGL shaders, in the same order as --brand-spectrum in app/colors.css (D-435).
export const WORKSPACE_MESH_COLORS: string[] = [color.brandDeep, color.brandBlue, color.brandSky, color.brandIce, color.brandLime, color.brandGold, color.brandOrange, color.brandRust];
// Transparent stops leave dark space between the ambient colour pockets; MeshGradient takes at most 10 colours.
export const WORKSPACE_AMBIENT_COLORS = [color.shaderClear, ...WORKSPACE_MESH_COLORS.slice(0, 4), color.shaderClear, ...WORKSPACE_MESH_COLORS.slice(4)];
