import { Fragment, useEffect, useRef } from 'react'
import { useStore } from '../state/store'

const RADIUS = 170
const LIFT = 7

// Letters near the pointer rise (via the independent `translate` property, so the entrance animation is untouched).
// Writes styles directly in a rAF loop: no React re-renders. Fine pointers only, never under reduced motion.
function useGravity(ref: React.RefObject<HTMLElement | null>, enabled: boolean) {
  const reduced = useStore((s) => s.reducedMotion)
  useEffect(() => {
    if (!enabled || reduced || !matchMedia('(pointer: fine)').matches) return
    const root = ref.current
    if (!root) return
    const letters = [...root.querySelectorAll<HTMLElement>('.split')]
    const cur = letters.map(() => 0)
    let mx = -9999, my = -9999, raf = 0
    const tick = () => {
      let moving = false
      letters.forEach((l, i) => {
        const r = l.getBoundingClientRect()
        const cx = r.left + r.width / 2
        const cy = r.top + r.height / 2 + cur[i] * LIFT
        const target = Math.max(0, 1 - Math.hypot(mx - cx, my - cy) / RADIUS) ** 2
        cur[i] += (target - cur[i]) * 0.18
        if (Math.abs(target - cur[i]) > 0.003) moving = true
        l.style.translate = cur[i] > 0.003 ? `0 ${-cur[i] * LIFT}px` : ''
      })
      raf = moving ? requestAnimationFrame(tick) : 0
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick) }
    const move = (e: PointerEvent) => { mx = e.clientX; my = e.clientY; kick() }
    const leave = () => { mx = my = -9999; kick() }
    let on = false
    const t = setTimeout(() => { // wait for the letter reveal to finish
      on = true
      addEventListener('pointermove', move, { passive: true })
      document.documentElement.addEventListener('pointerleave', leave)
    }, 1500)
    return () => {
      clearTimeout(t); cancelAnimationFrame(raf)
      if (on) { removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave) }
      letters.forEach((l) => { l.style.translate = '' })
    }
  }, [ref, enabled, reduced])
}

// Masked letter-by-letter rise (600 ms, 20 ms stagger). Accessible name is the plain text.
export function SplitText({ text, delay = 90, gravity = false }: { text: string; delay?: number; gravity?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  useGravity(ref, gravity)
  let i = 0
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" ref={ref}>
        {text.split(' ').map((word, w, all) => (
          <Fragment key={w}>
            <span style={{ whiteSpace: 'nowrap' }}>
              {[...word].map((c) => (
                <span key={i} className="split" style={{ ['--i' as string]: i++, ['--d' as string]: `${delay}ms` }}>
                  <span>{c}</span>
                </span>
              ))}
            </span>
            {w < all.length - 1 ? ' ' : ''}
          </Fragment>
        ))}
      </span>
    </>
  )
}
