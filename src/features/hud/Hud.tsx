import { profile } from '../../content/profile'
import { STOPS } from '../../state/route'
import { useStore } from '../../state/store'
import { useNow } from '../../state/useClock'
import { use3dMode } from '../planet/use3d'

export function Hud() {
  const index = useStore((s) => s.index)
  const warps = useStore((s) => s.warps)
  const quality = useStore((s) => s.quality)
  const status = useStore((s) => s.status)
  const planets = use3dMode()
  const now = useNow()
  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: profile.timezone })
  return (
    <div className="hud" aria-hidden="true">
      <span>IST {time.slice(0, 2)}<span className="hud-colon">:</span>{time.slice(3)}</span>
      <span>Sector {STOPS[index].key.toUpperCase()}</span>
      <span>Warps {String(warps).padStart(2, '0')}</span>
      <span className={status === 'transitioning' ? 'hud-live' : ''}>{status === 'transitioning' ? 'In transit' : 'Holding'}</span>
      <span>Render {['HQ', 'MQ', 'LQ'][quality]}</span>
      <span data-planets={planets}>Planets {planets === 'on' ? '3D' : planets === 'off' ? '2D' : '··'}</span>
    </div>
  )
}
