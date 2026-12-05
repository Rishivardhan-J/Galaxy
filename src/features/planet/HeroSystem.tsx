import { useEffect, useRef, useState } from 'react'
import { animate, motion, useAnimationFrame, useMotionValue, useSpring, useTransform, type MotionValue } from 'motion/react'
import { flagships, projects, type Project } from '../../content/projects'
import { useStore } from '../../state/store'
import { Planet } from './Planet'
import { setPlanetLight } from './glPlanet'

const STEP = (Math.PI * 2) / flagships.length
const LIGHT_HOME = [-0.55, 0.5] as const

interface MoonProps {
  p: Project; i: number; angle: MotionValue<number>; rx: number; ry: number; size: number
  hot: boolean; reduced: boolean; onHot: (slug: string | null) => void
}

function Moon({ p, i, angle, rx, ry, size, hot, reduced, onHot }: MoonProps) {
  const openCase = useStore((s) => s.openCase)
  const theta = useTransform(angle, (a) => a + i * STEP)
  const x = useTransform(theta, (t) => Math.cos(t) * rx)
  const y = useTransform(theta, (t) => Math.sin(t) * ry)
  const depth = useTransform(theta, (t) => (1 + Math.sin(t)) / 2) // 1 = in front of the planet
  const scale = useTransform(depth, (d) => 0.7 + 0.3 * d)
  const z = useTransform(depth, (d) => (d > 0.5 ? 3 : 0))
  const tagOpacity = useTransform(depth, (d) => 0.35 + 0.65 * d)
  const delay = 0.75 + i * 0.07
  return (
    <motion.button
      className={`moon${hot ? ' hot' : ''}`}
      style={{ x, y, scale, zIndex: z, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }}
      onClick={() => openCase(p.slug)}
      onPointerEnter={() => onHot(p.slug)}
      onPointerLeave={() => onHot(null)}
      onFocus={() => onHot(p.slug)}
      onBlur={() => onHot(null)}
    >
      <span className="moon-body">
        <motion.span
          style={{ display: 'block' }}
          initial={reduced ? false : { scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay, type: 'spring', stiffness: 220, damping: 18 }}
        >
          <Planet params={{ ...p.planet, ring: false }} size={size} />
        </motion.span>
      </span>
      <motion.span
        className="moon-tag"
        style={{ opacity: tagOpacity }}
        initial={reduced ? false : { y: -4 }}
        animate={{ y: 0 }}
        transition={{ delay: delay + 0.2 }}
      >
        <b>{String(i + 1).padStart(2, '0')}</b> · {p.short}
        <span className="moon-more">{p.year} · {p.stack[0]} · Open →</span>
      </motion.span>
      <span className="sr-only">, open case study</span>
    </motion.button>
  )
}

// Hero planet with one orbiting moon per flagship project. The group leans toward the pointer,
// the planet's light follows it, and the orbit eases to a stop while a moon (or its mission row) is hot.
export function HeroSystem({ size, hot, onHot }: { size: number; hot: string | null; onHot: (slug: string | null) => void }) {
  const reduced = useStore((s) => s.reducedMotion)
  const angle = useMotionValue(-Math.PI / 2)
  const speed = useMotionValue(1)
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const rotY = useTransform(px, (v) => v * 3)
  const rotX = useTransform(py, (v) => v * -3)
  const lx = useSpring(px, { stiffness: 60, damping: 20 })
  const ly = useSpring(py, { stiffness: 60, damping: 20 })
  const wrap = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState(false)
  const small = size < 220
  const paused = over || hot !== null

  useAnimationFrame((_, delta) => {
    if (reduced) return
    angle.set(angle.get() + (delta / 1000) * ((Math.PI * 2) / 60) * speed.get())
  })

  useEffect(() => {
    const c = animate(speed, paused ? 0 : 1, { duration: 0.6, ease: 'easeOut' })
    return () => c.stop()
  }, [paused, speed])

  useEffect(() => {
    if (reduced || !matchMedia('(pointer: fine)').matches) return
    const move = (e: PointerEvent) => {
      px.set((e.clientX / innerWidth - 0.5) * 2)
      py.set((e.clientY / innerHeight - 0.5) * 2)
    }
    addEventListener('pointermove', move)
    return () => removeEventListener('pointermove', move)
  }, [reduced, px, py])

  // Cursor light for the hero planet only (the shader's light direction, damped by the springs above).
  useEffect(() => {
    if (reduced || !matchMedia('(pointer: fine)').matches) return
    const push = () => {
      const c = wrap.current?.querySelector<HTMLCanvasElement>('.hero-core canvas')
      if (c) setPlanetLight(c, LIGHT_HOME[0] + lx.get() * 0.7, LIGHT_HOME[1] - ly.get() * 0.7)
    }
    const offs = [lx.on('change', push), ly.on('change', push)]
    return () => offs.forEach((off) => off())
  }, [reduced, lx, ly])

  const rx = size * (small ? 0.95 : 1.15)
  const ry = size * 0.42
  const moon = small ? 38 : 56
  const vb = `${-rx} ${-size * 0.95} ${rx * 2} ${size * 1.9}`
  const draw = (delay: number) => ({
    initial: reduced ? false : { pathLength: 0, opacity: 0 },
    animate: { pathLength: 1, opacity: 1 },
    transition: { duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] as const },
  })
  return (
    <motion.div
      ref={wrap}
      className="hero-sys"
      style={{ width: rx * 2, height: size * 1.9, rotateY: rotY, rotateX: rotX }}
      onPointerEnter={() => setOver(true)}
      onPointerLeave={() => setOver(false)}
      onFocus={() => setOver(true)}
      onBlur={() => setOver(false)}
    >
      <svg className="hero-orbit back" viewBox={vb} aria-hidden="true">
        <motion.path d={`M ${-rx} 0 A ${rx} ${ry} 0 0 1 ${rx} 0`} {...draw(0.35)} />
      </svg>
      <div className="hero-core">
        <motion.div
          initial={reduced ? false : { scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <Planet params={projects[0].planet} size={size} />
        </motion.div>
      </div>
      <svg className="hero-orbit front" viewBox={vb} aria-hidden="true">
        <motion.path d={`M ${rx} 0 A ${rx} ${ry} 0 0 1 ${-rx} 0`} {...draw(0.5)} />
      </svg>
      <div className="hero-moons">
        {flagships.map((p, i) => (
          <Moon key={p.slug} p={p} i={i} angle={angle} rx={rx} ry={ry} size={moon} hot={hot === p.slug} reduced={reduced} onHot={onHot} />
        ))}
      </div>
    </motion.div>
  )
}
