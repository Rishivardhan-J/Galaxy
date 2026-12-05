import { useEffect, useRef, useState } from 'react'
import { animate } from 'motion/react'
import { Item, Screen } from '../components/Motion'
import { SplitText } from '../components/SplitText'
import { launchStats, profile, roleCycle, taglineMarks } from '../content/profile'
import { flagships } from '../content/projects'
import { HeroSystem } from '../features/planet/HeroSystem'
import { useStore } from '../state/store'
import { useAttract } from './useAttract'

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

function Stat({ value, suffix, label, short, to }: { value: number; suffix: string; label: string; short: string; to: number }) {
  const travel = useStore((s) => s.travel)
  const v = useCountUp(value)
  return (
    <li>
      <button className={`stat${v === value ? ' done' : ''}`} onClick={() => travel(to)}>
        <span className="label"><span className="lbl-long">{label}</span><span className="lbl-short" aria-hidden="true">{short}</span><i className="stat-go" aria-hidden="true">→</i></span>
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
      <span className="role-prompt" aria-hidden="true">~/rj ❯</span>
      <span className="role-cycle" aria-hidden="true">{text}</span>
      <span className="role-caret" aria-hidden="true" />
    </p>
  )
}

// Wraps the marked phrases of the tagline; each gets an underline that draws in turn ("end to end").
function Tagline() {
  const re = new RegExp(`(${taglineMarks.join('|')})`)
  return (
    <p className="body tagline">
      {profile.tagline.split(re).map((part, i) => {
        const n = (taglineMarks as readonly string[]).indexOf(part)
        return n < 0 ? part : <mark key={i} className="tl-mark" style={{ ['--n' as string]: n }}>{part}</mark>
      })}
    </p>
  )
}

// One shared dossier card for the hot project. Keeps the last project while it fades out.
function Peek({ hot }: { hot: string | null }) {
  const last = useRef(flagships[0].slug)
  if (hot) last.current = hot
  const i = Math.max(0, flagships.findIndex((p) => p.slug === last.current))
  const p = flagships[i]
  return (
    <div className={`peek-card${hot ? ' on' : ''}`} aria-hidden="true">
      <span className="peek-scan" key={last.current} />
      <span className="peek-top"><span className="label">LOCK {String(i + 1).padStart(2, '0')}/{String(flagships.length).padStart(2, '0')} · {p.year}</span><span className="kbd">↵</span></span>
      <strong>{p.name}</strong>
      <span className="peek-sum">{p.summary}</span>
      <span className="peek-chips">{p.stack.slice(0, 3).map((t) => <span key={t} className="label">{t}</span>)}</span>
    </div>
  )
}

// HUD tether from the dossier card to the hot moon. Tracks the moon every frame while hot (the orbit eases to a stop).
function Tether({ hot }: { hot: string | null }) {
  const svg = useRef<SVGSVGElement>(null)
  const line = useRef<SVGLineElement>(null)
  const dot = useRef<SVGCircleElement>(null)
  useEffect(() => {
    if (!hot || !matchMedia('(min-width: 1200px) and (pointer: fine)').matches) return
    const root = svg.current?.parentElement
    if (!root) return
    let raf = 0
    const loop = () => {
      const card = root.querySelector('.peek-card')?.getBoundingClientRect()
      const moon = root.querySelector(`.moon[data-slug="${hot}"]`)?.getBoundingClientRect()
      if (card && moon && line.current && dot.current) {
        const o = root.getBoundingClientRect()
        const x1 = card.right - o.left
        const y1 = card.top + card.height / 2 - o.top
        const mx = moon.left + moon.width / 2 - o.left
        const my = moon.top + moon.height / 2 - o.top
        const d = Math.hypot(mx - x1, my - y1) || 1
        const r = moon.width / 2 + 12
        line.current.setAttribute('x1', String(x1)); line.current.setAttribute('y1', String(y1))
        line.current.setAttribute('x2', String(mx - ((mx - x1) / d) * r)); line.current.setAttribute('y2', String(my - ((my - y1) / d) * r))
        dot.current.setAttribute('cx', String(x1)); dot.current.setAttribute('cy', String(y1))
      }
      raf = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(raf)
  }, [hot])
  return <svg ref={svg} key={hot ?? 'none'} className={`tether${hot ? ' on' : ''}`} aria-hidden="true"><line ref={line} /><circle ref={dot} r="2.5" /></svg>
}

// A tiny banded sphere that echoes the project's planet.
function Glyph({ bands }: { bands: number }) {
  const gap = Math.max(2, Math.round(14 / (bands + 1)))
  return (
    <i
      className="m-glyph"
      aria-hidden="true"
      style={{ background: `repeating-linear-gradient(165deg, rgba(0,0,0,0.55) 0 1px, transparent 1px ${gap}px), radial-gradient(circle at 35% 30%, #fff, #8a8a8a 55%, #1a1a1a)` }}
    />
  )
}

const flagshipSlugs = flagships.map((p) => p.slug)

export function Launchpad() {
  const travel = useStore((s) => s.travel)
  const openCase = useStore((s) => s.openCase)
  const setOverlay = useStore((s) => s.setOverlay)
  const [hot, setHot] = useState<string | null>(null)
  const reduced = useStore((s) => s.reducedMotion)
  const idle = useStore((s) => s.status === 'idle' && s.phase === 'site' && s.overlay === null)
  const wide = typeof window !== 'undefined' && matchMedia('(min-width: 1200px) and (pointer: fine)').matches
  useAttract(idle && wide && !reduced && !navigator.webdriver, flagshipSlugs, setHot)
  const size = typeof window !== 'undefined' && window.innerWidth < 768 ? 120 : window.innerWidth < 960 ? 150 : Math.min(300, Math.round(window.innerHeight * 0.3))
  return (
    <Screen>
      <div className="launch">
        <Tether hot={hot} />
        <div>
          <Item className="id-row">
            <span className="status-chip">
              <i className="pulse" aria-hidden="true" />
              <span className="chip-long">{profile.availability}</span>
              <span className="chip-short" aria-hidden="true">{profile.availabilityShort}</span>
            </span>
            <span className="label ident">{profile.identity}</span>
            <a className="link-btn resume-m" href={profile.resume} download>Resume ↓</a>
          </Item>
          <h1 className="display" data-heading tabIndex={-1}>
            <span className="name-wrap">
              <SplitText text={profile.name} gravity />
              <span className="name-orbit" aria-hidden="true"><svg viewBox="0 0 100 10" preserveAspectRatio="none"><path d="M0 9 Q50 -4 100 9" vectorEffect="non-scaling-stroke" /></svg><i /></span>
            </span>
          </h1>
          <Item><Role /></Item>
          <Item><Tagline /></Item>
          <Item className="cta">
            <button className="btn btn-primary" data-cursor="Launch" onClick={() => travel(2)}>View work <span className="arr" aria-hidden="true">→</span></button>
            <button className="btn btn-secondary" data-cursor="60s" onClick={() => setOverlay('brief')}>
              <svg className="dial" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" className="dial-ring" /><circle cx="8" cy="8" r="6.5" pathLength="100" className="dial-sweep" /><path d="M8 8V4.2" /></svg>
              60-second brief
            </button>
            <a className="link-btn resume" href={profile.resume} download>Resume <span className="dl" aria-hidden="true">↓</span><span className="pdf" aria-hidden="true">PDF</span></a>
          </Item>
          <Item className="missions-wrap">
            <ol className="missions" aria-label="Flagship projects">
              {flagships.map((p) => (
                <li key={p.slug}>
                  <button
                    className={hot === p.slug ? 'hot' : undefined}
                    aria-describedby={`desc-${p.slug}`}
                    onClick={() => openCase(p.slug)}
                    onPointerEnter={() => setHot(p.slug)}
                    onPointerLeave={() => setHot(null)}
                    onFocus={() => setHot(p.slug)}
                    onBlur={() => setHot(null)}
                  >
                    <Glyph bands={p.planet.bands} />
                    <span className="m-name">{p.short}</span>
                    <span className="m-go" aria-hidden="true">→</span>
                    <span className="sr-only">, open case study</span>
                  </button>
                  <span className="sr-only" id={`desc-${p.slug}`}>{p.summary}</span>
                </li>
              ))}
            </ol>
            <Peek hot={hot} />
          </Item>
          <Item><p className="label hint"><span className="kbd">← →</span> travel <span className="kbd">1–5</span> jump</p></Item>
        </div>
        <Item className="planet-wrap"><HeroSystem size={size} hot={hot} onHot={setHot} /></Item>
      </div>
      <Item>
        <ul className="stats" aria-label="Highlights">
          {launchStats.map((s) => <Stat key={s.label} value={s.value} suffix={s.suffix} label={s.label} short={s.short} to={s.to} />)}
        </ul>
      </Item>
    </Screen>
  )
}
