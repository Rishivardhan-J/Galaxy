import { useEffect } from 'react'

export const ATTRACT_IDLE_MS = 6000
export const ATTRACT_STEP_MS = 3400

let stopped = false
/** Test helper: attract mode only ever runs until the first input of a session. */
export function resetAttract() { stopped = false }

// After a quiet spell, cycles `setHot` through `slugs` so the target lock shows itself.
// Programmatic focus (App moves it to the heading) is not input, so focusin is ignored; keydown covers keyboard users.
// The first real input stops it for the rest of the session. A hover the user starts is never cleared.
export function useAttract(enabled: boolean, slugs: readonly string[], setHot: (slug: string | null) => void) {
  useEffect(() => {
    if (!enabled || stopped || slugs.length === 0) return
    const t: { idle?: ReturnType<typeof setTimeout>; cycle?: ReturnType<typeof setTimeout> } = {}
    let running = false
    let i = 0
    const tick = () => {
      setHot(slugs[i % slugs.length])
      i++
      t.cycle = setTimeout(tick, ATTRACT_STEP_MS)
    }
    const events = ['pointermove', 'keydown', 'wheel', 'touchstart'] as const
    const off = () => {
      clearTimeout(t.idle); clearTimeout(t.cycle)
      events.forEach((e) => removeEventListener(e, onInput, true))
    }
    const onInput = (e: Event) => {
      stopped = true
      off()
      const el = e.target
      const ownHover = el instanceof Element && el.closest('.missions, .moon')
      if (running && !ownHover) setHot(null)
    }
    events.forEach((e) => addEventListener(e, onInput, true))
    t.idle = setTimeout(() => { running = true; tick() }, ATTRACT_IDLE_MS)
    return off
  }, [enabled, slugs, setHot])
}
