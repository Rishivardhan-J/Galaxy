// Decides whether planets get the lazy 3D renderer, loads it once the page is idle, and drops back
// to the 2D planets for the rest of the session if it fails or the frame rate collapses.
import { useEffect, useSyncExternalStore } from 'react'
import { useStore } from '../../state/store'
import { glSupported } from './glPlanet'

export type Renderer3d = typeof import('./planet3d')

let mod: Renderer3d | null = null
let off = false
let started = false
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

function eligible() {
  try { if (sessionStorage.getItem('galaxy-3d') === 'off') return false } catch { /* storage blocked */ }
  if (new URLSearchParams(location.search).get('3d') === '0') return false
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  if ((n.hardwareConcurrency || 4) <= 2) return false
  if (n.deviceMemory && n.deviceMemory <= 2) return false
  if (n.connection?.saveData) return false
  if (useStore.getState().quality === 2) return false
  return glSupported()
}

const giveUp = () => {
  off = true; mod = null
  try { sessionStorage.setItem('galaxy-3d', 'off') } catch { /* storage blocked */ }
  emit()
}

function start() {
  if (started || off) return
  started = true
  if (!eligible()) { off = true; return }
  const go = () => {
    import('./planet3d').then((m) => { m.onFail(giveUp); mod = m; emit() }).catch(giveUp)
  }
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 1500 })
  else setTimeout(go, 200)
}

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
const snapshot = () => mod

// null until the 3D module is ready (or when 3D is off): callers keep drawing the 2D planet.
export function useRenderer3d(want: boolean): Renderer3d | null {
  const ready = useStore((s) => s.phase === 'site' && s.status === 'idle')
  useEffect(() => { if (want && ready) start() }, [want, ready])
  return useSyncExternalStore(subscribe, snapshot, () => null)
}
