/** Optical and motion controls; the unit sphere represents a 5 mm radius bubble. */
export const BUBBLE_CONTROLS = {
  uThicknessMin: 500, // nm at the crest (user-tuned 2026-10-21)
  uThicknessMax: 150, // nm lower down
  uNoiseScale: 3, // swirl and band frequency
  uIOR: 1.333,
  uWindVector: [0.065, 0.006] as const,
  uAirGustStrength: 0.65,
  uAirGustFrequency: 0.37,
  uStreakScale: 1.35,
  uTurbulence: 0.8,
  uBackWallStrength: 0.1, // the far wall adds its own colours; strong, they sum towards grey
  uExposure: 3.2, // lower than 6: no blown-out white across the centre
  uFocalDistance: 3.48, // camera-space world units
  uBlurRadius: 1.6, // bounded pixel circle of confusion, at the rim only
  uTurbulenceScale: 2.2, // flow size that stretches the film
  uStretchFactor: 1.2, // how far blobs are stretched into tendrils
  uFocalSharpness: 1, // rim softening: higher hugs the edge more tightly
  uColorSaturation: 1.1, // iridescence saturation: ~1 shows brand colours as they are
  uSoftboxSize: 2, // radians: a broad overhead area light
  uSoftboxIntensity: 1.5,
  uAmbient: 0.4, // away from the softbox: dark-room contrast
  uBrandMix: 0.95, // 0 pure spectral colour, 1 fully mapped onto the brand gradient
  uEdgeBlur: 1, // how far the rim softens and bleeds into the background
};

/** Seconds of film motion per real second. */
export const BUBBLE_FLOW_SPEED = 1.5;

export function bubbleResolution(width: number, height: number, deviceRatio: number, coarse: boolean) {
  const budget = coarse ? 260_000 : 650_000;
  const ratio = Math.min(deviceRatio, 1.5, Math.sqrt(budget / Math.max(1, width * height)));
  return { width: Math.max(1, Math.floor(width * ratio)), height: Math.max(1, Math.floor(height * ratio)) };
}
