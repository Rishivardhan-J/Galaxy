// Decides whether planets get the lazy 3D renderer and loads it as soon as the site is showing.
// While it loads (up to SLOW_MS) 3D planets stay blank so they rise in 3D instead of flashing 2D first;
// if it is slow, fails, or the frame rate collapses, the 2D planets are used for the rest of the session.
import { useEffect, useSyncExternalStore } from 'react'
import { useStore } from '../../state/store'
import { glSupported } from './glPlanet'

export type Renderer3d = typeof import('./planet3d')
export type Mode = 'idle' | 'pending' | 'on' | 'off'
interface Snap { mode: Mode; mod: Renderer3d | null; slow: boolean }

const SLOW_MS = 1200
const FLAG = 'galaxy-3d'
let snap: Snap = { mode: 'idle', mod: null, slow: false }
const subs = new Set<() => void>()
const set = (p: Partial<Snap>) => { snap = { ...snap, ...p }; subs.forEach((f) => f()) }

function eligible() {
  const q = new URLSearchParams(location.search).get('3d')
  try {
    if (q === 'reset' || q === 'keep') sessionStorage.removeItem(FLAG)
    if (sessionStorage.getItem(FLAG) === 'off') return false
  } catch { /* storage blocked */ }
  if (q === '0') return false
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  if ((n.hardwareConcurrency || 4) <= 2) return false
  if (n.deviceMemory && n.deviceMemory <= 2) return false
  if (n.connection?.saveData) return false
  if (q === 'keep') return glSupported() // forced on (benchmarks, tests)
  if (useStore.getState().quality === 2) return false
  return glSupported() && !softwareGl()
}

// A software rasteriser (SwiftShader, llvmpipe) means no GPU: treat it as a weak device.
function softwareGl() {
  try {
    const g = document.createElement('canvas').getContext('webgl')
    if (!g) return true
    const ext = g.getExtension('WEBGL_debug_renderer_info')
    const name = String(ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER))
    g.getExtension('WEBGL_lose_context')?.loseContext()
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)
  } catch { return true }
}

const giveUp = () => {
  try { sessionStorage.setItem(FLAG, 'off') } catch { /* storage blocked */ }
  set({ mode: 'off', mod: null })
}

function start() {
  if (snap.mode !== 'idle') return
  if (!eligible()) { set({ mode: 'off' }); return }
  set({ mode: 'pending' })
  setTimeout(() => { if (snap.mode === 'pending') set({ slow: true }) }, SLOW_MS)
  const go = () => import('./planet3d').then((m) => { m.onFail(giveUp); set({ mode: 'on', mod: m }) }).catch(giveUp)
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 300 })
  else setTimeout(go, 50)
}

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
const get = () => snap
const server: Snap = { mode: 'idle', mod: null, slow: false }

/** 3D state for a planet that wants it. `hold` is true while 3D is still loading and the planet should stay blank. */
export function use3d(want: boolean): { r3: Renderer3d | null; hold: boolean } {
  const ready = useStore((s) => s.phase === 'site')
  useEffect(() => { if (want && ready) start() }, [want, ready])
  const s = useSyncExternalStore(subscribe, get, () => server)
  if (!want) return { r3: null, hold: false }
  return { r3: s.mod, hold: !s.mod && !s.slow && (s.mode === 'pending' || (s.mode === 'idle' && ready)) }
}

/** The renderer module, or null. */
export function useRenderer3d(want: boolean) { return use3d(want).r3 }

/** 'on' when 3D planets are active (for the HUD). */
export function use3dMode(): Mode { return useSyncExternalStore(subscribe, get, () => server).mode }
