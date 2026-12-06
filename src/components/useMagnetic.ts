import { useEffect } from 'react'
import { useStore } from '../state/store'

const RADIUS = 80
const PULL = 0.22
const MAX = 8

// Primary CTAs lean toward a nearby pointer. One delegated listener, direct style writes in a rAF loop
// (no React renders), via the independent `translate` property so hover/arrow transforms are untouched.
// Off for coarse pointers, reduced motion and the lowest render quality.
export function useMagnetic() {
  const reduced = useStore((s) => s.reducedMotion)
  const quality = useStore((s) => s.quality)
  useEffect(() => {
    if (reduced || quality === 2 || !matchMedia('(pointer: fine)').matches) return
    const cur = new Map<HTMLElement, { x: number; y: number }>()
    let mx = -9999, my = -9999, raf = 0
    const tick = () => {
      const els = new Set<HTMLElement>([...document.querySelectorAll<HTMLElement>('.stage .btn-primary:not(.btn-sm)'), ...cur.keys()])
      let moving = false
      els.forEach((el) => {
        const r = el.getBoundingClientRect()
        const c = cur.get(el) ?? { x: 0, y: 0 }
        const dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height / 2)
        const near = Math.abs(dx) < r.width / 2 + RADIUS && Math.abs(dy) < r.height / 2 + RADIUS
        const tx = near ? Math.max(-MAX, Math.min(MAX, dx * PULL)) : 0
        const ty = near ? Math.max(-MAX, Math.min(MAX, dy * PULL)) : 0
        c.x += (tx - c.x) * 0.2; c.y += (ty - c.y) * 0.2
        if (Math.abs(tx - c.x) > 0.05 || Math.abs(ty - c.y) > 0.05) moving = true
        const rest = Math.abs(c.x) < 0.05 && Math.abs(c.y) < 0.05
        el.style.translate = rest ? '' : `${c.x}px ${c.y}px`
        if (rest) cur.delete(el); else cur.set(el, c)
      })
      raf = moving ? requestAnimationFrame(tick) : 0
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick) }
    const move = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; mx = e.clientX; my = e.clientY; kick() }
    const leave = () => { mx = my = -9999; kick() }
    addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave)
      cancelAnimationFrame(raf); cur.forEach((_, el) => { el.style.translate = '' })
    }
  }, [reduced, quality])
}
