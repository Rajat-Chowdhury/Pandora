# Footer soap film

The runnable Three.js scene is `components/bubble-surface.tsx`, mounted lazily by `components/landing-bubble.tsx`. The footer keeps its existing layout and horizon framing. Rendering uses a smooth unit `SphereGeometry`, a perspective camera at `(0, 0, 4)` looking along the Z axis, and an offset crop of the sphere’s upper cap. The geometry is never flattened or displaced.

## Source files

- `public/shaders/bubble.vert.glsl`: unchanged spherical geometry and world position.
- `public/shaders/bubble.frag.glsl`: both film walls, spectral interference, wind and thickness advection.
- `public/shaders/bubble-dof.vert.glsl` and `bubble-dof.frag.glsl`: depth-texture lens blur and translucent edge filtering.
- `lib/bubble-config.ts`: palette and all tuning controls.

The GLSL files are served directly and loaded only on the first footer visit. They use Three.js `ShaderMaterial` with `GLSL3`; Three supplies the model/camera uniforms and `linearToOutputTexel` output conversion.

## Palette

`BUBBLE_PALETTE` reuses Pandora’s existing blue, pale blue, pink, coral, orange and peach tokens. `gradientTexture(stops)` accepts a list of CSS colours, interpolates in linear light, and uploads a 256 × 1 sRGB `DataTexture` to `uGradientMap`. This is option A from the supplied brief; it accommodates the six existing brand colours without discarding one to fit a five-colour array. To use a different brand gradient, change `BUBBLE_PALETTE`; no shader edits are required.

The optical calculation produces spectral radiance first. Hue is then mapped through the texture, preserving luminance and varying saturation; `uPaletteMix = 0` gives the unmapped spectrum and `1` gives the complete theme mapping.

## Controls

Edit `BUBBLE_CONTROLS`; hot reload applies changes in development.

| Uniform | Default | Purpose |
|---|---:|---|
| `uBaseThickness` | 480 nm | Mean film thickness before drainage and streak variations |
| `uIOR` | 1.333 | Constant water/soap refractive index |
| `uWindVector` | `[0.065, 0.006]` | Horizontal/vertical surface wind |
| `uAirGustStrength` | 0.65 | Local wind shear and acceleration |
| `uAirGustFrequency` | 0.37 | Gust frequency in shader time |
| `uStreakScale` | 1.35 | Fine horizontal lamination density |
| `uTurbulence` | 0.8 | Multiscale 3D curl strength |
| `uBackWallStrength` | 0.3 | Far-wall reflected illumination |
| `uExposure` | 6 | Artistic photographic exposure |
| `uPaletteMix` | 0.94 | Blend from spectral colour to brand palette |
| `uFocalDistance` | 3.48 | Focal plane in camera-space world units |
| `uBlurRadius` | 1.6 | Depth/grazing-angle defocus strength |

`uTime` is supplied by the renderer at 0.275 simulation seconds per real second, preserving the restrained speed of the previous footer. The unit sphere corresponds to a 5 mm bubble for the nanometre film refraction offset.

## Optical and fluid model

Each wavelength uses Snell’s law and the separate s/p Fresnel coefficients. The Airy thin-film expression includes the half-wave phase reversal at the outer air–water interface. Sixteen samples from 400–700 nm are integrated with a CIE XYZ fit and converted to linear RGB. Film below 15 nm fades toward a transparent black boundary.

The transmitted ray crosses the two approximately parallel interfaces of the front film, then intersects the sphere’s far wall. The far thickness field has an independent seed and time rate. Refraction through a nanometre parallel film mostly cancels its angular deflection; its physical lateral offset is very small. Independent far-wall patterns and the sphere’s actual perspective provide depth without inventing a thick refractive water ball.

Both thickness fields use iterative, tangent-plane backtracing through two octaves of 3D curl noise, plus gravity drainage and local time-varying wind. The initial field combines broad bands, FBM warping and antialiased fine threads. Coordinates remain continuous across the sphere. Foreshortening comes from projection and the actual normal/view dot product, rather than a painted flattening effect.

This is a bounded procedural flow model, **not a full Navier–Stokes simulation**. The spectral sampling, constant IOR, far-wall illumination strength and nine-tap depth blur are real-time approximations. Brand remapping and exposure are deliberate artistic operations, not claims of calibrated optical accuracy. No vertex displacement, normal-map ridges or metallic specular bumps are used.

## Rendering and lifecycle

The sphere renders into a colour/depth target, followed by a nine-tap depth-of-field pass. Filtering uses premultiplied colour to avoid dark fringes, then outputs straight alpha to a matching WebGL context. Drawing buffers are capped at 650,000 pixels on desktop and 260,000 on coarse-pointer devices; animation is limited to 24 fps. The scene is initialized on the first footer visit, retained while off screen, and paused off screen, in hidden tabs and under reduced motion. Geometry, materials, textures, targets and the renderer are disposed on unmount. Context loss or shader-loading failure restores the existing CSS horizon.

## References

- [Three.js ShaderMaterial](https://threejs.org/docs/pages/ShaderMaterial.html), [perspective view offsets](https://threejs.org/docs/pages/PerspectiveCamera.html), [render targets/depth textures](https://threejs.org/docs/pages/RenderTarget.html), and [colour management](https://threejs.org/manual/pages/color-management.html).
- [Belcour and Barla: varying thin-film iridescence](https://belcour.github.io/blog/research/publication/2017/05/01/brdf-thin-film.html).
- [Bridson, Hourihan and Nordenstam: Curl-Noise for Procedural Fluid Flow](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf).
- [Wyman, Sloan and Shirley: CIE XYZ analytic fits](https://research.nvidia.com/labs/rtr/publication/wyman2013simple/).
