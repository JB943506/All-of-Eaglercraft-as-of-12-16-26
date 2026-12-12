/*
 * The hero sky: a planet seen from low orbit, real time on the GPU (WebGL2, js/gl.js).
 *
 *  - the air is physically based: Rayleigh, Mie and ozone single scattering with Earth's
 *    real coefficients and scale heights, marched along every view ray, with the sun's
 *    own path through the air marched from every sample (so the limb shades from blue to
 *    the orange of sunrise by itself, and the sun reddens as it sets into the air)
 *  - the surface: domain-warped continents, ridged mountains with relief lighting,
 *    biomes by temperature and moisture, a Fresnel ocean with GGX sun glitter on
 *    wind-blown waves, sea ice, and sodium-orange city lights on the night side
 *  - a cloud deck 9 km up: self-shadowed, silver-lined toward the sun, casting shadows
 *  - the green oxygen airglow line at ~95 km over the night side
 *  - a limb-darkened sun at its true size, bloom, and lens ghosts and a starburst
 *  - the camera turns with the mouse and looks up into space as the page scrolls
 *
 * Loading stays light: js/horizon-2d.js paints a still version straight away. Once the
 * page is idle this compiles in the background, starts on the lightest quality rung and
 * fades in; QGL.Scene then climbs the ladder as far as the GPU keeps up. Anything going
 * wrong leaves the still version in place.
 */
(() => {
  "use strict";
  const flat = document.getElementById("sky");
  if (!flat || !window.QGL || typeof WebGL2RenderingContext === "undefined") return;

  const FRAG = `
uniform vec2 uRes;
uniform float uTime;
uniform float uF;          // focal length, buffer px
uniform mat3 uCam;         // camera -> world
uniform vec3 uSun;         // direction to the sun
uniform float uAlt;        // camera height above the surface, planet radii
uniform float uPx;         // buffer px per CSS px
uniform vec3 uSunPx;       // the sun on screen: buffer px, and 1 when in front of the camera

// Earth in planet radii (1 = 6360 km). Physical coefficients (per metre) times 6.36e6.
const float KM = 1.0 / 6360.0;
const float RT = 1.0 + 110.0 * KM;                       // top: the airglow layer sits at ~95 km
const float HR = 8.0 * KM, HM = 1.2 * KM;                // scale heights: air, haze
const vec3 BR = vec3(5.802, 13.558, 33.1) * 6.36;        // Rayleigh scattering
const vec3 BM = vec3(3.996) * 6.36;                      // Mie scattering
const vec3 BME = vec3(4.40) * 6.36;                      // Mie extinction
const vec3 BO = vec3(0.650, 1.881, 0.085) * 6.36;        // ozone absorption
const float CLOUD = 1.0 + 9.0 * KM;                      // cloud deck height
const float SUN_I = 7.5;                                 // sunlight, HDR units (a camera exposed for the day side)
const float SUN_COS = 0.99998895;                        // angular radius 0.27 deg

vec2 sphere(vec3 ro, vec3 rd, float R) {
  float b = dot(ro, rd), c = dot(ro, ro) - R * R, h = b * b - c;
  if (h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}
vec3 spin(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
vec3 tiltX(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
// world → planet-fixed coordinates: the orbit passes over ~21°N looking toward the equator,
// and the planet turns beneath it
vec3 geo(vec3 v) { return spin(tiltX(v, 1.2), uTime * 0.0025); }

// extinction-weighted densities at height h: air, haze, ozone
vec3 dens(float h) {
  float hk = h / KM;
  return vec3(exp(-h / HR), exp(-h / HM), max(0.0, 1.0 - abs(hk - 25.0) / 15.0));
}
vec3 ext(vec3 d) { return BR * d.x + BME * d.y + BO * d.z; }

// transmittance from p toward direction l, out to space (0 if the planet is in the way)
vec3 sunT(vec3 p, vec3 l, int steps) {
  if (sphere(p, l, 1.0).x > 0.0) return vec3(0.0);
  vec2 ta = sphere(p, l, RT);
  float t0 = max(ta.x, 0.0), t1 = ta.y;
  if (t1 <= 0.0) return vec3(1.0);
  float dt = (t1 - t0) / float(steps);
  vec3 od = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    if (i >= steps) break;
    vec3 q = p + l * (t0 + dt * (float(i) + 0.5));
    od += dens(length(q) - 1.0);
  }
  return exp(-ext(od) * dt);
}

float phaseR(float mu) { return 0.0596831 * (1.0 + mu * mu); }
float phaseM(float mu) { const float g = 0.8; float g2 = g * g; return 0.1193662 * (1.0 - g2) * (1.0 + mu * mu) / ((2.0 + g2) * pow(1.0 + g2 - 2.0 * g * mu, 1.5)); }

// single scattering along the view ray (Nishita): light the sun scatters toward the camera,
// with the sun's own path through the air marched for every sample. tv = transmittance.
vec3 scatter(vec3 ro, vec3 rd, float tEnd, float jit, out vec3 tv) {
  tv = vec3(1.0);
  vec2 ta = sphere(ro, rd, RT);
  if (ta.y <= 0.0) return vec3(0.0);
  float t0 = max(ta.x, 0.0), t1 = tEnd > 0.0 ? min(tEnd, ta.y) : ta.y;
  int N = int(mix(7.0, 30.0, uQ));
  int M = int(mix(3.0, 8.0, uQ));
  float dt = (t1 - t0) / float(N);
  float mu = dot(rd, uSun);
  float pr = phaseR(mu), pm = phaseM(mu);
  vec3 od = vec3(0.0), sumR = vec3(0.0), sumM = vec3(0.0);
  for (int i = 0; i < 30; i++) {
    if (i >= N) break;
    vec3 p = ro + rd * (t0 + dt * (float(i) + jit));
    float h = length(p) - 1.0;
    vec3 d = dens(h);
    od += d * dt;
    vec3 tCam = exp(-ext(od));
    if (d.x > 1e-4) {
      vec3 tS = sunT(p, uSun, M);
      sumR += tCam * tS * d.x * dt;
      sumM += tCam * tS * d.y * dt;
    }
  }
  tv = exp(-ext(od));
  return SUN_I * (sumR * BR * pr + sumM * BM * pm);
}

// airglow: a thin shell of oxygen at 90-100 km glows faint green on the night side. The
// light is the length of the ray inside the shell, so it shows as a crisp line on the limb.
vec3 airglow(vec3 ro, vec3 rd, float tEnd) {
  vec2 a = sphere(ro, rd, 1.0 + 100.0 * KM), b = sphere(ro, rd, 1.0 + 90.0 * KM);
  if (a.y <= 0.0) return vec3(0.0);
  float end = tEnd > 0.0 ? tEnd : 1e9;
  float L = max(0.0, min(a.y, end) - max(a.x, 0.0));
  if (b.y > 0.0) L -= max(0.0, min(b.y, end) - max(b.x, 0.0));
  vec3 mid = ro + rd * max(a.x, 0.0);
  float night = smoothstep(0.1, -0.2, dot(normalize(mid), uSun));
  return vec3(0.3, 1.0, 0.5) * L * night * 0.35;
}

/* ---------------------------------------------------------------- the planet surface */
float continent(vec3 p, float oct) {
  vec3 w = vec3(fbmf(p * 1.3 + 7.0, 3.0), fbmf(p * 1.3 + 19.0, 3.0), fbmf(p * 1.3 + 31.0, 3.0));
  return fbmf(p * 2.2 + (w - 0.5) * 1.6, oct);
}
float elevation(vec3 p, float c, float oct) {
  float land = smoothstep(0.53, 0.6, c);
  return (c - 0.53) * 0.6 + land * ridgedf(p * 19.0 + 3.0, oct - 1.0) * 0.32 * smoothstep(0.55, 0.7, c);
}
float clouds(vec3 dir, float oct) {
  vec3 q = spin(dir, uTime * 0.0017) * 15.0;
  float weather = fbmf(dir * 3.0 + vec3(uTime * 0.002), 3.0);
  vec3 w = vec3(fbmf(q * 0.35, 3.0), fbmf(q * 0.35 + 5.2, 3.0), 0.0);
  float n = fbmf(q + (w - 0.5) * 3.0, oct);
  float cover = 0.66 - 0.32 * weather;
  return smoothstep(cover, cover + 0.12, n) * 0.95;
}

vec3 ground(vec3 nw, vec3 rdw, float jit, out float isLand) {
  // everything below is in planet-fixed coordinates (lighting is the same in any rotation)
  vec3 p = geo(nw), n0 = p, rd = geo(rdw);
  float oct = mix(4.5, 8.0, uQ);
  float c = continent(p, oct);
  float land = smoothstep(0.528, 0.534, c);
  isLand = land;
  float e = elevation(p, c, oct);
  float lat = abs(p.y);
  // relief: tilt the normal with the slope of the elevation (on the better rungs)
  vec3 n = n0;
  if (uQ > 0.3 && land > 0.0) {
    vec3 t1 = normalize(cross(n0, vec3(0.0, 1.0, 0.0001))), t2 = cross(n0, t1);
    float eps = 0.0009;
    float o2 = oct - 1.0;
    vec3 px1 = normalize(p + t1 * eps), py1 = normalize(p + t2 * eps);
    float ex = elevation(px1, continent(px1, o2), o2);
    float ey = elevation(py1, continent(py1, o2), o2);
    n = normalize(n0 - (t1 * (ex - e) + t2 * (ey - e)) / eps * 0.012 * smoothstep(0.3, 0.6, uQ) * land);
  }
  // biomes from temperature (latitude, height) and moisture
  float moist = fbmf(p * 5.0 + 11.0, mix(3.0, 6.0, uQ));
  float temp = 1.0 - lat * 1.15 - max(e, 0.0) * 1.4;
  float desertBand = exp(-pow((lat - 0.38) / 0.16, 2.0));
  vec3 forest = vec3(0.025, 0.05, 0.018), grass = vec3(0.075, 0.095, 0.035), desert = vec3(0.36, 0.26, 0.15);
  vec3 tundra = vec3(0.09, 0.08, 0.065), rock = vec3(0.13, 0.115, 0.1), snow = vec3(0.82, 0.84, 0.88);
  vec3 alb = mix(grass, forest, smoothstep(0.45, 0.62, moist));
  alb = mix(alb, desert, smoothstep(0.52, 0.38, moist) * desertBand * smoothstep(0.35, 0.55, temp));
  alb = mix(alb, rock, smoothstep(0.1, 0.22, e));
  alb = mix(alb, tundra, smoothstep(0.35, 0.18, temp));
  alb = mix(alb, snow, smoothstep(0.16, 0.06, temp));
  alb *= 0.7 + 0.6 * fbmf(p * 60.0, mix(1.0, 4.0, uQ));
  vec3 ocean = mix(vec3(0.0035, 0.014, 0.036), vec3(0.008, 0.05, 0.06), smoothstep(0.49, 0.528, c));
  float seaIce = smoothstep(0.84, 0.9, lat + 0.05 * (moist - 0.5));
  ocean = mix(ocean, vec3(0.7, 0.74, 0.8), seaIce);

  vec3 L = geo(uSun);
  vec3 tS = sunT(n0 * 1.0001, L, int(mix(3.0, 6.0, uQ)));
  // cloud shadows: where the sun's path crosses the cloud deck
  float ndl0 = max(dot(n0, L), 0.0);
  float shadow = 1.0;
  if (ndl0 > 0.0) {
    vec3 cp = normalize(n0 + L * (CLOUD - 1.0) / max(ndl0, 0.08));
    shadow = 1.0 - 0.75 * clouds(cp, mix(3.0, 5.0, uQ));
  }
  vec3 sun = SUN_I * tS * shadow;
  // skylight: a soft blue fill that follows the sun
  vec3 sky = vec3(0.2, 0.35, 0.8) * 0.9 * smoothstep(-0.12, 0.25, dot(n0, L));
  vec3 col = mix(ocean, alb, land) * (sun * max(dot(n, L), 0.0) + sky) / PI;
  // the sea: Fresnel reflection of the sky, and the sun's glitter (GGX on wind-blown waves)
  if (land < 1.0) {
    vec3 wn = n0;
    if (uQ > 0.2) {
      vec3 wp = p * 900.0 + vec3(uTime * 0.35, 0.0, uTime * 0.2);
      wn = normalize(n0 + (vec3(noise(wp), noise(wp + 31.0), noise(wp + 57.0)) - 0.5) * 0.09);
    }
    vec3 v = -rd;
    vec3 hv = normalize(L + v);
    float nv = max(dot(wn, v), 1e-3), nl = max(dot(wn, L), 0.0), nh = max(dot(wn, hv), 0.0);
    float F = 0.02 + 0.98 * pow(1.0 - max(dot(hv, v), 0.0), 5.0);
    float Fv = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
    float a2 = 0.012;
    float D = a2 / (PI * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
    float G = 1.0 / (4.0 * nv * max(nl, 1e-3) + 1e-4);
    vec3 spec = sun * F * D * G * nl;
    vec3 refl = vec3(0.12, 0.22, 0.48) * smoothstep(-0.1, 0.3, dot(n0, L)) * Fv;
    col += (spec + refl) * (1.0 - land) * (1.0 - seaIce);
  }
  // night: city lights in clusters along coasts and plains, warm sodium orange
  float night = smoothstep(0.08, -0.12, dot(n0, L));
  if (night > 0.0 && land > 0.0) {
    float region = smoothstep(0.45, 0.75, noise(p * 9.0 + 3.0)) * smoothstep(0.05, 0.4, temp) * smoothstep(0.2, 0.02, e);
    float coast = smoothstep(0.6, 0.534, c) * 0.6 + 0.4;
    float town = smoothstep(0.58, 0.82, noise(p * 70.0)) + 0.6 * smoothstep(0.7, 0.9, noise(p * 260.0 + 9.0));
    col += vec3(1.0, 0.5, 0.16) * town * region * coast * night * land * 2.4;
  }
  return col;
}

vec3 cloudShade(vec3 cp, vec3 rd, float a) {
  vec3 n = normalize(cp);
  vec3 L = uSun;
  vec3 tS = sunT(cp, L, int(mix(3.0, 6.0, uQ)));
  // self-shadowing: how much cloud lies a little way toward the sun
  vec3 tl = normalize(L - n * dot(L, n));
  float occ = clouds(geo(normalize(n + tl * 0.002)), mix(3.0, 5.0, uQ));
  float self = exp(-occ * 1.6);
  float ndl = dot(n, L);
  float lit = clamp(ndl * 0.75 + 0.25, 0.0, 1.0) * smoothstep(-0.12, 0.05, ndl);
  // a silver lining where we look toward the sun through thin cloud
  float silver = pow(max(dot(rd, L), 0.0), 8.0) * (1.0 - a) * 2.5;
  vec3 sky = vec3(0.25, 0.4, 0.85) * 0.12 * smoothstep(-0.15, 0.2, ndl);
  return vec3(0.92) * (SUN_I * tS * (lit * (0.35 + 0.65 * self) + silver) / PI + sky);
}

vec3 starLayer(vec3 d, float scale, float density, float seed) {
  vec3 a = abs(d);
  vec2 uv; float face;
  if (a.x > a.y && a.x > a.z) { uv = d.yz / a.x; face = d.x > 0.0 ? 0.0 : 1.0; }
  else if (a.y > a.z) { uv = d.xz / a.y; face = d.y > 0.0 ? 2.0 : 3.0; }
  else { uv = d.xy / a.z; face = d.z > 0.0 ? 4.0 : 5.0; }
  vec2 g = uv * scale, id = floor(g), f = fract(g);
  vec3 key = vec3(id, face * 131.0 + seed);
  float h = hash13(key);
  if (h > density) return vec3(0);
  vec2 pos = 0.2 + 0.6 * vec2(hash13(key + 17.0), hash13(key + 41.0));
  float r = length(f - pos) * uF / scale;
  float b = pow(hash13(key + 7.0), 8.0) * 3.0 + 0.1;
  float temp = mix(3400.0, 13000.0, pow(hash13(key + 11.0), 1.3));
  return blackbody(temp) * exp(-r * r / 0.8) * b;
}

// a camera lens: ghosts mirrored through the centre, a halo and a faint starburst
vec3 flare(vec2 px, vec3 sunVis) {
  if (uSunPx.z < 0.5) return vec3(0.0);
  float lum = dot(sunVis, vec3(0.33));
  if (lum < 1e-3) return vec3(0.0);
  vec2 c = 0.5 * uRes, s = uSunPx.xy, axis = c - s;
  float diag = length(uRes);
  vec2 off = max(abs(s - c) - c, 0.0);
  sunVis *= exp(-length(off) / (0.05 * diag));     // fades out as the sun leaves the frame
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float k = float(i);
    float f = 0.45 + k * 0.38;
    vec2 g = s + axis * f * 2.0;
    float r = diag * (0.012 + 0.018 * fract(k * 0.618 + 0.3));
    float d = length(px - g) / r;
    vec3 tint = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + k * 0.21));
    acc += tint * (smoothstep(1.0, 0.85, d) * 0.6 + smoothstep(1.05, 0.98, d) * smoothstep(0.9, 0.98, d)) * 0.012;
  }
  float ds = length(px - s) / diag;
  float ang = atan(px.y - s.y, px.x - s.x);
  float burst = pow(abs(cos(ang * 3.0)), 60.0) + pow(abs(cos(ang * 3.0 + 0.52)), 90.0) * 0.6;
  acc += vec3(1.0, 0.9, 0.75) * burst * exp(-ds * 9.0) * 0.6;
  return acc * sunVis * 0.06;
}

void main() {
  vec2 px = gl_FragCoord.xy;
  vec3 rd = uCam * normalize(vec3((px - 0.5 * uRes) / uF, 1.0));
  vec3 ro = vec3(0.0, 1.0 + uAlt, 0.0);
  float jit = fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));   // interleaved gradient noise
  vec2 tg = sphere(ro, rd, 1.0);
  float tGround = tg.x > 0.0 ? tg.x : -1.0;
  vec3 tv;
  vec3 inS = scatter(ro, rd, tGround, jit, tv);
  vec3 col;
  // the cloud deck in front of whatever is behind it
  vec2 tc = sphere(ro, rd, CLOUD);
  float tCloud = tc.x > 0.0 && (tGround < 0.0 || tc.x < tGround) ? tc.x : -1.0;
  if (tGround > 0.0) {
    float isLand;
    col = ground(normalize(ro + rd * tGround), rd, jit, isLand);
  } else {
    // space: stars, a faint Milky Way, and the sun with a darkened limb
    // stars, dimmed when the sunlit planet fills the frame (a camera exposed for it barely sees them)
    float sd = clamp(uPx, 0.35, 1.0) * mix(1.0, 0.35, smoothstep(-0.1, 0.4, uSun.y));
    col = vec3(0.0);
    col += starLayer(rd, 46.0, 0.10, 1.0) * 0.35 * sd;
    col += starLayer(rd, 120.0, 0.10, 2.0) * 0.22 * sd;
    if (uQ > 0.3) col += starLayer(rd, 280.0, 0.09, 3.0) * 0.12 * smoothstep(0.3, 0.6, uQ) * sd;
    float gl = asin(clamp(dot(rd, normalize(vec3(0.3, 0.9, -0.3))), -1.0, 1.0));
    col += exp(-gl * gl / 0.02) * (0.3 + 0.9 * fbmf(rd * 8.0, mix(2.0, 4.0, uQ))) * vec3(0.006, 0.007, 0.011);
    float mu = dot(rd, uSun);
    if (mu > SUN_COS) {
      float r = sqrt(max(0.0, 1.0 - pow((1.0 - mu) / (1.0 - SUN_COS), 2.0)));
      col += vec3(1.0, 0.96, 0.9) * 700.0 * (0.4 + 0.6 * r);
    }
    col += vec3(1.0, 0.92, 0.82) * pow(max(mu, 0.0), 6000.0) * 12.0;
  }
  if (tCloud > 0.0) {
    vec3 cp = ro + rd * tCloud;
    float a = clouds(geo(normalize(cp)), mix(4.0, 8.0, uQ));
    if (a > 0.0) col = mix(col, cloudShade(cp, rd, a), a);
  }
  col = col * tv + inS + airglow(ro, rd, tGround);
  col *= vec3(0.95, 1.0, 1.07);    // white balance: a touch cool, like orbital photography
  vec3 sunVis = sunT(ro, uSun, 8);
  col += flare(px, sunVis);
  o = vec4(col, 1.0);
}
`;

  let mouseX = 0, mouseY = 0, mx = 0, my = 0;
  window.addEventListener("pointermove", (e) => {
    mouseX = e.clientX / window.innerWidth - 0.5;
    mouseY = e.clientY / window.innerHeight - 0.5;
  }, { passive: true });

  // ?sun=az,el holds the sun (azimuth from straight ahead, height over the horizon, radians),
  // for testing
  const sunQ = new URLSearchParams(location.search).get("sun");
  const SUN_PIN = sunQ ? sunQ.split(",").map(Number) : null;
  const ORBIT = 200;
  const TILT = +(new URLSearchParams(location.search).get("tilt") || 0);   // look further down, for testing
  const ALT = 0.065;                          // about 400 km over an Earth-sized world
  const dip = Math.acos(1 / (1 + ALT));       // how far below level the horizon sits
  const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  function uniforms(set, t, s) {
    mx += (mouseX - mx) * 0.04;
    my += (mouseY - my) * 0.04;
    const fov = (52 * Math.PI) / 180;
    const F = s.h / (2 * Math.tan(fov / 2));
    set("uF", F);
    set("uPx", s.w / s.cssW);
    set("uAlt", ALT);
    // put the horizon about 70% of the way down the hero, and look up into space while scrolling
    const hero = document.querySelector(".hero");
    const heroH = hero ? hero.getBoundingClientRect().height : s.cssH;
    const target = Math.min(0.72, (heroH * 0.7) / s.cssH);          // fraction from the top
    const below = Math.atan(((target - 0.5) * 2) * Math.tan(fov / 2));
    const scroll = Math.min(window.scrollY, 3000) / Math.max(400, s.cssH);
    const pitch = -(dip - below) + scroll * 0.35 + my * 0.03 - TILT;   // negative looks down
    const yaw = mx * 0.08 + Math.sin(t * 0.02) * 0.02;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    // camera -> world: pitch about x, then yaw about y (columns: right, up, forward)
    const right = [cy, 0, -sy];
    const fwd = [sy * cp, sp, cy * cp];
    const up = [-sy * sp, cp, -cy * sp];
    set("uCam", [...right, ...up, ...fwd]);
    // the sun sits just over the horizon, off to the right, rising very slowly
    // a compressed orbit (one day every ORBIT seconds), starting at sunrise: the sun clears
    // the limb, climbs into full daylight, sets, and the night side's lights come up
    const sunEl = SUN_PIN ? -dip + SUN_PIN[1] : -0.3 + 0.9 * Math.sin((t / ORBIT) * Math.PI * 2 + 0.056);
    const sunAz = SUN_PIN ? SUN_PIN[0] : 0.62;
    const sun = norm([Math.sin(sunAz) * Math.cos(sunEl), Math.sin(sunEl), Math.cos(sunAz) * Math.cos(sunEl)]);
    set("uSun", sun);
    // where the sun lands on screen, for the lens flare
    const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const sz = dot3(sun, fwd);
    if (sz > 0.05) set("uSunPx", s.w / 2 + (F * dot3(sun, right)) / sz, s.h / 2 + (F * dot3(sun, up)) / sz, 1);
    else set("uSunPx", 0, 0, 0);
  }

  const canvas = document.createElement("canvas");
  canvas.id = "skyGL";
  canvas.setAttribute("aria-hidden", "true");
  flat.after(canvas);
  let scene = null;

  function fallback(err) {
    if (err) console.warn("[aerospace] GPU sky unavailable, keeping the still one:", err.message);
    scene?.stop();
    window.AeroSkyGL = null;
    canvas.remove();
    flat.hidden = false;
    document.documentElement.classList.remove("gpu-sky");
  }

  async function boot() {
    try {
      scene = await QGL.Scene.load({
        canvas,
        fragment: FRAG,
        watch: null,
        maxScale: 1.5,
        timeOffset: +(new URLSearchParams(location.search).get("skyt") || 0),   // start later in the orbit, for testing
        post: { exposure: 1.0, bloom: 0.26, vignette: 0.32 },
        uniforms,
        onFail: fallback,
        onSlow: () => {
          gpuTip(true);
          fallback(new Error("too slow on this GPU"));
        },
      });
      scene.start();
    } catch (e) {
      return fallback(e);
    }
    window.AeroSkyGL = scene;
    document.documentElement.classList.add("gpu-sky");
    const pin = new URLSearchParams(location.search).get("skyq");   // ?skyq=N holds rung N, for testing
    if (pin != null) scene.pin(+pin);
    setTimeout(() => gpuTip(false), 8000);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      canvas.classList.add("on");
      setTimeout(() => { if (window.AeroSkyGL) flat.hidden = true; }, scene.reduce ? 0 : 1400);
    }));
  }

  // Browsers choose the GPU, not pages. If the sky ends up on integrated or software
  // graphics below full quality, say how to switch to the fast one (once).
  function gpuTip(slow) {
    const KEY = "aero:gpuTip";
    if (!slow && (!window.AeroSkyGL || scene.rung >= QGL.RUNGS - 1)) return;
    if (document.querySelector(".gpu-tip")) return;
    try { if (localStorage.getItem(KEY)) return; } catch {}
    const name = scene?.renderer() || "";
    const soft = /SwiftShader|llvmpipe|softpipe|Basic Render/i.test(name);
    const intel = /Intel|Iris|UHD Graphics|HD Graphics/i.test(name);
    if (!soft && !intel) return;
    const win = /Windows/.test(navigator.userAgent);
    const tip = document.createElement("aside");
    tip.className = "gpu-tip";
    tip.setAttribute("role", "note");
    tip.innerHTML = soft
      ? `<b>The sky is drawn without your graphics card.</b> Turn on <i>Use graphics acceleration when available</i> in your browser's settings, then restart it.`
      : `<b>The sky is drawn on Intel graphics.</b> ` + (win
        ? `Got an NVIDIA or AMD card? Open Windows <i>Settings › System › Display › Graphics</i>, pick your browser, choose <i>High performance</i>, then restart the browser. Games run faster there too.`
        : `Got a faster graphics card? Set your browser to use it in your system's graphics settings, then restart the browser.`);
    const x = document.createElement("button");
    x.type = "button";
    x.setAttribute("aria-label", "Dismiss");
    x.textContent = "×";
    x.onclick = () => { tip.remove(); try { localStorage.setItem(KEY, "1"); } catch {} };
    tip.append(x);
    document.body.append(tip);
    requestAnimationFrame(() => tip.classList.add("show"));
  }

  const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200));
  if (document.readyState === "complete") idle(boot);
  else window.addEventListener("load", () => idle(boot), { once: true });
})();
