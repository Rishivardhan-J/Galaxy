import { useEffect, useRef, useState } from 'react'
import { profile } from '../content/profile'
import { formatAhead, presence } from '../state/presence'
import { useStore } from '../state/store'
import { useNow } from '../state/useClock'
import { useCopyEmail } from '../state/useCopyEmail'
import { useDecode } from './useDecode'

// Live status chip. Hover, focus or a tap opens a comms strip (copy email / go to Transmission).
// Online state and IST time come from `presence`, so nothing about availability is claimed beyond the clock.
export function StatusBeacon() {
  const reduced = useStore((s) => s.reducedMotion)
  const travel = useStore((s) => s.travel)
  const now = useNow()
  const p = presence(now, profile.timezone)
  const { copied, copy } = useCopyEmail()
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const [pinned, setPinned] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const chip = useRef<HTMLButtonElement>(null)
  const quiet = useRef(false) // ignore the focus event from our own refocus after Esc
  const open = hover || focus || pinned

  const longText = useDecode(copied ? 'Email copied ✓' : profile.availability, reduced, { onMount: true, ms: 700 })
  const shortText = useDecode(copied ? 'Copied ✓' : profile.availabilityShort, reduced, { onMount: true, ms: 500 })

  const close = () => { setHover(false); setFocus(false); setPinned(false) }
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) close() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); quiet.current = true; chip.current?.focus({ preventScroll: true }); quiet.current = false } }
    addEventListener('pointerdown', out)
    addEventListener('keydown', esc, true)
    return () => { removeEventListener('pointerdown', out); removeEventListener('keydown', esc, true) }
  }, [open])

  const stateWord = p.online ? 'Online' : 'Away'
  return (
    <div
      ref={root}
      className={`beacon${p.online ? ' on' : ' away'}${open ? ' open' : ''}`}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHover(true) }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHover(false) }}
      onFocus={() => { if (!quiet.current) setFocus(true) }}
      onBlur={(e) => { if (!root.current?.contains(e.relatedTarget as Node)) setFocus(false) }}
    >
      <button
        ref={chip}
        className="beacon-chip"
        aria-expanded={open}
        aria-controls="beacon-drawer"
        onClick={() => { if (pinned) close(); else setPinned(true) }}
      >
        <i className="beacon-dot" aria-hidden="true" />
        <span className="beacon-text chip-long" aria-hidden="true">{longText}</span>
        <span className="beacon-text chip-short" aria-hidden="true">{shortText}</span>
        <span className="beacon-state" aria-hidden="true">{stateWord}</span>
        <span className="sr-only">{profile.availability}, {stateWord.toLowerCase()}, contact options</span>
      </button>
      <div id="beacon-drawer" className="beacon-drawer" inert={!open}>
        <div className="beacon-inner">
          <span className="beacon-time" aria-hidden="true">IST {p.time}{p.aheadMin !== null && <span className="beacon-ahead"> · {formatAhead(p.aheadMin)}</span>}</span>
          <button className="beacon-act" onClick={copy}>Copy email</button>
          <button className="beacon-act" onClick={() => { close(); travel(4) }}>Transmit <span aria-hidden="true">→</span></button>
        </div>
      </div>
      <span className="sr-only" role="status">{copied ? 'Email copied to clipboard' : ''}</span>
    </div>
  )
}
