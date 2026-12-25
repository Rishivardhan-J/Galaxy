import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react'
import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react'
import { projects, type Project } from '../../content/projects'
import { useStore } from '../../state/store'
import { Planet } from '../planet/Planet'
import { phaseLight } from '../planet/phase'
import { useRenderer3d, type Renderer3d } from '../planet/use3d'
import { nearestIndex, shortestTarget } from './angle'

const STEP = (Math.PI * 2) / projects.length
const TAU = Math.PI * 2

type Filter = 'all' | 'flagship' | 'compact'
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'flagship', label: 'Flagship' },
  { id: 'compact', label: 'Side' },
]
const matches = (p: Project, f: Filter) => f === 'all' || p.tier === f

interface Geo { w: number; h: number }

function OrbitPlanet({ p, i, rot, geo, selected, small, dim, onSelect, r3 }: {
  p: Project; i: number; rot: MotionValue<number>; geo: Geo; selected: boolean; small: boolean; dim: boolean; onSelect: () => void; r3: Renderer3d | null
}) {
  const btn = useRef<HTMLButtonElement>(null)
  const canvas = () => btn.current?.querySelector('canvas') ?? null
  const size = Math.round((p.tier === 'flagship' ? 124 : 82) * (small ? 0.66 : 1))
  const rx = geo.w * (small ? 0.34 : 0.36), ry = geo.h * 0.25, cy = geo.h * 0.4
  const theta = useTransform(rot, (r) => i * STEP - r)
  const depth = useTransform(theta, (t) => (1 + Math.cos(t)) / 2)
  const x = useTransform(theta, (t) => geo.w / 2 + Math.sin(t) * rx)
  const y = useTransform(theta, (t) => cy + Math.cos(t) * ry)
  const scale = useTransform(depth, (d) => 0.42 + 0.58 * d)
  const opacity = useTransform(depth, (d) => (0.35 + 0.65 * d) * (dim ? 0.22 : 1))
  const z = useTransform(depth, (d) => Math.round(d * 10))
  const labelOpacity = useTransform(depth, (d) => 0.25 + 0.75 * d)

  // 3D: the day/night line follows the planet round the orbit (crescents at the back)
  useEffect(() => {
    if (!r3) return
    const push = (t: number) => { const c = canvas(); if (c) r3.setLight(c, ...phaseLight(t)) }
    push(theta.get())
    return theta.on('change', push)
  }, [r3, theta])
  useEffect(() => { const c = canvas(); if (r3 && c) r3.setSpeed(c, dim ? 0.4 : 1) }, [r3, dim])
  // a newly selected planet spins up
  useEffect(() => { const c = canvas(); if (r3 && c && selected) r3.kick(c, 6) }, [r3, selected])

  return (
    <motion.button
      ref={btn}
      id={`orb-${p.slug}`}
      role="radio"
      aria-checked={selected}
      tabIndex={selected ? 0 : -1}
      aria-label={`${p.name}, ${p.tier} project`}
      className="planet-btn orb"
      data-dim={dim || undefined}
      style={{ x, y, scale, opacity, zIndex: z, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }}
      onClick={onSelect}
    >
      <Planet params={p.planet} size={size} light={selected} three />
      {selected && (
        <>
          <svg className="sel-ring" viewBox="0 0 100 100" aria-hidden="true" style={{ inset: -14 }}>
            <circle cx="50" cy="50" r="49" pathLength={1} />
          </svg>
          <span className="reticle" aria-hidden="true"><i /><i /><i /><i /></span>
        </>
      )}
      <motion.span className="planet-name label" style={{ opacity: labelOpacity }}>{p.short}</motion.span>
    </motion.button>
  )
}

export function Orbit() {
  const selected = useStore((s) => s.selected)
  const select = useStore((s) => s.select)
  const openCase = useStore((s) => s.openCase)
  const reduced = useStore((s) => s.reducedMotion)
  const idx = Math.max(0, projects.findIndex((p) => p.slug === selected))
  const rot = useMotionValue(idx * STEP)
  const box = useRef<HTMLDivElement>(null)
  const [geo, setGeo] = useState<Geo>({ w: 900, h: 340 })
  const [filter, setFilter] = useState<Filter>('all')
  const [moving, setMoving] = useState(false)
  const small = geo.w < 640
  const r3 = useRenderer3d(true)
  const vis = projects.map((p, i) => (matches(p, filter) ? i : -1)).filter((i) => i >= 0)

  useLayoutEffect(() => {
    const el = box.current!
    const measure = () => setGeo({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const snap = (i: number) => {
    const target = shortestTarget(rot.get(), i * STEP)
    if (reduced) { rot.set(target); setMoving(false); return undefined }
    setMoving(true)
    return animate(rot, target, { duration: 0.7, ease: [0.65, 0, 0.35, 1], onComplete: () => setMoving(false) })
  }

  useEffect(() => {
    const c = snap(idx)
    return () => c?.stop()
  }, [idx, reduced, rot])

  const go = (n: number, focus = true) => {
    const cur = Math.max(0, projects.findIndex((p) => p.slug === useStore.getState().selected))
    const pos = vis.indexOf(cur)
    const next = projects[vis[((pos < 0 ? 0 : pos + n) + vis.length) % vis.length]]
    select(next.slug)
    if (focus) document.getElementById(`orb-${next.slug}`)?.focus()
  }
  const goTo = (i: number) => { select(projects[i].slug); if (i === idx) snap(i) }

  const chooseFilter = (f: Filter) => {
    setFilter(f)
    if (!matches(projects[idx], f)) {
      const first = projects.find((p) => matches(p, f))
      if (first) select(first.slug)
    }
  }

  const onKey = (e: KeyboardEvent) => {
    const k = e.key
    // read the live selection: a fast key press can land before React re-renders with the previous one
    const cur = Math.max(0, projects.findIndex((p) => p.slug === useStore.getState().selected))
    if (k === 'ArrowRight' || k === 'ArrowDown') go(1)
    else if (k === 'ArrowLeft' || k === 'ArrowUp') go(-1)
    else if (k === 'Home') { select(projects[vis[0]].slug); document.getElementById(`orb-${projects[vis[0]].slug}`)?.focus() }
    else if (k === 'End') { const l = vis[vis.length - 1]; select(projects[l].slug); document.getElementById(`orb-${projects[l].slug}`)?.focus() }
    else if (k === 'Enter' && projects[cur].problem) openCase(projects[cur].slug)
    else return
    e.preventDefault()
  }

  // drag to scrub: the orbit follows the pointer, then snaps to the nearest visible planet
  const drag = useRef({ x: 0, rot: 0, moved: false, down: false, t: 0, v: 0, lastX: 0 })
  const onPointerDown = (e: RPointerEvent) => {
    if (e.button !== 0) return
    const d = drag.current
    d.down = true; d.moved = false; d.x = d.lastX = e.clientX; d.rot = rot.get(); d.t = performance.now(); d.v = 0
    const rx = geo.w * (small ? 0.34 : 0.36)
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - d.x
      if (!d.moved && Math.abs(dx) < 6) return
      if (!d.moved) { d.moved = true; setMoving(true) }
      const now = performance.now()
      d.v = (ev.clientX - d.lastX) / Math.max(1, now - d.t)
      d.lastX = ev.clientX; d.t = now
      rot.set(d.rot - dx / rx)
      // 3D: planets roll with the drag, and keep rolling a little after release
      if (r3) box.current?.querySelectorAll('canvas').forEach((c) => r3.setVel(c, -d.v * 9))
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      d.down = false
      if (!d.moved) return
      const projected = rot.get() - (d.v * 160) / rx // momentum: a flick carries a little further
      const free = ((projected % TAU) + TAU) % TAU
      const near = nearestIndex(free, projects.length)
      const best = vis.reduce((a, b) => {
        const da = Math.abs(shortestTarget(free, a * STEP) - free), db = Math.abs(shortestTarget(free, b * STEP) - free)
        return db < da ? b : a
      }, vis.includes(near) ? near : vis[0])
      goTo(best)
      if (best === idx) snap(best)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const { w, h } = geo
  return (
    <div className="orbit-wrap">
      <div
        ref={box}
        className="orbit3 h-scroll"
        data-orbit
        data-moving={moving || undefined}
        role="radiogroup"
        aria-label="Projects on an orbit. Use the arrow keys to rotate, or drag."
        onKeyDown={onKey}
        onPointerDown={onPointerDown}
        onClickCapture={(e) => { if (drag.current.moved) { e.stopPropagation(); e.preventDefault(); drag.current.moved = false } }}
      >
        <svg className="orbit-path" width={w} height={h} aria-hidden="true">
          <ellipse cx={w / 2} cy={h * 0.4} rx={w * (small ? 0.34 : 0.36)} ry={h * 0.25} />
          <ellipse cx={w / 2} cy={h * 0.4} rx={w * (small ? 0.42 : 0.45)} ry={h * 0.33} className="faint" />
        </svg>
        {projects.map((p, i) => (
          <OrbitPlanet key={p.slug} p={p} i={i} rot={rot} geo={geo} selected={i === idx} small={small} dim={!matches(p, filter)} onSelect={() => goTo(i)} r3={r3} />
        ))}
      </div>
      <div className="orbit-rail">
        <div className="rail-ticks" role="group" aria-label="Missions">
          {projects.map((p, i) => {
            const on = i === idx
            return (
              <button
                key={p.slug}
                className="rail-tick"
                data-flag={p.tier === 'flagship' || undefined}
                data-on={on || undefined}
                aria-pressed={on}
                disabled={!matches(p, filter)}
                tabIndex={-1}
                onClick={() => goTo(i)}
              >
                {on && <motion.i className="rail-mark" layoutId="rail-mark" transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 36 }} />}
                <span className="label">{String(i + 1).padStart(2, '0')}</span>
                <span className="sr-only"> {p.name}</span>
              </button>
            )
          })}
        </div>
        <div className="rail-filter" role="group" aria-label="Filter projects">
          {FILTERS.map((f) => (
            <button key={f.id} className="label" aria-pressed={filter === f.id} onClick={() => chooseFilter(f.id)}>{f.label}</button>
          ))}
        </div>
      </div>
    </div>
  )
}
