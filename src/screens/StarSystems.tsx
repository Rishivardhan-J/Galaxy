import { useEffect, useRef, useState } from 'react'
import { DecodeLabel } from '../components/DecodeLabel'
import { motion } from 'motion/react'
import { Screen } from '../components/Motion'
import { CASE_PAGES, projects } from '../content/projects'
import { groupStack } from '../content/stack'
import { Diagram } from '../features/case-study/Diagram'
import { Orbit } from '../features/orbit/Orbit'
import { useStore } from '../state/store'

const firstSentence = (t: string) => t.split(/(?<=\.)\s/)[0]
const prefetchCase = () => { void import('../features/case-study/CaseStudyLayer') }

export function StarSystems() {
  const selected = useStore((s) => s.selected)
  const select = useStore((s) => s.select)
  const openCase = useStore((s) => s.openCase)
  const reduced = useStore((s) => s.reducedMotion)
  const idx = Math.max(0, projects.findIndex((p) => p.slug === selected))
  const sel = projects[idx]
  const prev = useRef(idx)
  const dir = idx === prev.current ? 1 : (idx - prev.current + projects.length) % projects.length <= projects.length / 2 ? 1 : -1
  prev.current = idx
  const step = (d: number) => select(projects[(idx + d + projects.length) % projects.length].slug)
  const nextFlagship = () => {
    for (let k = 1; k <= projects.length; k++) {
      const c = projects[(idx + k) % projects.length]
      if (c.tier === 'flagship') return c
    }
    return sel
  }

  // hovering or focusing a flight-plan step previews that page in the brief
  const [peek, setPeek] = useState<number | null>(null)
  useEffect(() => setPeek(null), [sel.slug])
  const peekText = peek === null || !sel.problem ? null : (sel[CASE_PAGES[peek]] as string | undefined)

  const swap = reduced ? { initial: false as const } : { initial: { opacity: 0, x: 18 * dir }, animate: { opacity: 1, x: 0 }, transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] as const } }

  return (
    <Screen>
      <div className="systems">
        <Orbit />
        <div className="dossier scroll-panel">
          <div className="dos-id">
            <div className="dos-top">
              <DecodeLabel text={`03 · Mission ${String(idx + 1).padStart(2, '0')} · ${sel.tier} · ${sel.year}`} />
              <div className="stepper" role="group" aria-label="Browse projects">
                <button onClick={() => step(-1)} aria-label="Previous project">‹</button>
                <span className="label" aria-live="polite">{String(idx + 1).padStart(2, '0')} / {String(projects.length).padStart(2, '0')}</span>
                <button onClick={() => step(1)} aria-label="Next project">›</button>
              </div>
            </div>
            <motion.div key={sel.slug} {...swap}>
              <h2 className="display" data-heading tabIndex={-1}>{sel.name}</h2>
              <ul className="pills" aria-label="Status">
                <li className="pill" data-on={sel.liveUrl ? '' : undefined}>{sel.liveUrl ? 'Live' : 'Not deployed'}</li>
                <li className="pill" data-on={sel.repoUrl ? '' : undefined}>{sel.repoUrl ? 'Repo public' : 'Repo private'}</li>
                {sel.role && <li className="pill" data-on="">{sel.role}</li>}
              </ul>
              <p className="body reveal">{sel.summary}</p>
              {sel.metrics && (
                <dl className="metrics">
                  {sel.metrics.map((m) => <div key={m.label}><dd>{m.value}</dd><dt className="label">{m.label}</dt></div>)}
                </dl>
              )}
            </motion.div>
          </div>

          <div className="dos-brief">
            <motion.div key={sel.slug} {...swap}>
              {sel.problem ? (
                <>
                  <ol className="steps" aria-label="Case study pages" onMouseLeave={() => setPeek(null)}>
                    {CASE_PAGES.map((c, i) => (
                      <li key={c}>
                        <button
                          data-peek={peek === i || undefined}
                          onClick={() => openCase(sel.slug, i)}
                          onMouseEnter={() => { setPeek(i); prefetchCase() }}
                          onFocus={() => { setPeek(i); prefetchCase() }}
                          onBlur={() => setPeek(null)}
                        >
                          <span className="label">{String(i + 1).padStart(2, '0')}</span>
                          <span className="step-name">{c}</span>
                          <span aria-hidden="true">→</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                  <p className="label brief-label">{peek === null ? 'The brief' : `The brief · ${CASE_PAGES[peek]}`}</p>
                  <blockquote aria-live="off">{firstSentence(peekText ?? sel.problem)}</blockquote>
                </>
              ) : (
                <>
                  <p className="label">Side mission</p>
                  <blockquote>
                    {sel.stack.length} {sel.stack.length === 1 ? 'technology' : 'technologies'}. {sel.repoUrl ? 'Source is on GitHub.' : 'Source is private.'}
                  </blockquote>
                  <button className="btn btn-secondary next-flag" onClick={() => select(nextFlagship().slug)}>
                    Next flagship: {nextFlagship().short} →
                  </button>
                </>
              )}
            </motion.div>
          </div>

          <div className="dos-stack">
            <motion.div key={sel.slug} {...swap}>
              {sel.diagram && (
                <div className="dos-schematic" aria-hidden="true">
                  <Diagram diagram={sel.diagram} label="" />
                </div>
              )}
              {sel.highlights && <ul className="highlights">{sel.highlights.map((h) => <li key={h}>{h}</li>)}</ul>}
              <div className="groups" aria-label="Tech stack">
                {groupStack(sel.stack).map((g) => (
                  <div className="group" key={g.group}>
                    <span className="label">{g.group}</span>
                    <div className="chip-row">{g.items.map((t) => <span className="chip" key={t}>{t}</span>)}</div>
                  </div>
                ))}
              </div>
              <div className="actions">
                {sel.problem && <button className="btn btn-primary" onClick={() => openCase(sel.slug)} onMouseEnter={prefetchCase}>Open mission →</button>}
                {sel.repoUrl ? <a className="btn btn-secondary" href={sel.repoUrl} target="_blank" rel="noreferrer">Repo ↗</a> : <span className="btn btn-secondary" aria-disabled="true" title="Source is private">Repo private</span>}
                {sel.liveUrl ? <a className="btn btn-secondary" href={sel.liveUrl} target="_blank" rel="noreferrer">Live demo ↗</a> : <span className="btn btn-secondary" aria-disabled="true" title="Not deployed yet">Live demo soon</span>}
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </Screen>
  )
}
