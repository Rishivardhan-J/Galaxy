// Lazy 3D planet renderer: a real lit sphere, cloud layer, atmosphere halo and ring mesh, drawn in one
// shared offscreen WebGL context and blitted into each planet's own 2D canvas. Monochrome, no textures.
// Each planet has spin physics (kick, grab, fling), a full 3D light and a pointer lean.
import type { PlanetParams } from './glPlanet'

const D = 5 // camera distance; planet radius is 1
const SEG_LON = 40, SEG_LAT = 24, RING_SEG = 72
const R_IN = 1.28, R_OUT = 1.95
const HALO = 1.12
const INCLINE = 0.3
const LEAN = 0.44 // radians at |look| = 1 (about 25 degrees)
const BASE_SPIN = 0.35 // rad/s, about 18 s a turn
const SUNRISE_MS = 1400
const MAX_DPR = 1.5

const VERT = `attribute vec3 p;
uniform mat3 uO; uniform float uF, uScale;
varying vec3 vP, vW;
void main(){
  vP = p;
  vec3 w = uO * (p * uScale); vW = w;
  float dz = ${D}. - w.z;
  gl_Position = vec4(w.xy * uF, 1.6667*dz - 5.3333, dz);
}`

const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vP, vW;
uniform float seed, bands, uMode;
uniform vec3 uL; uniform mat3 uO; uniform vec2 uR1, uR2;
float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))+seed)*43758.5453); }
float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm4(vec3 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
float fbm3(vec3 p){ float a=.5, s=0.; for(int i=0;i<3;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s/.875; }
float fbm2(vec3 p){ return (n(p)*.5 + n(p*2.03)*.25)/.75; }
vec3 rotY(vec3 p, vec2 cs){ return vec3(p.x*cs.x + p.z*cs.y, p.y, -p.x*cs.y + p.z*cs.x); }
float bayer(vec2 c){ vec2 m=mod(c,4.); float x=m.x, y=m.y;
  float v = mod(x,2.)<1. ? (mod(y,2.)<1.?0.:12.) : (mod(y,2.)<1.?8.:4.);
  v += (x>=2. ? 2. : 0.) + (y>=2. ? 3. : 0.); return v/16.; }
void main(){
  vec3 L = normalize(uL);
  vec3 V = normalize(vec3(0.,0.,${D}.) - vW);
  vec3 ringN = uO * vec3(0.,1.,0.);
  float col, alpha = 1.;
  if (uMode > 1.5) {
    // atmosphere: far side of a slightly larger shell, brightest just outside the planet's edge
    vec3 nh = normalize(vW);
    float vd = dot(nh, V);
    if (vd > 0.) discard;
    float r = sqrt(max(0., 1. - vd*vd));
    float g = pow(1. - smoothstep(.885, 1., r), 2.);
    col = .42 * g * (.12 + .88*smoothstep(-.35, .6, dot(nh, L)));
    gl_FragColor = vec4(vec3(col), col);
    return;
  }
  if (uMode < .5) {
    vec3 nrm = normalize(vW), base = normalize(vP);
    vec3 o = rotY(base, uR1);
    float surf = fbm4(o*2.2 + seed);
    float band = .5 + .5*sin(o.y*bands*3. + surf*4.);
    float tex = mix(surf, band, .55);
    float d = dot(nrm, L);
    float diff = pow(max(d, 0.), .8);
    // clouds drift at their own speed and drop a soft shadow toward the dark side
    vec3 Lo = L * uO;
    float cl = smoothstep(.5, .78, fbm3(rotY(base, uR2)*3.1 + seed*1.7));
    float sh = smoothstep(.5, .78, fbm2(rotY(normalize(base - Lo*.06), uR2)*3.1 + seed*1.7));
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(nrm, H), 0.), 36.) * .32 * (1. - cl) * step(0., d);
    float ground = diff * (.3 + .75*tex) * (1. - .55*sh) + spec;
    col = mix(ground, .1 + diff, cl*.8);
    float fres = pow(1. - max(dot(nrm, V), 0.), 2.5);
    col += .04 + fres * (.1 + .45*smoothstep(-.4, .6, d));
    float dn = dot(L, ringN);
    if (abs(dn) > .02) {
      float t = -dot(vW, ringN) / dn;
      float rr = length(vW + L*t);
      if (t > 0. && rr > ${R_IN} && rr < ${R_OUT}) col *= .4;
    }
  } else {
    float r = length(vP);
    float s = .5 + .5*sin(r*38. + seed);
    float rc = (.25 + .55*s) * (r < 1.4 ? .5 : 1.);
    float b = dot(vW, L), disc = b*b - (dot(vW, vW) - 1.);
    col = rc * ((b < 0. && disc > 0.) ? .25 : 1.);
    alpha = .9 - .35*smoothstep(1.7, ${R_OUT}, r);
  }
  col = clamp(col + (bayer(gl_FragCoord.xy) - .5) / 14., 0., 1.);
  gl_FragColor = vec4(vec3(col)*alpha, alpha);
}`

// Per-canvas state survives re-registration (a re-render, the 2D->3D swap).
interface State {
  light: [number, number, number]; look: [number, number]; lookT: [number, number]
  angle: number; vel: number; speed: number; grabbed: boolean; born: number
}
interface Slot { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; params: PlanetParams; px: number; rn: number; st: State; visible: boolean; io: IntersectionObserver | null }

const states = new WeakMap<HTMLCanvasElement, State>()
let gl: WebGLRenderingContext | null = null
let glCanvas: HTMLCanvasElement | null = null
let prog: WebGLProgram | null = null
let bufs: WebGLBuffer[] = []
let U: Record<string, WebGLUniformLocation | null> = {}
let sphereCount = 0, ringCount = 0
const slots = new Set<Slot>()
let raf = 0, animate = true, releaseTimer = 0
let failCb: (() => void) | null = null

export function onFail(cb: () => void) { failCb = cb }

function buildMesh() {
  const pos: number[] = [], idx: number[] = []
  for (let y = 0; y <= SEG_LAT; y++) {
    const v = (y / SEG_LAT) * Math.PI
    for (let x = 0; x <= SEG_LON; x++) {
      const u = (x / SEG_LON) * Math.PI * 2
      pos.push(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u))
    }
  }
  for (let y = 0; y < SEG_LAT; y++) for (let x = 0; x < SEG_LON; x++) {
    const a = y * (SEG_LON + 1) + x, b = a + SEG_LON + 1
    idx.push(a, b, a + 1, b, b + 1, a + 1)
  }
  sphereCount = idx.length
  const base = pos.length / 3
  for (let i = 0; i <= RING_SEG; i++) {
    const u = (i / RING_SEG) * Math.PI * 2, c = Math.cos(u), s = Math.sin(u)
    pos.push(c * R_IN, 0, s * R_IN, c * R_OUT, 0, s * R_OUT)
  }
  for (let i = 0; i < RING_SEG; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  ringCount = idx.length - sphereCount
  return { pos: new Float32Array(pos), idx: new Uint16Array(idx) }
}

function init(): boolean {
  if (gl) return true
  try {
    glCanvas = document.createElement('canvas')
    glCanvas.width = glCanvas.height = 1
    glCanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail() })
    gl = glCanvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true, depth: true })
    if (!gl) throw new Error('no webgl')
    const g = gl
    const mk = (type: number, src: string) => { const s = g.createShader(type)!; g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s) ?? 'shader'); return s }
    prog = g.createProgram()!
    g.attachShader(prog, mk(g.VERTEX_SHADER, VERT)); g.attachShader(prog, mk(g.FRAGMENT_SHADER, FRAG))
    g.linkProgram(prog)
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) throw new Error('link')
    g.useProgram(prog)
    const mesh = buildMesh()
    const vb = g.createBuffer()!, ib = g.createBuffer()!
    bufs = [vb, ib]
    g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, mesh.pos, g.STATIC_DRAW)
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, mesh.idx, g.STATIC_DRAW)
    const loc = g.getAttribLocation(prog, 'p'); g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, 3, g.FLOAT, false, 0, 0)
    U = Object.fromEntries(['uO', 'uF', 'uScale', 'uR1', 'uR2', 'seed', 'bands', 'uMode', 'uL'].map((k) => [k, g.getUniformLocation(prog!, k)]))
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA)
    g.enable(g.DEPTH_TEST); g.enable(g.SCISSOR_TEST)
    return true
  } catch {
    dispose(); fail()
    return false
  }
}

function dispose() {
  if (gl) {
    bufs.forEach((b) => gl!.deleteBuffer(b))
    if (prog) gl.deleteProgram(prog)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
  gl = null; glCanvas = null; prog = null; bufs = []
}

// Rx(look.y) * Ry(look.x) * Rz(tilt) * Rx(incline), column-major
function orientation(tilt: number, lx: number, ly: number): Float32Array {
  const ci = Math.cos(INCLINE), si = Math.sin(INCLINE), ct = Math.cos(tilt), st = Math.sin(tilt)
  const cy = Math.cos(lx * LEAN), sy = Math.sin(lx * LEAN), cx = Math.cos(ly * LEAN), sx = Math.sin(ly * LEAN)
  const f = (x: number, y: number, z: number): number[] => {
    const y1 = y * ci - z * si, z1 = y * si + z * ci
    const x2 = x * ct - y1 * st, y2 = x * st + y1 * ct
    const x3 = x2 * cy + z1 * sy, z3 = -x2 * sy + z1 * cy
    return [x3, y2 * cx - z3 * sx, y2 * sx + z3 * cx]
  }
  return new Float32Array([...f(1, 0, 0), ...f(0, 1, 0), ...f(0, 0, 1)])
}

const ease = (k: number) => 1 - Math.pow(1 - k, 3)

function renderSlot(s: Slot) {
  if (!gl && !init()) return
  const g = gl!, c = glCanvas!, px = s.px, st = s.st
  if (c.width < px || c.height < px) { c.width = c.height = px }
  g.viewport(0, 0, px, px); g.scissor(0, 0, px, px)
  g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT)

  // sunrise: the light swings in from behind the planet
  const ly = st.light[1]
  let lx = st.light[0], lz = st.light[2]
  if (st.born) {
    const k = Math.min(1, (performance.now() - st.born) / SUNRISE_MS)
    const a = (1 - ease(k)) * 2.6, ca = Math.cos(a), sa = Math.sin(a)
    ;[lx, lz] = [lx * ca + lz * sa, -lx * sa + lz * ca]
    if (k >= 1) st.born = 0
  }
  g.uniformMatrix3fv(U.uO, false, orientation(-s.params.tilt, st.look[0], st.look[1]))
  g.uniform1f(U.uF, s.rn * Math.sqrt(D * D - 1))
  g.uniform2f(U.uR1, Math.cos(st.angle), Math.sin(st.angle))
  const ca = st.angle * 1.3 + 0.7
  g.uniform2f(U.uR2, Math.cos(ca), Math.sin(ca))
  g.uniform1f(U.seed, s.params.seed); g.uniform1f(U.bands, s.params.bands)
  g.uniform3f(U.uL, lx, ly, lz)

  g.depthMask(false)
  g.uniform1f(U.uMode, 2); g.uniform1f(U.uScale, HALO)
  g.drawElements(g.TRIANGLES, sphereCount, g.UNSIGNED_SHORT, 0)
  g.depthMask(true)
  g.uniform1f(U.uMode, 0); g.uniform1f(U.uScale, 1)
  g.drawElements(g.TRIANGLES, sphereCount, g.UNSIGNED_SHORT, 0)
  if (s.params.ring) {
    g.uniform1f(U.uMode, 1)
    g.drawElements(g.TRIANGLES, ringCount, g.UNSIGNED_SHORT, sphereCount * 2)
  }
  s.ctx.clearRect(0, 0, px, px)
  s.ctx.drawImage(c, 0, c.height - px, px, px, 0, 0, px, px) // GL origin is bottom-left
}

function step(st: State, dt: number) {
  if (!st.grabbed) st.angle += (BASE_SPIN * st.speed + st.vel) * dt
  st.vel *= Math.exp(-2.5 * dt)
  const k = Math.min(1, dt * 7)
  st.look[0] += (st.lookT[0] - st.look[0]) * k
  st.look[1] += (st.lookT[1] - st.look[1]) * k
}

// ---- loop and frame-rate guard ----
// ?3d=keep disables the guard, for benchmarking the renderer itself
const KEEP = typeof location !== 'undefined' && new URLSearchParams(location.search).get('3d') === 'keep'
// Slow = our own render work averages over 16 ms a frame, or frames arrive under ~16 fps,
// for two 1 s windows in a row.
let last = 0, guardFrom = 0, winStart = 0, winFrames = 0, winWork = 0, slowWindows = 0
function tick(ts: number) {
  raf = requestAnimationFrame(tick)
  if (ts - last < 33) return
  const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0.033
  last = ts
  const t0 = performance.now()
  slots.forEach((s) => { step(s.st, dt); if (s.visible) renderSlot(s) })
  if (ts < guardFrom || KEEP) return
  winWork += performance.now() - t0
  if (!winStart) winStart = ts
  winFrames++
  if (ts - winStart >= 1000) {
    const slow = winWork / winFrames > 16 || (ts - winStart) / winFrames > 60
    slowWindows = slow ? slowWindows + 1 : 0
    winStart = ts; winFrames = 0; winWork = 0
    if (slowWindows >= 2) fail()
  }
}
function sync() {
  cancelAnimationFrame(raf); raf = 0
  last = 0; winStart = 0; winFrames = 0; winWork = 0; slowWindows = 0
  guardFrom = performance.now() + 1200 // skip shader warm-up and screen changes
  const any = [...slots].some((s) => s.visible)
  if (animate && any && !document.hidden) raf = requestAnimationFrame(tick)
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', sync)

function fail() {
  cancelAnimationFrame(raf); raf = 0
  clearTimeout(releaseTimer)
  dispose()
  const cb = failCb
  failCb = null
  cb?.()
}

const find = (c: HTMLCanvasElement) => { for (const s of slots) if (s.canvas === c) return s }
const still = (s: Slot | undefined) => { if (s && !animate && s.visible) renderSlot(s) }

export function setAnimation(on: boolean) {
  animate = on; sync()
  if (!on) slots.forEach((s) => { s.st.born = 0; s.st.vel = 0; s.st.look = [...s.st.lookT]; if (s.visible) renderSlot(s) })
}

/** Light direction (x right, y up, z toward the viewer; negative z lights from behind). */
export function setLight(canvas: HTMLCanvasElement, x: number, y: number, z = 0.7) {
  const st = states.get(canvas)
  if (st) { st.light = [x, y, z]; still(find(canvas)) }
}
/** Lean the planet toward the pointer, x and y in -1..1 (eased in the renderer). */
export function setTilt(canvas: HTMLCanvasElement, x: number, y: number) {
  const st = states.get(canvas)
  if (!st) return
  st.lookT = [x, y]
  if (!animate) { st.look = [x, y]; still(find(canvas)) }
}
/** Add spin (rad/s); it decays. No-op under reduced motion. */
export function kick(canvas: HTMLCanvasElement, dv: number) { const st = states.get(canvas); if (st && animate) st.vel += dv }
/** Set the extra spin directly, e.g. from a drag velocity. */
export function setVel(canvas: HTMLCanvasElement, v: number) { const st = states.get(canvas); if (st && animate) st.vel = v }
/** Hold the planet (no idle spin) while the pointer turns it with `turn`. */
export function grab(canvas: HTMLCanvasElement, on: boolean) { const st = states.get(canvas); if (st) { st.grabbed = on; if (on) st.vel = 0 } }
export function turn(canvas: HTMLCanvasElement, d: number) { const st = states.get(canvas); if (st) { st.angle += d; still(find(canvas)) } }
/** Idle spin multiplier (dimmed planets turn slower). */
export function setSpeed(canvas: HTMLCanvasElement, m: number) { const st = states.get(canvas); if (st) st.speed = m }

/** `box` is the canvas size in CSS px, `size` the sphere's diameter inside it. */
export function register(canvas: HTMLCanvasElement, params: PlanetParams, box: number, size: number, reduced: boolean) {
  clearTimeout(releaseTimer)
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
  canvas.width = canvas.height = Math.round(box * dpr)
  let st = states.get(canvas)
  if (!st) {
    st = { light: [-0.55, 0.5, 0.7], look: [0, 0], lookT: [0, 0], angle: params.seed * 2, vel: 0, speed: 1, grabbed: false, born: 0 }
    if (!reduced) { st.born = performance.now(); st.vel = 4 }
    states.set(canvas, st)
  }
  const rn = params.ring ? 0.46 : (0.96 * size) / box
  const slot: Slot = { canvas, ctx: canvas.getContext('2d')!, params, px: canvas.width, rn, st, visible: true, io: null }
  slots.add(slot)
  renderSlot(slot)
  if ('IntersectionObserver' in window) {
    slot.io = new IntersectionObserver((e) => {
      const v = e[e.length - 1].isIntersecting
      if (v === slot.visible) return
      slot.visible = v
      if (v && !animate) renderSlot(slot)
      sync()
    })
    slot.io.observe(canvas)
  }
  sync()
  return () => {
    slot.io?.disconnect(); slots.delete(slot); sync()
    if (!slots.size) { clearTimeout(releaseTimer); releaseTimer = window.setTimeout(() => { if (!slots.size) dispose() }, 3000) }
  }
}
