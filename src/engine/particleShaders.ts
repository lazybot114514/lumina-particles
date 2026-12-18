export const PARTICLE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute vec4 aRandom;
  attribute float aLuma;

  uniform float uTime;
  uniform float uAssemble;
  uniform float uDissolve;
  uniform float uDepth;
  uniform float uPointSize;
  uniform float uTurbulence;
  uniform vec3 uPointer;
  uniform float uPointerStrength;
  uniform float uRepelRadius;
  uniform float uPixelRatio;
  uniform float uGlowBoost;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vEnergy;

  // Fast smooth 3D curl-like trigonometric turbulence field
  vec3 flowField(vec3 p, float t) {
    float fx = sin(p.y * 1.45 + t * 0.9) + cos(p.z * 1.15 - t * 0.65);
    float fy = cos(p.x * 1.35 + t * 0.85) + sin(p.z * 1.25 + t * 0.55);
    float fz = sin(p.x * 1.15 - p.y * 1.1 + t * 0.7);
    return vec3(fx, fy, fz);
  }

  void main() {
    // 1. Target sculpted 3D position
    vec3 target = vec3(position.x, position.y, position.z * uDepth);

    // Subtle organic living shimmer when assembled
    vec3 ambientFlow = flowField(target * 0.65 + aRandom.xyz * 0.5, uTime * 0.75);
    vec3 livingPos = target + ambientFlow * (0.022 * uTurbulence * (0.4 + 0.6 * aRandom.w));

    // 2. Spiral nebula origin for cinematic assembly
    float swirlAngle = aRandom.x * 6.2831853 + (1.0 - uAssemble) * (2.6 + aRandom.y * 2.4);
    float swirlRadius = 3.2 + aRandom.y * 5.8;
    vec3 nebulaPos = vec3(
      cos(swirlAngle) * swirlRadius,
      sin(swirlAngle) * swirlRadius * 0.82,
      (aRandom.z - 0.5) * 8.5 - 1.2
    );

    // Per-particle staggered arrival so stars stream inward in waves
    float radialNorm = clamp(length(position.xy) / 3.4, 0.0, 1.0);
    float delay = (1.0 - radialNorm) * 0.24 + aRandom.x * 0.24;
    float localAssemble = smoothstep(delay, min(1.0, delay + 0.52), uAssemble);
    // Smooth cubic ease-out
    float easeAssemble = 1.0 - pow(1.0 - localAssemble, 3.0);

    vec3 pos = mix(nebulaPos, livingPos, easeAssemble);

    // Add curved arc lift mid-flight during assembly
    float midFlight = sin(easeAssemble * 3.1415926);
    pos.z += midFlight * (aRandom.z - 0.3) * 1.6;

    // 3. Directional wind & curl dissolve ("Thanos snap / stardust drift")
    float sweep = clamp((position.x + 2.8) / 5.6 + (aRandom.x - 0.5) * 0.35, 0.0, 1.0);
    float localDissolve = smoothstep(sweep * 0.45, sweep * 0.45 + 0.55, uDissolve);
    float d2 = localDissolve * localDissolve;
    if (localDissolve > 0.001) {
      vec3 wind = flowField(pos * 0.8 + vec3(0.0, uTime * 0.4, 0.0), uTime * 1.2);
      pos += vec3(
        d2 * (2.8 + aRandom.y * 3.6) + wind.x * localDissolve * 1.15,
        d2 * (1.5 + aRandom.w * 2.4) + wind.y * localDissolve * 1.05,
        wind.z * localDissolve * 1.85 + d2 * (aRandom.z - 0.4) * 3.2
      );
    }

    // 4. Interactive pointer / touch repulsion + subtle vortex swirl
    float energy = 0.0;
    if (uPointerStrength > 0.005) {
      vec2 delta = pos.xy - uPointer.xy;
      float dist = length(delta);
      if (dist < uRepelRadius && dist > 0.0001) {
        float force = pow(1.0 - dist / uRepelRadius, 2.0) * uPointerStrength;
        vec2 dir = delta / dist;
        vec2 tangent = vec2(-dir.y, dir.x);
        pos.xy += dir * force * (0.95 + aRandom.y * 0.55);
        pos.xy += tangent * force * 0.32 * (aRandom.x - 0.5);
        pos.z += force * (0.85 + aRandom.z * 0.75);
        energy = force;
      }
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Perspective point sizing with gentle brightness & energy boost
    float twinkle = 0.88 + 0.12 * sin(uTime * 2.6 + aRandom.w * 25.0);
    float sizeFactor = (0.68 + aLuma * 0.45 + energy * 0.48 + midFlight * 0.35) * twinkle;
    float perspective = 11.5 / max(1.5, -mvPosition.z);
    gl_PointSize = clamp(uPointSize * sizeFactor * perspective * uPixelRatio, 1.0, 22.0);

    // Preserve rich color saturation at rest; lift brightness when excited/moving
    vec3 liftedColor = aColor * (1.0 + energy * 0.52 + midFlight * 0.25);
    vColor = min(liftedColor, vec3(1.25));
    vEnergy = energy + midFlight * 0.45;

    float dissolveFade = 1.0 - smoothstep(0.52, 1.0, localDissolve);
    float assembleFade = 0.35 + 0.65 * easeAssemble;
    vAlpha = clamp(assembleFade * dissolveFade * (0.75 + 0.25 * aLuma), 0.0, 1.0);
  }
`;

export const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vEnergy;

  uniform float uGlowBoost;

  void main() {
    if (vAlpha <= 0.01) discard;

    vec2 uv = gl_PointCoord - vec2(0.5);
    float distSq = dot(uv, uv);
    if (distSq > 0.25) discard;

    // Crisp luminous core + soft optical falloff with anti-blowout additive exposure
    float core = exp(-distSq * (18.0 - uGlowBoost * 2.0));
    float halo = exp(-distSq * 6.5) * (0.24 + uGlowBoost * 0.24 + vEnergy * 0.28);
    float shape = clamp(core + halo, 0.0, 1.0);
    float exposure = mix(0.95, 0.38, uGlowBoost) + vEnergy * 0.28;

    // Subtle white-hot core highlight only on excited/moving particles
    vec3 finalColor = mix(vColor, vColor + vec3(0.26, 0.30, 0.40), core * (0.06 + vEnergy * 0.35));
    gl_FragColor = vec4(finalColor, clamp(shape * vAlpha * exposure, 0.0, 1.0));
  }
`;

export const STARFIELD_VERTEX_SHADER = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;

  uniform float uTime;
  uniform float uPixelRatio;

  varying float vAlpha;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float twinkle = 0.45 + 0.55 * sin(uTime * 1.1 + aPhase * 18.0);
    gl_PointSize = clamp(aScale * twinkle * uPixelRatio * (18.0 / max(3.0, -mvPosition.z)), 0.8, 4.0);
    vAlpha = 0.16 + 0.26 * twinkle;
  }
`;

export const STARFIELD_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = dot(uv, uv);
    if (d > 0.25) discard;
    float glow = exp(-d * 14.0);
    gl_FragColor = vec4(0.84, 0.90, 1.0, glow * vAlpha);
  }
`;
