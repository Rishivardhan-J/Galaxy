import { useEffect, useRef, useState } from 'react'

const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ<>/_+*'

/** Text that resolves left to right from noise whenever `target` changes (and on mount if `onMount`). Plain text under reduced motion. */
export function useDecode(target: string, reduced: boolean, { onMount = false, ms = 450 } = {}) {
  const [text, setText] = useState(target)
  const first = useRef(!onMount)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (reduced) { setText(target); return }
    const start = performance.now()
    let raf = 0
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / ms) * (target.length + 6)
      setText(target.split('').map((ch, n) => (ch === ' ' || n < k - 6 ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(''))
      if (k < target.length + 6) raf = requestAnimationFrame(step)
      else setText(target)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, reduced, ms])
  return text
}
