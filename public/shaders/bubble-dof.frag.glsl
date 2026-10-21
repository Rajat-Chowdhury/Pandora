precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform vec2 uResolution;
uniform mat4 uInverseProjection;
uniform float uNear;
uniform float uFar;
uniform float uFocalDistance;
uniform float uBlurRadius;
uniform float uFocalSharpness; // higher = the blur hugs the rim more tightly
uniform float uEdgeBlur;       // how far in from the rim the blur reaches, and how much the edge bleeds outward

void main() {
  float depth = texture(uDepth, vUv).r;
  float viewZ = (uNear * uFar) / ((uFar - uNear) * depth - uFar);
  vec4 projected = uInverseProjection * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 ray = normalize(projected.xyz / projected.w);
  vec3 point = ray * (viewZ / min(ray.z, -0.0001)) + vec3(0.0, 0.0, 4.0);
  // Rim-only depth of field: the surface facing the lens (N·V > 0.35) stays crystal sharp; only where it curves away
  // at grazing angles (N·V < 0.15) does the circle of confusion open up.
  float facing = abs(dot(normalize(point), -ray));
  float rim = pow(1.0 - smoothstep(0.15, 0.35 + 0.25 * uEdgeBlur, facing), uFocalSharpness);
  float radius = clamp(rim * 4.0 * uBlurRadius * (1.0 + uEdgeBlur), 0.0, 18.0);
  // Background next to the bubble samples it too, so the outline bleeds softly into the dark.
  if (depth > 0.9999) radius = clamp(uBlurRadius * 3.0 * (1.0 + uEdgeBlur), 0.0, 18.0);
  vec2 texel = vec2(radius) / uResolution;
  // Premultiply before filtering so a translucent rim fades into the page without dark fringes.
  vec4 centre = texture(uColor, vUv);
  // Two rings of eight taps (the inner one offset by half a step), so a large radius stays smooth, not ringed.
  vec4 sum = vec4(centre.rgb * centre.a, centre.a) * 4.0;
  for (int i = 0; i < 16; i++) {
    float angle = float(i) * 0.7853981634 + (i >= 8 ? 0.3926990817 : 0.0);
    vec4 sampleColor = texture(uColor, vUv + vec2(cos(angle), sin(angle)) * texel * (i >= 8 ? 0.5 : 1.0));
    sum += vec4(sampleColor.rgb * sampleColor.a, sampleColor.a);
  }
  sum /= 20.0;
  fragColor = vec4(sum.rgb / max(sum.a, 0.00001), sum.a);
  fragColor = linearToOutputTexel(fragColor);
}
