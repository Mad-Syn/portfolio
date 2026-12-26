/** Every full-screen shader reads one 256 × 256 noise texture made by the Rust engine: R cumulus height, G billow detail, B slow field, A blurred height. */
export const FULLSCREEN = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const SKY = /* glsl */ `
precision highp float;
uniform sampler2D uSkyLut;
uniform vec2 uRes; uniform float uRatio, uTime, uDeep, uVeil, uLift, uCalm;
uniform vec3 uMix; /* day, sunset, night */
vec3 by(vec3 d, vec3 s, vec3 n) { return d * uMix.x + s * uMix.y + n * uMix.z; }
float by(float d, float s, float n) { return d * uMix.x + s * uMix.y + n * uMix.z; }
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

float starField(vec2 px, float t, float cell) {
  vec2 g = px / cell, id = floor(g), f = fract(g) - 0.5;
  float r = hash21(id);
  if (r < 0.86) return 0.0;
  vec2 o = (vec2(hash21(id + 7.1), hash21(id + 13.7)) - 0.5) * 0.7;
  float size = mix(0.6, 1.5, hash21(id + 3.3)) / cell;
  float twinkle = 0.62 + 0.38 * sin(t * mix(0.5, 2.2, r) + r * 90.0);
  return (1.0 - smoothstep(size * 0.4, size * 1.5, length(f - o))) * twinkle * mix(0.35, 1.0, hash21(id + 5.0));
}

/* Six curtains, far to near. Each hangs from an analytic wave; one read per curtain gives its rays. 7 reads. */
vec3 auroraLight(vec2 uv, float t) {
  vec4 slow = texture2D(uSkyLut, vec2(uv.x * 0.09 + t * 0.0016, 0.31));
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    float n = float(i), k = n / 5.0, s = 0.80 + 0.17 * n;
    /* Rays lean outwards, as they do when they converge overhead. */
    float lean = uv.x * (1.0 - 0.17 * (uv.y + 1.0)), x = lean + (slow.r - 0.5) * 0.7 + n * 1.73;
    vec3 w = vec3(1.35, 3.10, 7.40) / s, phase = vec3(t * 0.050 + n * 2.1, n * 4.7 - t * 0.080, t * 0.150 + n);
    vec3 at = x * w + phase, amp = vec3(0.34, 0.115, 0.030);
    float foot = mix(0.42, -0.74, k) + dot(amp, sin(at)), slope = dot(amp * w, cos(at)), v = uv.y - foot;
    if (v < -0.10) continue;
    vec4 ray = texture2D(uSkyLut, vec2(x * 0.30 / s + n * 0.37 + t * 0.0030, n * 0.171 + v * 0.012 + 0.05));
    float reach = mix(0.42, 1.25, ray.a), up = max(v, 0.0) / reach;
    float rays = 0.30 + 1.15 * smoothstep(0.16, 0.84, ray.r * 0.66 + ray.g * 0.34);
    /* Folds seen edge-on look brighter, and their lower hem brightest of all. */
    float steep = sqrt(1.0 + slope * slope), body = smoothstep(-0.050, 0.060, v / steep) * exp(-up * 2.5) * (0.50 + 0.62 * abs(slope));
    float hem = exp(-v * v * 420.0 / (steep * steep)) * 0.34;
    float part = smoothstep(0.10, 0.62, 0.5 + 0.42 * sin(x * 0.83 + n * 1.9 - t * 0.021) + (slow.a - 0.5) * 0.7);
    vec3 tint = mix(vec3(0.070, 0.560, 0.405), vec3(0.860, 0.690, 0.400), smoothstep(0.06, 0.78, up + (ray.b - 0.5) * 0.45));
    sum += tint * (body + hem) * rays * part * mix(0.42, 0.74, k);
  }
  return sum;
}
/* The Honors sky. uv is centred, y up, one unit = half the viewport height. px is in CSS pixels. */
vec3 deepSky(vec2 uv, vec2 px, float t, float calm) {
  vec3 base = mix(vec3(0.030, 0.062, 0.052), vec3(0.016, 0.028, 0.025), smoothstep(-1.0, 0.6, uv.y));
  vec3 a = auroraLight(uv, t) * calm;
  float s = starField(px + t * vec2(0.9, 0.0), t, 34.0) + starField(px + 400.0 + t * vec2(2.1, 0.0), t, 71.0);
  return base + a + vec3(0.86, 0.95, 0.92) * s * (1.0 - smoothstep(0.05, 0.45, dot(a, vec3(0.3, 0.6, 0.1)))) * 0.85;
}

void main() {
  vec2 frag = gl_FragCoord.xy, uv = (frag - 0.5 * uRes) / (0.5 * uRes.y), px = frag / uRatio;
  float grain = fract(52.9829189 * fract(dot(frag, vec2(0.06711056, 0.00583715))));
  vec3 col = vec3(0.0);

  /* Veil: cloud that swallows the aurora from below and leaves the studio's matte stone. It is worked out first, in two reads, because
     nothing behind it has to be drawn where it is dense, and nothing at all once it has closed. */
  const vec3 STONE = vec3(0.918, 0.910, 0.886);
  if (uVeil > 0.94) { gl_FragColor = vec4(STONE, 1.0); return; }
  float cover = 0.0; vec3 cloud = STONE;
  if (uVeil > 0.0) {
    vec2 q = vec2(uv.x * 0.16, uv.y * 0.20 - uTime * 0.004 - uVeil * 0.22);
    vec4 broad = texture2D(uSkyLut, q);
    /* The cloud loses its billows as it closes, so the last step to plain stone cannot be seen. */
    float n = (broad.a * 0.62 + broad.r * 0.26 + texture2D(uSkyLut, q * 2.3 + 0.3).r * 0.12 - 0.5) * (1.0 - smoothstep(0.62, 0.93, uVeil));
    float m = uVeil * 3.0 - (uv.y * 0.5 + 0.5) * 1.05 + n * 1.7 - 0.55;
    cover = smoothstep(0.0, 0.70, m);
    cloud = mix(vec3(0.560, 0.650, 0.655), STONE, smoothstep(0.05, 1.15, m + n * 0.9));
    if (cover > 0.997) { gl_FragColor = vec4(cloud + (grain - 0.5) / 255.0, 1.0); return; }
  }

  if (uDeep > 0.0) col = deepSky(uv, px, uTime, uCalm);
  else {
    float y = uv.y * 0.5 + 0.5;
    vec3 day = mix(vec3(0.905, 0.945, 0.978), vec3(0.478, 0.663, 0.839), smoothstep(0.42, 1.05, y));
    vec3 set = mix(vec3(0.925, 0.735, 0.480), vec3(0.660, 0.355, 0.310), smoothstep(0.46, 0.68, y));
    set = mix(set, vec3(0.180, 0.142, 0.235), smoothstep(0.62, 1.02, y));
    vec3 night = mix(vec3(0.062, 0.145, 0.120), vec3(0.018, 0.034, 0.031), smoothstep(0.44, 0.95, y));
    vec3 sky = by(day, set, night), horizon = by(vec3(0.900, 0.940, 0.975), vec3(0.930, 0.690, 0.470), vec3(0.060, 0.135, 0.112));

    /* Sun: high right by day, on the horizon at sunset. */
    vec2 sunAt = by(vec3(1.05, 0.86, 0.0), vec3(-0.72, 0.10, 0.0), vec3(1.2, 0.9, 0.0)).xy, sp = uv - sunAt;
    float sd = length(sp);
    sky = mix(sky, vec3(1.0, 0.985, 0.945), uMix.x * 0.62 * exp(-sd * 1.7));
    sky += uMix.y * (vec3(1.0, 0.72, 0.38) * 0.34 * exp(-sd * 2.1) + vec3(1.0, 0.90, 0.68) * 0.75 * exp(-sd * sd * 160.0));
    if (uMix.z > 0.01) {
      /* A little darker towards the zenith, where the header stands. */
      vec3 a = auroraLight(vec2(uv.x, uv.y * 1.05 - 0.42), uTime) * (1.0 - 0.48 * smoothstep(0.62, 0.96, uv.y));
      float s = starField(px, uTime, 34.0) + starField(px + 400.0, uTime, 71.0);
      sky += uMix.z * (a + vec3(0.88, 0.95, 0.93) * s * 0.85 * (1.0 - smoothstep(0.05, 0.4, a.g)));
    }

    /* High thin cloud, a flat layer. 2 reads. */
    if (uv.y > 0.02) {
      vec2 c = vec2(uv.x, 1.0) / (uv.y + 0.32);
      float thin = texture2D(uSkyLut, vec2(c.x * 0.055 + uTime * 0.0012, c.y * 0.16)).b * 0.6 + texture2D(uSkyLut, vec2(c.x * 0.13 + uTime * 0.0020, c.y * 0.47 + 0.4)).r * 0.4;
      sky = mix(sky, by(vec3(0.985, 0.990, 1.0), vec3(0.900, 0.560, 0.430), vec3(0.075, 0.150, 0.130)), smoothstep(0.50, 0.88, thin) * smoothstep(0.02, 0.50, uv.y) * by(0.58, 0.40, 0.24));
    }

    /* The sea of clouds: seven banks from near to far, four reads each, stopping as soon as one hides the rest.
       R and A give a bank its towers. G, read again at a much finer scale, erodes them into billows with crisp, sunlit rims. */
    vec3 lit = by(vec3(1.0, 0.994, 0.972), vec3(1.0, 0.850, 0.610), vec3(0.235, 0.520, 0.430));
    vec3 shade = by(vec3(0.520, 0.655, 0.835), vec3(0.385, 0.215, 0.290), vec3(0.010, 0.034, 0.032));
    vec3 mist = by(vec3(0.775, 0.855, 0.945), vec3(0.600, 0.350, 0.365), vec3(0.026, 0.074, 0.063));
    vec3 acc = vec3(0.0);
    float through = 1.0, level = 0.15 + uLift * 0.9;
    for (int i = 0; i < 7; i++) {
      float n = float(i), k = n / 6.0, z = mix(1.0, 8.0, k * k), size = 1.0 / z;
      /* A valley runs away from the camera; towers stand to either side of it. */
      float side = smoothstep(0.20, 1.70, abs(uv.x + 0.16 * sin(n * 2.4)));
      float top = level - size * (0.92 - 0.66 * side) + 0.045 * k, tall = 0.46 * pow(size, 0.70);
      if (uv.y > top + tall * 0.75) continue;
      vec2 q = vec2(uv.x * 0.118, (uv.y - level) * 0.250) * pow(z, 0.84) + vec2(n * 0.371 + uTime * 0.0040 * pow(size, 0.6), n * 0.217);
      vec2 toSun = normalize(sunAt - uv + vec2(0.0, 0.55));
      vec4 c = texture2D(uSkyLut, q);
      /* Two finer octaves of the billow field, round on screen. They drift a little faster than the bank, so its outline keeps boiling. */
      vec2 e = vec2(uv.x, (uv.y - level) * 1.15) * 0.46 * pow(z, 0.62) + (c.a - 0.5) * 0.09 + vec2(n * 0.43 + uTime * 0.0060 * size, n * 0.31);
      vec4 puff = texture2D(uSkyLut, e);
      float crumb = texture2D(uSkyLut, e * 2.6 + 0.37).g;
      float detail = (puff.g - 0.5) * 0.74 + (crumb - 0.5) * 0.30;
      float base = (c.r - 0.5) * 1.02 + (top - uv.y) / tall, h = base + detail * 0.36;
      if (h <= 0.0) continue;
      /* Light: whether the cloud thins out towards the sun, and whether this is a crest or a hollow. Billows count at the rim
         and fade out below it, so every bank has a crisp, sunlit edge and a calm body. */
      float rim = exp(-max(base, 0.0) * 1.9), open = c.r - texture2D(uSkyLut, q + toSun * vec2(0.020, 0.036)).r;
      float ridge = puff.g - texture2D(uSkyLut, e + toSun * 0.022).g;
      float light = 0.50 + open * 1.70 + (c.r - c.a) * 0.75 - 0.20 * smoothstep(0.1, 1.5, base) + (ridge * 1.10 + detail * 0.55) * mix(0.22, 1.0, rim) + 0.16 * rim;
      /* Wide enough that a crest never flattens into one tone: white by day, but still modelled in the two darker skies. */
      light = smoothstep(by(0.02, 0.0, 0.04), by(1.02, 1.22, 1.42), light);
      vec3 body = mix(shade, lit, light * by(1.0, mix(0.50, 1.0, k), mix(0.72, 1.0, k)));
      /* Mist pools at the foot of every bank, so the next crest stands clear of it. */
      body = mix(body, mist, 0.66 * smoothstep(0.30, 1.50, base));
      /* A silver lining where the rim faces the sun. */
      body += lit * (1.0 - smoothstep(0.0, 0.16, h)) * by(0.12, 0.40, 0.20) * exp(-sd * 0.8);
      body = mix(body, horizon, 0.80 * k * k + 0.03);
      float a = smoothstep(0.0, 0.035 + 0.060 * size, h);
      acc += body * a * through; through *= 1.0 - a;
      if (through < 0.02) break;
    }
    col = acc + sky * through;
  }

  col = mix(col, cloud, cover);
  gl_FragColor = vec4(col + (grain - 0.5) / 255.0, 1.0);
}`;
