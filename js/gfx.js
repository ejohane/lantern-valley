// How the valley looks: light, time of day, the shared material, the sky, glows and the final picture.
import * as T from '../lib/three.module.min.js';

export const canvas = document.getElementById('view');
export const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.BasicShadowMap;
renderer.toneMapping = T.NoToneMapping;
renderer.info.autoReset = false;
export const scene = new T.Scene();
export const camera = new T.PerspectiveCamera(46, 1, .25, 1600);
export const rnd = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const soft = (rate, dt) => 1 - Math.exp(-rate * dt);
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- One small tiling texture gives every surface its grain: r, g = soft noise, b = fine hash, a = fur strands
const noiseTex = (() => {
  const N = 256, out = new Uint8Array(N * N * 4), cell = (x, y, f, seed) => rnd(((x % f + f) % f) + ((y % f + f) % f) * 57.3 + seed * 13.7);
  const val = (u, v, f, seed) => { const x = u * f, y = v * f, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b); return mix(mix(cell(i, j, f, seed), cell(i + 1, j, f, seed), p), mix(cell(i, j + 1, f, seed), cell(i + 1, j + 1, f, seed), p), q); };
  const fbm = (u, v, f, seed) => { let s = 0, a = .5; for (let o = 0; o < 5; o++, f *= 2, a *= .5) s += a * val(u, v, f, seed + o); return s / .97; };
  const strand = new Float32Array(N * N);
  for (let i = 0; i < 2600; i++) { const x = rnd(i) * N, y = rnd(i + .37) * N, h = .45 + .55 * rnd(i + .71), r = 3.1; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const px = Math.floor(x + a), py = Math.floor(y + b), d = Math.hypot(px + .5 - x, py + .5 - y); if (d < r) { const k = ((py + N) % N) * N + (px + N) % N; strand[k] = Math.max(strand[k], h * (1 - d / r) ** .6); } } }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y * N + x) * 4, u = x / N, v = y / N; out[k] = 255 * fbm(u, v, 4, 1); out[k + 1] = 255 * fbm(u, v, 6, 9); out[k + 2] = 255 * rnd(k + .13); out[k + 3] = 255 * strand[y * N + x]; }
  const t = new T.DataTexture(out, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();

// ---- Time of day. Every surface reads these, so the whole world changes light together.
const LAMPS = 6, C = h => new T.Color(h);
export const U = {
  uTime: { value: 0 }, uNoise: { value: noiseTex }, uSun: { value: new T.Vector3(0, .4, -1).normalize() }, uSunCol: { value: C('#fff') }, uSkyCol: { value: C('#fff') }, uGndCol: { value: C('#fff') },
  uFog: { value: C('#fff') }, uFogSun: { value: C('#fff') }, uDens: { value: .004 }, uTop: { value: C('#fff') }, uMid: { value: C('#fff') }, uHor: { value: C('#fff') }, uCloud: { value: C('#fff') }, uCloudDark: { value: C('#fff') },
  uStars: { value: 0 }, uAurora: { value: 0 }, uGlint: { value: 1 }, uCave: { value: 0 }, uDisc: { value: 1 }, uCap: { value: new T.Color(.86, .9, 1) }, uLeaf: { value: C('#1d5a50') }, uLeafK: { value: 0 }, uLandA: { value: C('#fff') }, uLandB: { value: C('#fff') }, uLandK: { value: 0 }, uFlake: { value: C('#fff') }, uDeep: { value: C('#0f5a72') },
  uLampN: { value: 0 }, uLampPos: { value: Array.from({ length: LAMPS }, () => new T.Vector4(0, -999, 0, 1)) }, uLampCol: { value: Array.from({ length: LAMPS }, () => C('#000')) },
};
// sun: [colour, strength, azimuth (0 = straight downhill, + = right), height in degrees]
const TIMES = [
  { sun: ['#ffcf98', 2.75, -34, 21], sky: ['#5f96f2', 1.0], gnd: ['#c9b4c4', .5], fog: '#d9cbd2', fogSun: ['#ffd9a0', 1.25], dens: .003, top: '#2f74bd', mid: '#8fc0df', hor: '#ffdfb4', cloud: '#fff0dc', dark: '#c3a9c4', stars: 0, aurora: 0, glint: 1, disc: 1, bloom: .1, tint: [1.02, 1, .97] },
  { sun: ['#ffbd7a', 3.0, -28, 15], sky: ['#7391ea', .95], gnd: ['#cf9fb0', .48], fog: '#e0b2b4', fogSun: ['#ffc07a', 1.3], dens: .0038, top: '#3a66b4', mid: '#b7a9d6', hor: '#ffc48e', cloud: '#ffdcb8', dark: '#a98cbc', stars: 0, aurora: 0, glint: .9, disc: 1, bloom: .11, tint: [1.03, .99, .98] },
  { sun: ['#ff8f6b', 2.7, -22, 9], sky: ['#5f78e0', .9], gnd: ['#b27cae', .45], fog: '#b186b6', fogSun: ['#ff9d6c', 1.35], dens: .0044, top: '#2c4098', mid: '#a874bc', hor: '#ff9f7c', cloud: '#ffab92', dark: '#7f67a8', stars: .12, aurora: 0, glint: .6, disc: 1, bloom: .13, tint: [1.03, .97, 1.02] },
  { sun: ['#8ea6ff', .86, -52, 38], sky: ['#4263d2', .5], gnd: ['#6a5fb4', .3], fog: '#3c4a92', fogSun: ['#c98494', .8], dens: .0056, top: '#0d1a4c', mid: '#34489a', hor: '#c77f98', cloud: '#8a7fc0', dark: '#38407f', stars: 1, aurora: 1, glint: .8, disc: 0, bloom: .16, tint: [.98, .98, 1.05] },
];
const A = new T.Color(), B = new T.Color(), lerpC = (u, a, b, k, m = 1) => u.value.copy(A.set(a)).lerp(B.set(b), k).multiplyScalar(m);
// ---- The lands. Snow is the usual one; the others repaint what lies on the ground, on the trees and on every ledge, and tint the sky.
export const LANDS = {
  snow: {},
  blossom: { cap: '#ffb3d2', leaf: ['#b8416f', .85], land: ['#a9dd7c', '#d9ef9f'], sky: ['#3f8fe8', '#9fd6f5', '#ffd9e6', '#e6d3ec'], skyK: .75, flake: '#ffb3d2', glint: 0, sun: '#ffe6c4' },
  candy: { cap: '#ffffff', leaf: ['#5fd6b4', .85], land: ['#ffc3dc', '#ffe3ee'], sky: ['#6d7df0', '#c5a8fb', '#ffd3e4', '#f3c6e4'], skyK: .8, flake: '#fff3b0', glint: .7, sun: '#ffe2c8' },
  canyon: { cap: '#ffa526', leaf: ['#a3361f', .85], land: ['#e08a4c', '#f2b26a'], sky: ['#3a6fd0', '#f0a583', '#ffd08a', '#e8a98a'], skyK: .75, flake: '#ff9a3a', glint: 0, sun: '#ffd29a' },
  beach: { cap: '#ffe9b8', leaf: ['#2f9e58', .7], land: ['#ffe0a0', '#fff0c8'], sky: ['#1f8fe6', '#74d0f2', '#d9f5ee', '#bfe6ea'], skyK: .85, flake: '#ffffff', glint: .5, sun: '#fff0cc', deep: '#16b8b4' },
  stars: { cap: '#7df0e4', leaf: ['#5a48c8', .85], land: ['#8d83e6', '#b7a6ff'], sky: ['#120c40', '#4a2f9c', '#d977d0', '#5a4bb0'], skyK: .9, flake: '#9ff5ff', glint: 1, sun: '#d8c4ff', stars: 1, aurora: 1, night: 1, deep: '#3a35c0' },
};
export let land = 'snow'; let landK = 0; export function setLand(name = 'snow', k = 1) { land = name; const L = LANDS[name]; landK = name === 'snow' ? 0 : k; U.uCap.value.setRGB(.86, .9, 1); U.uLeafK.value = 0; U.uLandK.value = landK; U.uFlake.value.set('#ffffff'); if (landK) { U.uCap.value.lerp(A.set(L.cap), k); U.uLeaf.value.set(L.leaf[0]); U.uLeafK.value = L.leaf[1] * k; U.uLandA.value.set(L.land[0]); U.uLandB.value.set(L.land[1]); U.uFlake.value.lerp(A.set(L.flake), k); } setTime(hour); }
export const look = { bloom: .1, tint: new T.Vector3(1, 1, 1), focus: 0, wipe: 0, rays: 1 };
export let hour = 0;
export function setTime(t) { // 0 = golden afternoon, 1 = late gold, 2 = pink sunset, 3 = lantern-lit evening
  hour = t = clamp(t, 0, 3); const i = Math.min(2, Math.floor(t)), k = t - i, a = TIMES[i], b = TIMES[i + 1], n = q => mix(q(a), q(b), k);
  lerpC(U.uSunCol, a.sun[0], b.sun[0], k, n(q => q.sun[1])); lerpC(U.uSkyCol, a.sky[0], b.sky[0], k, n(q => q.sky[1])); lerpC(U.uGndCol, a.gnd[0], b.gnd[0], k, n(q => q.gnd[1]));
  lerpC(U.uFog, a.fog, b.fog, k); lerpC(U.uFogSun, a.fogSun[0], b.fogSun[0], k, n(q => q.fogSun[1])); lerpC(U.uTop, a.top, b.top, k); lerpC(U.uMid, a.mid, b.mid, k); lerpC(U.uHor, a.hor, b.hor, k); lerpC(U.uCloud, a.cloud, b.cloud, k); lerpC(U.uCloudDark, a.dark, b.dark, k);
  const az = n(q => q.sun[2]) * Math.PI / 180, el = n(q => q.sun[3]) * Math.PI / 180; U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  U.uDens.value = n(q => q.dens); U.uStars.value = n(q => q.stars); U.uAurora.value = Math.max(0, n(q => q.aurora) * 1.6 - .6); U.uGlint.value = n(q => q.glint); U.uDisc.value = n(q => q.disc);
  lerpC(U.uDeep, '#1a9aa0', '#1257a8', clamp(t / 3), .6); look.bloom = n(q => q.bloom);
  if (landK) { const L = LANDS[land], late = smooth(1, 3, t), w = L.skyK * landK * (L.night ? 1 : 1 - late * .72); ['uTop', 'uMid', 'uHor', 'uFog'].forEach((u, i) => U[u].value.lerp(A.set(L.sky[i]), w)); U.uCloud.value.lerp(A.set(L.sky[2]), w * .5); U.uGlint.value *= mix(1, L.glint, landK); const s = Math.max(...U.uSunCol.value.toArray()); U.uSunCol.value.lerp(A.set(L.sun).multiplyScalar(s), .7 * landK * (1 - late * .7)); U.uDens.value *= mix(1, .8, landK); if (L.deep) U.uDeep.value.lerp(A.set(L.deep).multiplyScalar(.6), landK * .8); if (L.stars) { U.uStars.value = Math.max(U.uStars.value, L.stars * landK); U.uAurora.value = Math.max(U.uAurora.value, .8 * landK); U.uSkyCol.value.lerp(A.set('#8f7bff'), .45 * landK); U.uDisc.value *= 1 - .75 * landK; } } look.tint.set(...[0, 1, 2].map(j => mix(a.tint[j], b.tint[j], k)));
}

// ---- The sun and its shadow follow whoever we are looking at
const sun = new T.DirectionalLight('#fff', 1); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -.0012; sun.shadow.normalBias = .07; sun.shadow.radius = 3.5;
Object.assign(sun.shadow.camera, { near: 1, far: 190 }); sun.layers.enable(1); sun.layers.enable(2); scene.add(sun, sun.target);
export function aimSun(x, y, z, size = 34) {
  const c = sun.shadow.camera; if (c.right !== size) { c.left = c.bottom = -size; c.right = c.top = size; c.updateProjectionMatrix(); }
  const g = size * 2 / 1536 * 8; x = Math.round(x / g) * g; y = Math.round(y / g) * g; z = Math.round(z / g) * g; sun.target.position.set(x, y, z); sun.position.set(x, y, z).addScaledVector(U.uSun.value, 95);
}

// ---- The shared material
const COMMON = `
uniform float uTime, uDens, uGlint, uCave; uniform sampler2D uNoise; uniform vec3 uSun, uSunCol, uSkyCol, uGndCol, uFog, uFogSun; uniform int uLampN; uniform vec4 uLampPos[${LAMPS}]; uniform vec3 uLampCol[${LAMPS}];
vec3 fogged(vec3 c, vec3 P, float amount){ vec3 d = P - cameraPosition; float far = length(d); d /= far; float f = 1. - exp(-pow(far * uDens * amount, 1.35)); vec3 fc = mix(uFog, uFogSun, pow(max(dot(d, uSun), 0.), 5.) * .85); return mix(c, fc, f); }
`;
const VERT = `
#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
attribute vec4 tint;
varying vec4 vTint; varying vec3 vP, vN, vO, vON; varying float vRand;
uniform float uTime, uWind;
#ifdef SWIM
uniform float uT, uA, uC;
#endif
#ifdef FUR
attribute float fur, shell; varying float vShell, vFur; uniform vec3 uBlow;
#endif
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  vRand = 0.;
  #ifdef USE_INSTANCING
  vRand = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9, 78.2))) * 437.5);
  #endif
  #ifdef WIND
  { float w = smoothstep(0., 6., position.y) * uWind; transformed.x += sin(uTime * 1.3 + vRand * 40. + position.y * .5) * w; transformed.z += cos(uTime * 1.1 + vRand * 30. + position.y * .4) * w * .7; }
  #endif
  #ifdef SWIM
  { float w = .5 - position.z; transformed.x += sin(uT - w * 4.2) * uA * (.12 + w * w) + uC * (w - .5) * (w - .5); }
  #endif
  vO = position; vON = normal; vTint = tint;
  #ifdef FUR
  vShell = shell; vFur = fur; transformed += normal * fur * shell;
  #endif
  #include <skinning_vertex>
  vec4 worldPosition = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
  worldPosition = instanceMatrix * worldPosition;
  #endif
  worldPosition = modelMatrix * worldPosition;
  #ifdef FUR
  worldPosition.xyz += (uBlow + vec3(0., -.35, 0.)) * fur * shell * shell * .8;
  #endif
  vP = worldPosition.xyz; vN = inverseTransformDirection(transformedNormal, viewMatrix);
  #include <shadowmap_vertex>
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}`;
const FRAG = `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
varying vec4 vTint; varying vec3 vP, vN, vO, vON; varying float vRand;
uniform vec3 uCap, uLeaf, uLandA, uLandB; uniform float uLeafK, uLandK; uniform float uCover, uWrap, uSoft, uRim, uFogK, uGlow, uAlpha, uShine, uGrain; uniform vec3 uPaint;
#ifdef WET
uniform vec3 uDeep; uniform float uMurk;
#endif
#ifdef FUR
varying float vShell, vFur; uniform float uStrand;
#endif
${COMMON}
#if NUM_DIR_LIGHT_SHADOWS > 0
// A few scattered samples look as soft as three.js's own shadows here, for a fraction of the work
float shade(float dist, float soft){
  vec3 c = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w; if (!receiveShadow || dist > 90. || c.x < .002 || c.x > .998 || c.y < .002 || c.y > .998 || c.z > 1.) return 1.;
  c.z += directionalLightShadows[0].shadowBias; if (soft < .5) return texture2DCompare(directionalShadowMap[0], c.xy, c.z);
  float a = 6.283 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))), s = sin(a), k = cos(a), t = 0.; mat2 m = mat2(k, s, -s, k) / directionalLightShadows[0].shadowMapSize.x * 1.9;
  t += texture2DCompare(directionalShadowMap[0], c.xy + m * vec2(.35, 0.), c.z); t += texture2DCompare(directionalShadowMap[0], c.xy + m * vec2(-.5, .55), c.z); t += texture2DCompare(directionalShadowMap[0], c.xy + m * vec2(.1, -.95), c.z); t += texture2DCompare(directionalShadowMap[0], c.xy + m * vec2(.75, .85), c.z); return t * .25; }
#endif
void main(){
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vP), alb = vTint.rgb * uPaint; float ao = 1., alpha = uAlpha, sparkle = 0., snow = 0.;
  float dist = length(cameraPosition - vP);
  #ifdef GROUND
  { // wind-blown snow: a little relief, softer with distance
    vec2 q = vP.xz; float near = exp(-dist * .035);
    vec2 e = vec2(.09, 0.); float h0 = texture2D(uNoise, q * .11).r; vec2 g = vec2(0.); if (dist < 70.) { float hx = texture2D(uNoise, (q + e.xy) * .11).r, hz = texture2D(uNoise, (q + e.yx) * .11).r; g = vec2(hx - h0, hz - h0) * 5.5 * near; } 
    float b0 = texture2D(uNoise, q * vec2(.021, .013)).g, bx = texture2D(uNoise, (q + vec2(.8, 0.)) * vec2(.021, .013)).g, bz = texture2D(uNoise, (q + vec2(0., .8)) * vec2(.021, .013)).g;
    g += vec2(bx - b0, bz - b0) * 2.6 * exp(-dist * .008);
    N = normalize(N - vec3(g.x, 0., g.y)); snow = 1.;
    alb *= .94 + .1 * h0; if (uLandK > 0.) { float m = smoothstep(.3, .68, texture2D(uNoise, q * .017).r * .6 + texture2D(uNoise, q * .09).g * .4); alb *= mix(vec3(1.), mix(uLandA, uLandB, m) * (.9 + .2 * h0), uLandK); snow = 1. - uLandK * .7; }
  }
  #endif
  if (uLandK > 0. && abs(alb.r - .8963) + abs(alb.g - .9131) + abs(alb.b - .9823) < .012) alb = mix(alb, uCap, uLandK); // every ledge that carries snow
  #ifdef WIND
  alb = mix(alb, uLeaf * (.35 + 3. * alb.g), uLeafK);
  #endif
  #ifdef COVER
  { float n = texture2D(uNoise, (vP.xz * .23 + vP.y * .17) * uGrain).r * .6 + texture2D(uNoise, (vP.zx * 1.1 + vP.y * .7) * uGrain).g * .4, up = N.y + (n - .5) * .7; float c = smoothstep(uCover, uCover + .16, up); alb = mix(alb, uCap, c); snow = c * (1. - uLandK * .7); }
  #endif
  #ifdef FUR
  {
    vec3 w = pow(abs(vON), vec3(4.)); w /= w.x + w.y + w.z; vec3 q = vO * uStrand; float st = texture2D(uNoise, q.yz).a * w.x + texture2D(uNoise, q.xz + .3).a * w.y + texture2D(uNoise, q.xy + .7).a * w.z;
    if (vShell > 0.) { if (vFur < .004) discard; float a = smoothstep(vShell * .92 - .02, vShell * .92 + .16, st); if (a < .2) discard; alpha = a; }
    float k = smoothstep(.01, .05, vFur); ao = mix(1., .42 + .68 * vShell, k); alb *= mix(1., .86 + .3 * st, k);
  }
  #endif
  #if NUM_DIR_LIGHT_SHADOWS > 0
  #ifdef FUR
  float sh = shade(dist, 0.);
  #else
  float sh = shade(dist, 1.);
  #endif
  #else
  float sh = 1.;
  #endif
  float nl = dot(N, uSun), wrap = mix(uWrap, .35, snow), d = clamp((nl + wrap) / (1. + wrap), 0., 1.); d *= d * (3. - 2. * d) * .35 + .65; 
  float lit = d * mix(smoothstep(-.25, .25, nl) * .0 + .06, 1., sh);
  vec3 warm = mix(vec3(1.), vec3(1.25, .82, .72), uSoft * (1. - snow * .6) * 4. * d * (1. - d));
  vec3 amb = mix(uGndCol, uSkyCol, N.y * .5 + .5) * ao;
  float nv = clamp(dot(N, V), 0., 1.), back = pow(clamp(dot(V, -uSun) * .5 + .5, 0., 1.), 2.), fr = pow(1. - nv, 3.);
  vec3 c = alb * (uSunCol * lit * warm + amb);
  c += (uSunCol * back * (.25 + .75 * sh) * .55 + uSkyCol * .18) * fr * uRim * mix(1., .35, snow) * ao * (alb * .7 + .3);
  // lanterns close by really light the snow and whoever passes
  for (int i = 0; i < ${LAMPS}; i++) { if (i >= uLampN) break; vec3 l = uLampPos[i].xyz - vP; float r = dot(l, l), R = uLampPos[i].w; float f = max(0., 1. - r / (R * R)); f *= f / (1. + r * .12); c += alb * uLampCol[i] * f * (max(0., dot(N, l) / sqrt(r + .01)) * .8 + .28) * ao; }
  if (uShine > 0.) { vec3 H = normalize(V + uSun); c += uSunCol * pow(max(0., dot(N, H)), 60.) * uShine * sh + uSkyCol * fr * uShine * .5; }
  #ifdef SPARK
  if (uGlint > 0. && dist < 46.) { // tiny ice crystals that catch the light as you move
    vec2 q = vP.xz * 9.; vec2 id = floor(q); vec3 r = texture2D(uNoise, (id + .5) / 256.).bga; float rr = texture2D(uNoise, (id.yx + 31.5) / 256.).b; vec2 o = fract(q) - .5 - (vec2(r.x, rr) - .5) * .6;
    float tw = fract(r.x * 7. + rr * 3. + dot(V, vec3(3.1, 5.3, 4.7)) * 1.4); float s = smoothstep(.93, 1., tw) * smoothstep(.16, .02, length(o)) * step(.55, r.x);
    c += (uSunCol * (.2 + .8 * sh) + uSkyCol * .5) * s * 2.6 * uGlint * snow * smoothstep(46., 12., dist) * (.25 + back);
  }
  #endif
  #ifdef WET
  if (vP.y < 0.) { // under the lake: dancing light on top, then everything sinks into blue
    float a = texture2D(uNoise, vP.xz * .13 + uTime * .013).r, b = texture2D(uNoise, vP.zx * .17 - uTime * .011).g, web = pow(max(0., 1. - abs(a - b) * 3.4), 7.);
    c += alb * (uSunCol * .5 + uDeep * 3.) * web * max(N.y, 0.) * exp(vP.y * .45); c = mix(c, uDeep, 1. - exp(vP.y * uMurk)); }
  #endif
  c += vTint.rgb * vTint.a * uGlow;
  #ifdef ICE
  { float thin = fr; float v = texture2D(uNoise, vP.xz * .07 + vP.y * .05).r; c = mix(c, vec3(.04, .42, .66) * (.35 + v) * uCave + c * .35, .75) + vec3(.35, .95, 1.) * pow(v, 4.) * 1.5 * uCave; }
  #endif
  gl_FragColor = vec4(fogged(c, vP, uFogK), alpha);
}`;
export function material(o = {}) {
  const { defs = '', side = T.FrontSide, transparent = false, ...v } = o, defines = {}; for (const d of defs.split(' ')) if (d) defines[d] = '';
  const val = { uCover: .5, uWrap: .3, uSoft: .5, uRim: 1, uFogK: 1, uGlow: 3, uAlpha: 1, uShine: 0, uGrain: 1, uPaint: C('#fff'), uWind: .05, uStrand: 1.2, uBlow: new T.Vector3(), uMurk: .34, uT: 0, uA: .08, uC: 0, ...v }, uniforms = { ...T.UniformsUtils.clone(T.UniformsLib.lights), ...U };
  for (const k in val) uniforms[k] = { value: typeof val[k] === 'string' ? C(val[k]) : val[k] };
  const m = new T.ShaderMaterial({ defines, uniforms, vertexShader: VERT, fragmentShader: FRAG, lights: true, side, transparent }); if ('FUR' in defines) m.alphaToCoverage = true; return m;
}
export const MAT = {};
MAT.plain = material(); MAT.snowy = material({ defs: 'COVER' }); MAT.ground = material({ defs: 'GROUND SPARK', uRim: .5 }); MAT.tree = material({ defs: 'COVER WIND', uCover: .42, uWrap: .45, uRim: 1.1 }); MAT.glossy = material({ uShine: 1.2 }); MAT.two = material({ side: T.DoubleSide, uWrap: .6 });

// ---- Sky
const dome = new T.Mesh(new T.SphereGeometry(1000, 32, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: U,
  vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww; }',
  fragmentShader: `varying vec3 vD; uniform vec3 uTop, uMid, uHor, uCloud, uCloudDark; uniform float uStars, uAurora, uDisc; ${COMMON}
  void main(){
    vec3 d = normalize(vD); float h = d.y, s = max(dot(d, uSun), 0.);
    vec3 c = mix(uHor, uMid, smoothstep(-.02, .2, h)); c = mix(c, uTop, smoothstep(.08, .5, h));
    c = mix(c, uFogSun, pow(s, 6.) * .5 * uDisc * smoothstep(.5, .0, h)); c = mix(uFog, c, smoothstep(-.06, .05, h));
    c += uSunCol * (pow(s, 90.) * .35 + pow(s, 14.) * .1) * uDisc + vec3(1., .93, .8) * smoothstep(.99935, .99965, s) * 9. * uDisc;
    if (uStars > .01 && h > 0.) { vec2 q = d.xz / (1. + h) * 60.; vec2 id = floor(q); float r = texture2D(uNoise, (id + .5) / 256.).b, r2 = texture2D(uNoise, (id.yx + 77.5) / 256.).b; vec2 o = fract(q) - .5 - (vec2(r2, fract(r * 9.)) - .5) * .7; float tw = .7 + .3 * sin(uTime * 1.7 + r2 * 40.); c += vec3(.95, .95, 1.) * smoothstep(.09 * (.5 + r2), 0., length(o)) * step(.72, r) * tw * uStars * 2.2 * smoothstep(.02, .3, h); }
    if (uAurora > .01 && h > .03) { // slow curtains of light
      vec3 a = vec3(0.); for (int i = 0; i < 8; i++) { float t = float(i) / 7., alt = .75 + t * .55; vec2 q = d.xz / (h + .22) * alt; float n = texture2D(uNoise, q * vec2(.035, .055) + vec2(uTime * .0016, .1)).r, m = texture2D(uNoise, q * .09 + vec2(-uTime * .003, .4)).g; float band = exp(-abs(n - .5) * 34.) * smoothstep(.36, .62, m); a += mix(vec3(.12, 1., .62), vec3(.55, .3, 1.), t) * band * exp(-t * 1.5) * (.25 + .75 * smoothstep(0., .12, t)); }
      c += a * .3 * uAurora * smoothstep(.04, .3, h); }
    if (h > .0) { vec2 q = d.xz / (h + .16); float n = texture2D(uNoise, q * vec2(.05, .11) + uTime * .0012).r * .62 + texture2D(uNoise, q * vec2(.13, .31) - uTime * .001).g * .38; float k = smoothstep(.5, .78, n) * smoothstep(.02, .2, h) * (1. - uAurora * .75); vec3 cc = mix(uCloudDark, uCloud, smoothstep(.85, .5, n) * .6 + .4) + uSunCol * pow(s, 8.) * .28 * uDisc; c = mix(c, cc, k * .8); }
    gl_FragColor = vec4(c, 1.);
  }` }));
dome.frustumCulled = false; dome.renderOrder = 4; dome.layers.enable(1); scene.add(dome);

// ---- Soft round lights: stars, lanterns, windows, sparks. All drawn in one go.
const GL = 700, gP = new Float32Array(GL * 3), gC = new Float32Array(GL * 4), gGeo = new T.BufferGeometry(); gGeo.setAttribute('position', new T.BufferAttribute(gP, 3).setUsage(T.DynamicDrawUsage)); gGeo.setAttribute('col', new T.BufferAttribute(gC, 4).setUsage(T.DynamicDrawUsage));
const glowU = { uPx: { value: 1 }, uFlat: { value: 0 } }, glows = new T.Points(gGeo, new T.ShaderMaterial({ uniforms: { ...U, ...glowU }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  vertexShader: 'attribute vec4 col; uniform float uPx; varying vec4 vC; varying float vF; void main(){ vC = col; vec4 p = viewMatrix * vec4(position, 1.); vF = -p.z; p.z += min(.8, -p.z * .1); gl_Position = projectionMatrix * p; gl_PointSize = min(col.a * uPx / max(.5, vF), 420.); }',
  fragmentShader: 'uniform float uDens; varying vec4 vC; varying float vF; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float a = pow(1. - r, 2.6) + smoothstep(.22, .0, r) * 1.4; gl_FragColor = vec4(vC.rgb * a * exp(-vF * uDens * .7) * smoothstep(1.5, 7., vF), 1.); }' }));
glows.frustumCulled = false; glows.renderOrder = 10; scene.add(glows); let gN = 0; const gc = new T.Color(), colours = new Map();
const linear = h => { let c = colours.get(h); if (!c) colours.set(h, c = new T.Color(h)); return c; };
export function glow(x, y, z, size, colour = '#ffb95e', k = 1) { if (gN >= GL || k <= .002) return; const c = linear(colour); gP[gN * 3] = x; gP[gN * 3 + 1] = y; gP[gN * 3 + 2] = z; gC[gN * 4] = c.r * k; gC[gN * 4 + 1] = c.g * k; gC[gN * 4 + 2] = c.b * k; gC[gN * 4 + 3] = size; gN++; }
// The few lamps nearest the camera's subject light up what is around them.
export const newFrame = () => { gN = 0; };
const lampList = []; export function lamp(x, y, z, reach, colour, k = 1) { if (k > .01) lampList.push({ x, y, z, reach, c: linear(colour), k }); }
export function pickLamps(fx, fy, fz) { lampList.forEach(l => { l.d = Math.hypot(l.x - fx, l.y - fy, l.z - fz); }); lampList.sort((a, b) => a.d - b.d); U.uLampN.value = Math.min(LAMPS, lampList.length); for (let i = 0; i < LAMPS; i++) { const l = lampList[i], p = U.uLampPos.value[i], c = U.uLampCol.value[i]; if (l) { p.set(l.x, l.y, l.z, l.reach); const edge = lampList[LAMPS] ? smooth(lampList[LAMPS].d, lampList[LAMPS].d * .8, l.d) : 1; c.copy(l.c).multiplyScalar(l.k * edge); } else c.set(0); } lampList.length = 0; }

// ---- The final picture: glow, sun rays, a gentle grade
const quad = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), null), qScene = new T.Scene(), qCam = new T.Camera(); quad.frustumCulled = false; qScene.add(quad);
const pass = (frag, uniforms) => new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v;' + frag });
const down = pass('uniform sampler2D t; uniform vec2 px; uniform float first; vec3 g(vec2 o){ vec3 c = min(texture2D(t, v + o * px).rgb, vec3(12.)); return first > .5 ? c / (1. + max(c.r, max(c.g, c.b)) * .25) : c; } void main(){ gl_FragColor = vec4((g(vec2(0.)) * 4. + g(vec2(1.)) + g(vec2(-1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.))) / 8., 1.); }', { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } });
const up = pass('uniform sampler2D t, b; uniform vec2 px; uniform float k; void main(){ vec3 c = vec3(0.); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) c += texture2D(t, v + vec2(float(i), float(j)) * px).rgb * (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.); gl_FragColor = vec4(mix(texture2D(b, v).rgb, c / 16., k), 1.); }', { t: { value: null }, b: { value: null }, px: { value: new T.Vector2() }, k: { value: .62 } });
const rays = pass('uniform sampler2D t; uniform vec2 sun; uniform float k; void main(){ vec2 d = (sun - v) / 14.; vec3 c = vec3(0.); vec2 p = v; float w = 1.; for (int i = 0; i < 14; i++) { vec3 s = texture2D(t, p).rgb; float l = max(s.r, max(s.g, s.b)); c += s * smoothstep(1., 2.6, l) * w; w *= .93; p += d; } gl_FragColor = vec4(c / 14. * k, 1.); }', { t: { value: null }, sun: { value: new T.Vector2() }, k: { value: 0 } });
const last = pass(`uniform sampler2D t, b, r, s; uniform float bloom, focus, wipe, time, asp; uniform vec3 tint;
  vec3 film(vec3 x){ return clamp((x * (2.35 * x + .06)) / (x * (2.25 * x + .62) + .12), 0., 1.); }
  void main(){ vec3 c = texture2D(t, v).rgb; float e = smoothstep(.3, .62, abs(v.y - .36)) * focus; if (e > .001) c = mix(c, texture2D(s, v).rgb, e);
    c = mix(c, texture2D(b, v).rgb * 1.25, bloom) + texture2D(r, v).rgb; c *= tint * .74; vec2 q = v - .5; c *= 1. - dot(q, q) * .42; c = film(c);
    float l = dot(c, vec3(.3, .6, .1)); c = mix(vec3(l), c, 1.13); c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0001)), vec3(1. / 2.4)) - .055, step(.0031308, c));
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23)) + time) * 43758.5) - .5) / 160.;
    gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, b: { value: null }, r: { value: null }, s: { value: null }, bloom: { value: .1 }, focus: { value: 0 }, wipe: { value: 0 }, time: { value: 0 }, asp: { value: 1 }, tint: { value: look.tint } });
const HF = { type: T.HalfFloatType, depthBuffer: false }, main = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, samples: 4 }), chain = Array.from({ length: 6 }, () => new T.WebGLRenderTarget(8, 8, HF)), ups = Array.from({ length: 5 }, () => new T.WebGLRenderTarget(8, 8, HF)), rayT = new T.WebGLRenderTarget(8, 8, HF);
let W = 8, H = 8, ratio = Math.min(devicePixelRatio || 1, 1.4); try { ratio = Math.min(ratio, +localStorage.getItem('lantern-valley-detail') || 9); } catch { /* nothing saved */ }
export function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); W = Math.max(8, Math.floor(w * ratio)); H = Math.max(8, Math.floor(h * ratio)); main.setSize(W, H); chain.forEach((c, i) => c.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1))); ups.forEach((c, i) => c.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1))); rayT.setSize(Math.max(2, W >> 2), Math.max(2, H >> 2));
  camera.aspect = w / h; camera.fov = clamp(2 * Math.atan(Math.tan(.46) / Math.min(1.45, camera.aspect)) * 180 / Math.PI, 42, 68); camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
// If a tablet can't keep up, draw fewer pixels rather than fewer frames, and remember it for next time.
let times = [], calm = 0; export function keepUp(ms) {
  if (ms > 120) return; times.push(ms); if (times.length < 45) return; times.sort((a, b) => a - b); const t = times[24]; times = []; if (calm-- > 0) return;
  if (t > 18.5 && ratio > .8) { ratio = Math.max(.8, ratio * clamp(Math.sqrt(16 / t), .72, .92)); calm = 1; resize(); try { localStorage.setItem('lantern-valley-detail', ratio.toFixed(2)); } catch { /* can't save here */ } } }
export const detail = () => ratio;
const run = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(qScene, qCam); }, sp = new T.Vector3();
export function draw() {
  renderer.info.reset(); gGeo.setDrawRange(0, gN); gGeo.attributes.position.needsUpdate = gGeo.attributes.col.needsUpdate = true; gN = 0; glowU.uPx.value = H / (2 * Math.tan(camera.fov * Math.PI / 360));
  renderer.setRenderTarget(main); renderer.render(scene, camera);
  let src = main; chain.forEach((c, i) => { down.uniforms.t.value = src.texture; down.uniforms.px.value.set(1 / src.width, 1 / src.height); down.uniforms.first.value = i ? 0 : 1; run(down, c); src = c; });
  let low = chain[5]; for (let i = 4; i >= 0; i--) { up.uniforms.t.value = low.texture; up.uniforms.b.value = chain[i].texture; up.uniforms.px.value.set(1 / low.width, 1 / low.height); run(up, ups[i]); low = ups[i]; }
  sp.copy(camera.position).addScaledVector(U.uSun.value, 500).project(camera); const vis = sp.z < 1 ? smooth(1.5, .8, Math.max(Math.abs(sp.x), Math.abs(sp.y))) * U.uDisc.value * look.rays : 0; rays.uniforms.t.value = chain[1].texture; rays.uniforms.sun.value.set(sp.x * .5 + .5, sp.y * .5 + .5); rays.uniforms.k.value = vis * .3; run(rays, rayT);
  const u = last.uniforms; u.t.value = main.texture; u.b.value = ups[0].texture; u.s.value = ups[1].texture; u.r.value = rayT.texture; u.bloom.value = look.bloom; u.focus.value = look.focus; u.time.value = U.uTime.value % 7; run(last, null);
}
