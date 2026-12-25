import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { animate, motion, useAnimationFrame, useMotionValue, useSpring, useTransform, type MotionValue } from 'motion/react'
import { flagships, projects, type Project } from '../../content/projects'
import { useStore } from '../../state/store'
import { Planet } from './Planet'
import { setPlanetLight } from './glPlanet'
import { phaseLight } from './phase'
import { useRenderer3d, type Renderer3d } from './use3d'

const STEP = (Math.PI * 2) / flagships.length
const LIGHT_HOME = [-0.55, 0.5] as const
const LOCK = (Math.PI * 3) / 4 // front-left of the orbit: in front of the planet, nearest the dossier card

interface MoonProps {
  p: Project; i: number; angle: MotionValue<number>; rx: number; ry: number; size: number
  hot: boolean; reduced: boolean; planetR: number; onHot: (slug: string | null) => void; r3: Renderer3d | null
}

function Moon({ p, i, angle, rx, ry, size, hot, reduced, planetR, onHot, r3 }: MoonProps) {
  const openCase = useStore((s) => s.openCase)
  const btn = useRef<HTMLButtonElement>(null)
  const params = useMemo(() => ({ ...p.planet, ring: false }), [p.planet])
  const theta = useTransform(angle, (a) => a + i * STEP)
  const x = useTransform(theta, (t) => Math.cos(t) * rx)
  const y = useTransform(theta, (t) => Math.sin(t) * ry)
  const depth = useTransform(theta, (t) => (1 + Math.sin(t)) / 2) // 1 = in front of the planet
  const scale = useTransform(depth, (d) => 0.7 + 0.3 * d)
  const z = useTransform(depth, (d) => (d > 0.5 ? 3 : 0))
  // Labels of moons behind the planet fade out across its disc instead of peeking out beside it.
  const tagOpacity = useTransform(theta, (t) => {
    const d = (1 + Math.sin(t)) / 2
    const base = 0.35 + 0.65 * d
    if (d >= 0.5) return base
    const k = Math.min(1, Math.max(0, (Math.abs(Math.cos(t)) * rx - planetR) / (planetR * 0.35)))
    return base * k
  })
  const delay = 0.75 + i * 0.07

  // 3D: moon phases. In front of the planet a moon is full, behind it a backlit crescent.
  useEffect(() => {
    if (!r3) return
    const push = (t: number) => { const c = btn.current?.querySelector('canvas'); if (c) r3.setLight(c, ...phaseLight(Math.PI / 2 - t)) }
    push(theta.get())
    return theta.on('change', push)
  }, [r3, theta])
  useEffect(() => { const c = btn.current?.querySelector('canvas'); if (r3 && c && hot) r3.kick(c, 7) }, [r3, hot])

  return (
    <motion.button
      ref={btn}
      className={`moon${hot ? ' hot' : ''}`}
      data-slug={p.slug}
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
          <Planet params={params} size={size} three />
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
  const r3 = useRenderer3d(true)
  const [over, setOver] = useState(false)
  const small = size < 220
  const paused = over || hot !== null

  const locked = useRef(false)
  locked.current = hot !== null

  useAnimationFrame((_, delta) => {
    if (reduced || locked.current) return
    angle.set(angle.get() + (delta / 1000) * ((Math.PI * 2) / 60) * speed.get())
  })

  // Swing the hot moon to the front-left lock position by the shortest path, so the reticle is always on a visible moon.
  useEffect(() => {
    if (!hot) return
    const i = flagships.findIndex((p) => p.slug === hot)
    if (i < 0) return
    const TAU = Math.PI * 2
    const cur = angle.get()
    let target = LOCK - i * STEP
    target += Math.round((cur - target) / TAU) * TAU
    if (reduced) { angle.set(target); return }
    const c = animate(angle, target, { type: 'spring', stiffness: 110, damping: 20 })
    return () => c.stop()
  }, [hot, reduced, angle])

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
      if (!c) return
      const x = LIGHT_HOME[0] + lx.get() * 0.7, y = LIGHT_HOME[1] - ly.get() * 0.7
      if (r3) { r3.setLight(c, x, y); r3.setTilt(c, lx.get() * 0.8, ly.get() * 0.8) } // 3D: the sphere leans with the pointer (about 20 degrees)
      else setPlanetLight(c, x, y)
    }
    const offs = [lx.on('change', push), ly.on('change', push)]
    return () => offs.forEach((off) => off())
  }, [reduced, lx, ly, r3])

  // Grab the planet to spin it (mouse/pen: drag and fling; touch: tap for a spin, so swipes still navigate).
  const onGrab = (e: RPointerEvent<HTMLSpanElement>) => {
    const c = wrap.current?.querySelector<HTMLCanvasElement>('.hero-core canvas')
    if (!r3 || !c || reduced || e.button !== 0) return
    const el = e.currentTarget
    const touch = e.pointerType === 'touch'
    let x0 = e.clientX, t0 = performance.now(), v = 0, moved = false
    if (!touch) { el.setPointerCapture(e.pointerId); r3.grab(c, true) }
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - x0
      if (Math.abs(dx) > 1) moved = true
      if (touch) return
      const now = performance.now()
      r3.turn(c, -dx * 0.012)
      v = (-dx * 0.012) / Math.max(0.008, (now - t0) / 1000)
      x0 = ev.clientX; t0 = now
    }
    const up = () => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up)
      if (!touch) r3.grab(c, false)
      if (!moved) r3.kick(c, 7)
      else if (!touch) r3.setVel(c, performance.now() - t0 > 90 ? 0 : Math.max(-14, Math.min(14, v)))
    }
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
  }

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
          <Planet params={projects[0].planet} size={size} three />
        </motion.div>
        <span className="hero-grab" data-on={(r3 && !reduced) || undefined} aria-hidden="true" onPointerDown={onGrab} />
      </div>
      <svg className="hero-orbit front" viewBox={vb} aria-hidden="true">
        <motion.path d={`M ${rx} 0 A ${rx} ${ry} 0 0 1 ${-rx} 0`} {...draw(0.5)} />
      </svg>
      <div className="hero-moons">
        {flagships.map((p, i) => (
          <Moon key={p.slug} p={p} i={i} angle={angle} rx={rx} ry={ry} size={moon} hot={hot === p.slug} reduced={reduced} planetR={size * 0.55} onHot={onHot} r3={r3} />
        ))}
      </div>
    </motion.div>
  )
}
