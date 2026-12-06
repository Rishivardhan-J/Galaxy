import { useStore } from '../state/store'
import { useDecode } from './useDecode'

// Section label that resolves from noise on mount / when `text` changes. Screen readers get the plain
// text; the scrambled frames are aria-hidden. Plain text under reduced motion (via useDecode).
export function DecodeLabel({ text, className = 'label', delay = 0 }: { text: string; className?: string; delay?: number }) {
  const reduced = useStore((s) => s.reducedMotion)
  const shown = useDecode(text, reduced, { onMount: true, ms: 520 })
  return (
    <p className={className} style={delay ? { ['--dl' as string]: `${delay}ms` } : undefined}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{shown}</span>
    </p>
  )
}
