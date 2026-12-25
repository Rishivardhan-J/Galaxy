// Lazy 3D planet renderer: a real lit sphere (and ring mesh) in one shared offscreen WebGL context,
// blitted into each planet's own 2D canvas. Monochrome, surface generated in the shader, no textures.
import type { PlanetParams } from './glPlanet'

const D = 5 // camera distance from the planet centre; planet radius is 1
const SEG_LON = 32, SEG_LAT = 20, RING_SEG = 64
const R_IN = 1.28, R_OUT = 1.95
const INCLINE = 0.3 // tilt of the north pole toward the viewer
const DEFAULT_LIGHT: [number, number] = [-0.55, 0.5]
const MAX_DPR = 1.5

const VERT = `attribute vec3 p;
uniform mat3 uO; uniform float uF, uSpin;
varying vec3 vObj, vW;
void main(){
  vec3 w = uO * p; vW = w;
  float c = cos(uSpin), s = sin(uSpin);
  vObj = vec3(p.x*c + p.z*s, p.y, -p.x*s + p.z*c);
  float dz = ${D}. - w.z;
  gl_Position = vec4(w.xy * uF, 1.6667*dz - 5.3333, dz);
}`

const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vObj, vW;
uniform float seed, bands, uRing;
uniform vec3 uL; uniform mat3 uO;
float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))+seed)*43758.5453); }
float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
float bayer(vec2 c){ vec2 m=mod(c,4.); float x=m.x, y=m.y;
  float v = mod(x,2.)<1. ? (mod(y,2.)<1.?0.:12.) : (mod(y,2.)<1.?8.:4.);
  v += (x>=2. ? 2. : 0.) + (y>=2. ? 3. : 0.); return v/16.; }
void main(){
  vec3 L = normalize(uL);
  vec3 ringN = uO * vec3(0.,1.,0.);
  float col, alpha;
  if (uRing < .5) {
    vec3 nrm = normalize(vW), o = normalize(vObj);
    float surf = fbm(o*2.2 + seed);
    float band = .5 + .5*sin(o.y*bands*3. + surf*4.);
    float tex = mix(surf, band, .55);
    float d = dot(nrm, L);
    float lit = smoothstep(-.08, .55, d);
    vec3 V = normalize(vec3(0.,0.,${D}.) - vW);
    float fres = pow(1. - max(dot(nrm, V), 0.), 3.);
    col = pow(max(d, 0.), .8) * (.35 + .75*tex) * lit + .02 + fres * (.12 + .3*lit);
    // shadow of the ring on the planet
    float dn = dot(L, ringN);
    if (abs(dn) > .02) {
      float t = -dot(vW, ringN) / dn;
      float r = length(vW + L*t);
      if (t > 0. && r > ${R_IN} && r < ${R_OUT}) col *= .4;
    }
    alpha = 1.;
  } else {
    float r = length(vObj);
    float s = .5 + .5*sin(r*38. + seed);
    float rc = (.25 + .55*s) * (r < 1.4 ? .5 : 1.);
    float b = dot(vW, L), disc = b*b - (dot(vW, vW) - 1.);
    float shade = (b < 0. && disc > 0.) ? .25 : 1.; // planet's shadow on the ring
    col = rc * shade;
    alpha = .9 - .35*smoothstep(1.7, ${R_OUT}, r);
  }
  float dth = (bayer(gl_FragCoord.xy) - .5) / 14.;
  col = clamp(col + dth, 0., 1.);
  gl_FragColor = vec4(vec3(col)*alpha, alpha);
}`

interface Slot {
  canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; params: PlanetParams
  px: number; light: [number, number]; look: [number, number]; visible: boolean; io: IntersectionObserver | null
}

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
  const pos: number[] = []
  const idx: number[] = []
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
  for (let i = 0; i < RING_SEG; i++) {
    const a = base + i * 2
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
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
    U = Object.fromEntries(['uO', 'uF', 'uSpin', 'seed', 'bands', 'uRing', 'uL'].map((n) => [n, g.getUniformLocation(prog!, n)]))
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA)
    g.enable(g.DEPTH_TEST); g.enable(g.SCISSOR_TEST)
    return true
  } catch {
    dispose()
    fail()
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

// Rx(look.y) * Ry(look.x) * Rz(tilt) * Rx(incline), column-major. `look` is the pointer lean, -1..1.
const LEAN = 0.17 // about 10 degrees at the edge of the screen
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

function renderSlot(s: Slot, time: number) {
  if (!gl && !init()) return
  const g = gl!, c = glCanvas!, px = s.px
  if (c.width < px || c.height < px) { c.width = c.height = px }
  g.viewport(0, 0, px, px); g.scissor(0, 0, px, px)
  g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT)
  const ring = s.params.ring
  const rn = ring ? 0.46 : 0.96
  g.uniformMatrix3fv(U.uO, false, orientation(-s.params.tilt, s.look[0], s.look[1]))
  g.uniform1f(U.uF, rn * Math.sqrt(D * D - 1))
  g.uniform1f(U.uSpin, time * 0.12)
  g.uniform1f(U.seed, s.params.seed); g.uniform1f(U.bands, s.params.bands)
  g.uniform3f(U.uL, s.light[0], s.light[1], 0.7)
  g.uniform1f(U.uRing, 0)
  g.drawElements(g.TRIANGLES, sphereCount, g.UNSIGNED_SHORT, 0)
  if (ring) {
    g.uniform1f(U.uRing, 1)
    g.drawElements(g.TRIANGLES, ringCount, g.UNSIGNED_SHORT, sphereCount * 2)
  }
  s.ctx.clearRect(0, 0, px, px)
  s.ctx.drawImage(c, 0, c.height - px, px, px, 0, 0, px, px) // GL origin is bottom-left
}

// ---- loop, frame-rate guard ----
// ?3d=keep disables the guard, for benchmarking the renderer itself
const KEEP = typeof location !== 'undefined' && new URLSearchParams(location.search).get('3d') === 'keep'
let last = 0, winStart = 0, winFrames = 0, slowWindows = 0
function tick(ts: number) {
  raf = requestAnimationFrame(tick)
  if (ts - last < 33) return
  last = ts
  slots.forEach((s) => { if (s.visible) renderSlot(s, ts / 1000) })
  if (!winStart) winStart = ts
  winFrames++
  if (ts - winStart >= 2000) {
    const avg = (ts - winStart) / winFrames
    slowWindows = avg > 50 ? slowWindows + 1 : 0 // under ~20 fps for two windows in a row
    winStart = ts; winFrames = 0
    if (slowWindows >= 2 && !KEEP) fail()
  }
}
function sync() {
  cancelAnimationFrame(raf); raf = 0
  winStart = 0; winFrames = 0; slowWindows = 0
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

export function setAnimation(on: boolean) {
  animate = on; sync()
  if (!on) slots.forEach((s) => { if (s.visible) renderSlot(s, 4) })
}

export function setLight(canvas: HTMLCanvasElement, x: number, y: number) {
  for (const s of slots) if (s.canvas === canvas) { s.light = [x, y]; if (!animate && s.visible) renderSlot(s, 4) }
}

// Lean the planet toward the pointer (x, y in -1..1). Pass 0, 0 to level it.
export function setTilt(canvas: HTMLCanvasElement, x: number, y: number) {
  for (const s of slots) if (s.canvas === canvas) { s.look = [x, y]; if (!animate && s.visible) renderSlot(s, 4) }
}

export function register(canvas: HTMLCanvasElement, params: PlanetParams, size: number) {
  clearTimeout(releaseTimer)
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
  canvas.width = canvas.height = Math.round(size * dpr)
  const slot: Slot = { canvas, ctx: canvas.getContext('2d')!, params, px: canvas.width, light: DEFAULT_LIGHT, look: [0, 0], visible: true, io: null }
  slots.add(slot)
  renderSlot(slot, 4) // paint now, so swapping from the 2D planet never flashes
  if ('IntersectionObserver' in window) {
    slot.io = new IntersectionObserver((e) => {
      const v = e[e.length - 1].isIntersecting
      if (v === slot.visible) return
      slot.visible = v
      if (v && !animate) renderSlot(slot, 4)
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
