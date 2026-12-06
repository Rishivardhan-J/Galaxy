import { motion, type Variants } from 'motion/react'
import { useRef, type PointerEvent, type ReactNode } from 'react'
import { useStore } from '../state/store'

const easeOut = [0.22, 1, 0.36, 1] as const

export const screenVariants = (reduced: boolean): Variants =>
  reduced
    ? { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.1 } }, exit: { opacity: 0, transition: { duration: 0.1 } } }
    : {
        // depth: forward flies past the old screen and arrives from far away; back mirrors it
        hidden: (d: number) => ({ opacity: 0, scale: 1 - 0.06 * d, y: 8 * d }),
        show: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.38, ease: easeOut, staggerChildren: 0.06 } },
        exit: (d: number) => ({ opacity: 0, scale: 1 + 0.06 * d, y: -8 * d, transition: { duration: 0.24, ease: [0.4, 0, 1, 1] } }),
      }

export function Screen({ children, className = '' }: { children: ReactNode; className?: string }) {
  const reduced = useStore((s) => s.reducedMotion)
  const direction = useStore((s) => s.direction)
  const ref = useRef<HTMLElement>(null)
  return (
    <motion.section
      className={`screen ${className}`}
      custom={direction}
      variants={screenVariants(reduced)}
      initial="hidden"
      animate="show"
      exit="exit"
      onAnimationStart={(def) => { if ((def === 'show' || def === 'exit') && ref.current) ref.current.style.willChange = 'transform, opacity' }}
      onAnimationComplete={() => { if (ref.current) ref.current.style.willChange = '' }}
      ref={ref}
    >
      {children}
    </motion.section>
  )
}

const itemV: Variants = { hidden: { opacity: 0, y: 18, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: easeOut } } }
const itemR: Variants = { hidden: { opacity: 0 }, show: { opacity: 1 } }

export function Item({ children, className, as = 'div', onPointerMove }: { children: ReactNode; className?: string; as?: 'div' | 'li'; onPointerMove?: (e: PointerEvent<HTMLElement>) => void }) {
  const reduced = useStore((s) => s.reducedMotion)
  const C = as === 'li' ? motion.li : motion.div
  return <C className={className} onPointerMove={onPointerMove} variants={reduced ? itemR : itemV}>{children}</C>
}
