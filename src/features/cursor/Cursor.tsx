import { useEffect, useRef, useState } from 'react'
import { useMotionValue, useSpring, motion } from 'motion/react'

// Ring follower. Elements can opt into a label with data-cursor="Open" (etc).
export default function Cursor() {
  const x = useMotionValue(-100), y = useMotionValue(-100)
  const sx = useSpring(x, { stiffness: 500, damping: 40 }), sy = useSpring(y, { stiffness: 500, damping: 40 })
  const [big, setBig] = useState(false)
  const [label, setLabel] = useState('')
  const ref = useRef(null)
  useEffect(() => {
    const move = (e: PointerEvent) => {
      x.set(e.clientX); y.set(e.clientY)
      const t = e.target as HTMLElement
      setBig(!!t.closest?.('a,button,[role="button"],input'))
      setLabel(t.closest?.<HTMLElement>('[data-cursor]')?.dataset.cursor ?? '')
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [x, y])
  return <motion.div ref={ref} className={`cursor ${big ? 'big' : ''} ${label ? 'tagged' : ''}`} style={{ x: sx, y: sy }} aria-hidden="true">{label && <span>{label}</span>}</motion.div>
}
