precision highp float;

in vec3 vWorldPosition;
out vec4 fragColor;
uniform float uTime;
uniform float uThicknessMin; // nm, thinnest film (drained crest)
uniform float uThicknessMax; // nm, thickest film (lower dome)
uniform float uNoiseScale;    // frequency of the swirls and bands
uniform float uIOR;
uniform vec2 uWindVector;
uniform float uAirGustStrength;
uniform float uAirGustFrequency;
uniform float uStreakScale;
uniform float uTurbulence;
uniform float uBackWallStrength;
uniform float uExposure;
uniform float uFocalDistance;
uniform float uBlurRadius;
uniform float uTurbulenceScale; // size of the flow that stretches the film into tendrils
uniform float uStretchFactor;   // how far the film is warped and stretched along the flow
uniform float uFocalSharpness;  // how tightly the rim softening hugs the edge
uniform float uColorSaturation; // iridescence saturation: 1 as computed; higher more vivid
uniform float uSoftboxSize;      // angular radius of the overhead softbox, radians
uniform float uSoftboxIntensity; // brightness of the softbox reflection
uniform float uAmbient;          // light away from the softbox: low for dark-room contrast
uniform float uBrandMix;         // 0 pure spectral colour, 1 fully on the brand gradient
uniform float uEdgeBlur;         // how far the edge fades into the background
uniform vec3 uBrand[6];          // brand gradient round the hue wheel: coral, orange, peach, light blue, blue, pink (linear)

const float PI = 3.14159265359;

float hash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

// Value noise and its analytic gradient: no finite-difference sampling for curl.
vec4 noiseDerivative(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
  float a = hash(i), b = hash(i + vec3(1, 0, 0));
  float c = hash(i + vec3(0, 1, 0)), d = hash(i + vec3(1, 1, 0));
  float e = hash(i + vec3(0, 0, 1)), g = hash(i + vec3(1, 0, 1));
  float h = hash(i + vec3(0, 1, 1)), j = hash(i + vec3(1, 1, 1));
  float x0 = mix(a, b, u.x), x1 = mix(c, d, u.x);
  float x2 = mix(e, g, u.x), x3 = mix(h, j, u.x);
  float y0 = mix(x0, x1, u.y), y1 = mix(x2, x3, u.y);
  return vec4(
    mix(mix(b - a, d - c, u.y), mix(g - e, j - h, u.y), u.z) * du.x,
    mix(x1 - x0, x3 - x2, u.z) * du.y,
    (y1 - y0) * du.z,
    mix(y0, y1, u.z)
  );
}

float fbm(vec3 p) {
  float value = 0.0, amplitude = 0.57;
  for (int i = 0; i < 3; i++) {
    value += amplitude * noiseDerivative(p).w;
    p = p.yzx * 2.03 + vec3(4.7, 9.2, 1.3);
    amplitude *= 0.47;
  }
  return value;
}

// Curl of a 3D vector potential, summed at two scales. Project onto the sphere's tangent plane below.
vec3 curlNoise(vec3 p, float time) {
  vec3 result = vec3(0.0);
  float amplitude = 0.62;
  for (int octave = 0; octave < 2; octave++) {
    vec3 at = p + vec3(time * 0.08, -time * 0.055, time * 0.04);
    vec3 dx = noiseDerivative(at).xyz;
    vec3 dy = noiseDerivative(at + vec3(17.3, 3.1, 9.2)).xyz;
    vec3 dz = noiseDerivative(at + vec3(5.7, 21.4, 1.8)).xyz;
    result += amplitude * vec3(dz.y - dy.z, dx.z - dz.x, dy.x - dx.y);
    p = p.yzx * 2.07 + 11.8;
    amplitude *= 0.5;
  }
  return result;
}

vec3 velocity(vec3 p, float time, float seed) {
  float gust = 0.5 + 0.5 * sin(time * uAirGustFrequency + p.x * 2.7 + seed);
  gust *= 0.6 + 0.4 * sin(time * uAirGustFrequency * 0.63 - p.y * 4.0);
  vec3 wind = vec3(uWindVector.x, uWindVector.y, 0.0);
  wind *= 1.0 + uAirGustStrength * gust * (0.5 + 0.5 * p.y);
  wind.y += uAirGustStrength * 0.025 * sin(time * 0.27 + p.x * 4.0);
  vec3 flow = wind + curlNoise(p * 2.2 + seed, time) * (0.13 * uTurbulence);
  flow += vec3(0.0, -0.015, 0.0); // drainage without changing the geometric surface
  return flow - p * dot(p, flow);
}

// A bounded, stateless backtrace, not a Navier–Stokes solver. Independent seeds give the far wall its own flow.
vec3 advect(vec3 point, float time, float seed) {
  vec3 p = point;
  const float dt = 0.55;
  for (int step = 0; step < 3; step++) {
    p = normalize(p - velocity(p, time - float(step) * dt, seed) * dt);
  }
  float drift = time * uWindVector.x * 0.2;
  p.xz = mat2(cos(drift), -sin(drift), sin(drift), cos(drift)) * p.xz;
  return p;
}

float thickness(vec3 point, float time, float seed, float detail) {
  vec3 p = advect(point, time, seed);
  // Gravity layers the lower dome in smooth horizontal bands; towards the drained crest, Marangoni vortices take over.
  float upper = smoothstep(0.62, 0.92, p.y);
  // Ink-in-water tendrils up top: warp the film along a curl flow, then squeeze it along the flow direction.
  vec3 flow = curlNoise(p * uTurbulenceScale * uNoiseScale + seed, time * 0.1);
  flow -= p * dot(p, flow);
  vec3 along = normalize(flow + 1e-5);
  vec3 warped = p + flow * uStretchFactor * 0.35;
  vec3 torn = normalize(warped - along * dot(warped - p, along) * 0.5 - along * dot(p, along) * (1.0 - 1.0 / (1.0 + uStretchFactor)));
  p = normalize(mix(p, torn, upper));
  float latitude = asin(clamp(p.y, -0.9999, 0.9999));
  vec3 coordinates = vec3(p.x * 0.9, latitude * 2.7, p.z * 0.9 + seed) * uNoiseScale;
  float warp = fbm(coordinates + vec3(0.0, time * 0.012, 0.0));
  float fold = fbm(coordinates * 1.65 + warp * 2.3 + 7.1);
  // Horizontal bands along Y (lines of latitude), only gently bent low down, fully warped near the crest.
  float bend = mix(0.25, 1.0, upper);
  float bandPhase = latitude * 10.0 * uNoiseScale + (warp * 5.5 + fold * 2.4) * bend + sin(p.x * 1.4) * 0.5 * bend;
  float bands = sin(bandPhase) * 0.65 + sin(bandPhase * 0.43 + fold * 4.0 * bend) * 0.35;
  float threadPhase = (latitude * 90.0 + warp * 75.0 + fold * 28.0) * uStreakScale * uNoiseScale;
  float antialias = 1.0 - smoothstep(0.4, 2.0, fwidth(threadPhase));
  float threads = sin(threadPhase) + sin(threadPhase * 1.91 + warp * 3.0) * 0.35;
  // Drainage: thickest low on the dome, thinnest at the crest.
  float nm = mix(uThicknessMax, uThicknessMin, smoothstep(0.55, 1.0, p.y)) /* over the visible cap */ + bands * 140.0 + (fold - 0.5) * 140.0 * bend;
  nm += threads * 20.0 * detail * antialias * upper;
  // Newton black film nucleates in the thinnest film near the top.
  float blackPatch = smoothstep(0.79, 0.9, fbm(p * 4.7 + seed + vec3(0.0, time * 0.018, 0.0)));
  nm = mix(nm, 4.0, blackPatch * smoothstep(0.35, 0.9, p.y));
  return max(2.0, nm);
}

vec3 fresnel(float cosI) {
  cosI = max(cosI, 0.0001);
  float cosT = sqrt(1.0 - (1.0 - cosI * cosI) / (uIOR * uIOR));
  float rs = (cosI - uIOR * cosT) / (cosI + uIOR * cosT);
  float rp = (uIOR * cosI - cosT) / (uIOR * cosI + cosT);
  return vec3(rs * rs, rp * rp, cosT);
}

float reflectance(float nm, float wavelength, vec3 optics) {
  // Air–water–air film: one phase inversion. Airy form includes internal film reflections.
  float halfPhase = 2.0 * PI * uIOR * nm * optics.z / wavelength;
  vec2 interference = 4.0 * optics.xy * pow(sin(halfPhase), 2.0);
  vec2 polarized = interference / max(pow(vec2(1.0) - optics.xy, vec2(2.0)) + interference, vec2(0.0001));
  return (polarized.x + polarized.y) * 0.5;
}

// Thin-film colour at three wavelengths (red 650, green 510, blue 475 nm). Optical path difference
// OPD = 2·n·t·cosθr; with Stokes' half-wave flip at the outer surface, each wavelength reflects ∝ sin²(π·OPD/λ)
// (Airy form, see reflectance). Three pure wavelengths keep the colours saturated: gold, magenta, electric blue, cyan.
// The far wall's reflection is added through the front film.
vec3 filmColor(float frontNm, float backNm, vec3 frontOptics, vec3 backOptics) {
  const vec3 lambda = vec3(650.0, 510.0, 475.0);
  vec3 rgb;
  for (int i = 0; i < 3; i++) {
    float front = reflectance(frontNm, lambda[i], frontOptics);
    float back = reflectance(backNm, lambda[i], backOptics) * uBackWallStrength;
    rgb[i] = front + pow(1.0 - front, 2.0) * back / max(1.0 - front * back, 0.001);
  }
  return rgb;
}

// Moves a colour's hue onto the brand gradient, keeping its brightness and (lifted) saturation from the physics.
vec3 brandHue(float h) {
  float at[8] = float[8](0.0, 32.0, 62.0, 130.0, 200.0, 285.0, 330.0, 360.0);
  vec3 c[8] = vec3[8](uBrand[0], uBrand[1], uBrand[2], uBrand[3], uBrand[4], uBrand[5], uBrand[5], uBrand[0]);
  int i = 0;
  for (int k = 0; k < 7; k++) if (h >= at[k]) i = k;
  return mix(c[i], c[i + 1], smoothstep(at[i], at[i + 1], h));
}
vec3 toBrand(vec3 rgb) {
  float hi = max(rgb.r, max(rgb.g, rgb.b)), lo = min(rgb.r, min(rgb.g, rgb.b)), delta = hi - lo;
  if (delta < 1e-5) return rgb;
  float hue = hi == rgb.r ? mod((rgb.g - rgb.b) / delta, 6.0) : hi == rgb.g ? (rgb.b - rgb.r) / delta + 2.0 : (rgb.r - rgb.g) / delta + 4.0;
  vec3 brand = brandHue(hue * 60.0);
  float luma = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  // Brand colours keep most of their own brightness; the film only shades them (30%), so cancelled light reads as a
  // softer brand colour instead of brown or plum.
  brand *= mix(1.0, luma / max(dot(brand, vec3(0.2126, 0.7152, 0.0722)), 1e-4), 0.3);
  return mix(vec3(luma), brand, pow(delta / max(hi, 1e-4), 0.6));
}

void main() {
  vec3 normal = normalize(vWorldPosition);
  vec3 incident = normalize(vWorldPosition - cameraPosition);
  float facing = max(dot(normal, -incident), 0.0);
  // Fine detail everywhere the surface faces the lens; it fades only at grazing angles, matching the rim-only blur.
  float detail = pow(smoothstep(0.15, 0.35, facing), uFocalSharpness);
  float frontNm = thickness(normal, uTime, 0.0, detail);

  // Two Snell interfaces through a nanometre film, then a ray–sphere hit on the far wall.
  vec3 inWater = refract(incident, normal, 1.0 / uIOR);
  vec3 inAir = refract(inWater, normal, uIOR);
  // Unit radius corresponds to a 5 mm bubble. A parallel film's angular refraction cancels, but leaves a lateral offset.
  vec3 origin = vWorldPosition + inWater * (frontNm / 5000000.0) - normal * 0.00001;
  float projection = dot(origin, inAir);
  float travel = -projection + sqrt(max(0.0, projection * projection - dot(origin, origin) + 1.0));
  vec3 backNormal = normalize(origin + inAir * travel);
  float backNm = thickness(backNormal, uTime * 0.77 + 9.0, 13.7, detail); // sharp too, with its own parallax
  vec3 frontOptics = fresnel(facing), backOptics = fresnel(abs(dot(backNormal, inAir)));
  vec3 radiance = filmColor(frontNm, backNm, frontOptics, backOptics);
  radiance = mix(radiance, toBrand(radiance), uBrandMix); // the physics decides where colours change; the brand picks them
  // Studio softbox overhead: a bubble shows its colours where it mirrors a light, so the reflection of a broad, soft
  // area light floods the dome's upper arc and the rest falls off into the dark room.
  vec3 mirrored = reflect(incident, normal);
  float softbox = smoothstep(cos(uSoftboxSize), 1.0, dot(mirrored, normalize(vec3(0.0, 1.0, -0.2))));
  radiance *= mix(uAmbient, uSoftboxIntensity, softbox);
  float grey = dot(radiance, vec3(0.2126, 0.7152, 0.0722));
  radiance = max(mix(vec3(grey), radiance, uColorSaturation), 0.0);
  float energy = dot(radiance, vec3(0.2126, 0.7152, 0.0722));
  // Newton black film transmits into the dark background; no painted-on black spots or ridged highlights.
  float blackFilm = smoothstep(4.0, 15.0, frontNm);
  // No flat grey border: the edge simply fades out where the surface turns away.
  float alpha = clamp(0.15 + sqrt(max(energy, 0.0)) * 1.3, 0.0, 0.95);
  alpha *= blackFilm * smoothstep(0.0, 0.12 + 0.25 * uEdgeBlur, facing); // a long, soft fade into the dark
  radiance = vec3(1.0) - exp(-radiance * uExposure);
  fragColor = vec4(radiance, alpha);
}
