import { useEffect, useRef, useState } from 'react'
import { animate } from 'motion/react'
import { Item, Screen } from '../components/Motion'
import { SplitText } from '../components/SplitText'
import { launchStats, profile, roleCycle } from '../content/profile'
import { flagships } from '../content/projects'
import { HeroSystem } from '../features/planet/HeroSystem'
import { useStore } from '../state/store'

// Counts 0 -> `to` once the screen has finished its enter transition, so values never freeze mid-count.
function useCountUp(to: number) {
  const reduced = useStore((s) => s.reducedMotion)
  const idle = useStore((s) => s.status === 'idle')
  const [v, setV] = useState(reduced ? to : 0)
  useEffect(() => {
    if (reduced) { setV(to); return }
    if (!idle) return
    const c = animate(0, to, { duration: 1.2, ease: 'easeOut', delay: 0.25, onUpdate: (n) => setV(Math.round(n)) })
    return () => c.stop()
  }, [to, reduced, idle])
  return v
}

function Stat({ value, suffix, label, to }: { value: number; suffix: string; label: string; to: number }) {
  const travel = useStore((s) => s.travel)
  const v = useCountUp(value)
  return (
    <li>
      <button className="stat" onClick={() => travel(to)}>
        <span className="label">{label}<i className="stat-go" aria-hidden="true">→</i></span>
        <span className="sr-only">{value}{suffix}, go to {to === 2 ? 'Star Systems' : 'Origin'}</span>
        <span className="stat-val" aria-hidden="true" style={{ minWidth: `${String(value).length + suffix.length}ch` }}>{v}{suffix}</span>
        <span className="stat-meter" aria-hidden="true"><i style={{ transform: `scaleX(${value ? v / value : 1})` }} /></span>
      </button>
    </li>
  )
}

const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ<>/_+*'

// Role line: resolves left to right from noise when it cycles. Plain text under reduced motion.
function Role() {
  const reduced = useStore((s) => s.reducedMotion)
  const [i, setI] = useState(0)
  const target = roleCycle[reduced ? 0 : i]
  const [text, setText] = useState<string>(target)
  const first = useRef(true)
  useEffect(() => {
    if (reduced) return
    const t = setInterval(() => setI((n) => (n + 1) % roleCycle.length), 3800)
    return () => clearInterval(t)
  }, [reduced])
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (reduced) { setText(target); return }
    const start = performance.now()
    let raf = 0
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / 450) * (target.length + 6)
      setText(target.split('').map((ch, n) => (ch === ' ' || n < k - 6 ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(''))
      if (k < target.length + 6) raf = requestAnimationFrame(step)
      else setText(target)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, reduced])
  return (
    <p className="role">
      <span className="sr-only">{profile.role}</span>
      <span className="role-cycle" aria-hidden="true">{text}</span>
    </p>
  )
}

export function Launchpad() {
  const travel = useStore((s) => s.travel)
  const openCase = useStore((s) => s.openCase)
  const setOverlay = useStore((s) => s.setOverlay)
  const [hot, setHot] = useState<string | null>(null)
  const size = typeof window !== 'undefined' && window.innerWidth < 768 ? 120 : window.innerWidth < 960 ? 150 : Math.min(300, Math.round(window.innerHeight * 0.3))
  return (
    <Screen>
      <div className="launch">
        <div>
          <Item>
            <span className="status-chip">
              <i className="pulse" aria-hidden="true" />
              <span className="chip-long">{profile.availability}</span>
              <span className="chip-short" aria-hidden="true">{profile.availabilityShort}</span>
            </span>
          </Item>
          <h1 className="display" data-heading tabIndex={-1}><SplitText text={profile.name} /></h1>
          <Item><Role /></Item>
          <Item><p className="body tagline">{profile.tagline}</p></Item>
          <Item className="cta">
            <button className="btn btn-primary" onClick={() => travel(2)}>View work →</button>
            <button className="btn btn-secondary" onClick={() => setOverlay('brief')}>60-second brief</button>
            <a className="link-btn" href={profile.resume} download>Resume ↓</a>
          </Item>
          <Item>
            <ol className="missions" aria-label="Flagship projects">
              {flagships.map((p, i) => (
                <li key={p.slug}>
                  <button
                    className={hot === p.slug ? 'hot' : undefined}
                    onClick={() => openCase(p.slug)}
                    onPointerEnter={() => setHot(p.slug)}
                    onPointerLeave={() => setHot(null)}
                    onFocus={() => setHot(p.slug)}
                    onBlur={() => setHot(null)}
                  >
                    <span className="label m-i">{String(i + 1).padStart(2, '0')}</span>
                    <span className="m-name">{p.short}</span>
                    <span className="m-go" aria-hidden="true">→</span>
                    <span className="sr-only">, open case study</span>
                  </button>
                </li>
              ))}
            </ol>
          </Item>
          <Item><p className="label hint"><span className="kbd">← →</span> travel <span className="kbd">1–5</span> jump</p></Item>
        </div>
        <Item className="planet-wrap"><HeroSystem size={size} hot={hot} onHot={setHot} /></Item>
      </div>
      <Item>
        <ul className="stats" aria-label="Highlights">
          {launchStats.map((s) => <Stat key={s.label} value={s.value} suffix={s.suffix} label={s.label} to={s.to} />)}
        </ul>
      </Item>
    </Screen>
  )
}
