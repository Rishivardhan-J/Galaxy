import { useEffect, useRef } from 'react'
import { useStore } from '../../state/store'
import { glSupported, registerPlanet, setPlanetAnimation, setPlanetLight, type PlanetParams } from './glPlanet'
import { useRenderer3d } from './use3d'

interface Props { params: PlanetParams; size: number; light?: boolean; three?: boolean }

// Ring planets draw into a larger square so the ring is not clipped; the sphere stays `size` wide.
// With `three`, the 2D shader planet paints first and is swapped for the lazy 3D renderer once it is ready.
export function Planet({ params, size, light, three }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = useStore((s) => s.reducedMotion)
  const useGl = glSupported()
  const r3 = useRenderer3d(!!three)
  const box = params.ring ? Math.round(size * 1.95) : size

  useEffect(() => {
    if (!useGl || !ref.current) return
    return r3 ? r3.register(ref.current, params, box) : registerPlanet(ref.current, params, box)
  }, [useGl, params, box, r3])
  useEffect(() => {
    if (!useGl) return
    if (r3) r3.setAnimation(!reduced)
    else setPlanetAnimation(!reduced)
  }, [useGl, reduced, r3])

  // cursor light: fine pointers only, never under reduced motion
  useEffect(() => {
    const c = ref.current
    if (!light || !useGl || reduced || !c || !window.matchMedia('(pointer: fine)').matches) return
    const host = c.closest('button') ?? c
    const move = (e: Event) => {
      const r = c.getBoundingClientRect(), p = e as PointerEvent
      const x = (((p.clientX - r.left) / r.width) * 2 - 1) * 0.8, y = -(((p.clientY - r.top) / r.height) * 2 - 1) * 0.8
      if (r3) r3.setLight(c, x, y)
      else setPlanetLight(c, x, y)
    }
    host.addEventListener('pointermove', move)
    return () => host.removeEventListener('pointermove', move)
  }, [light, useGl, reduced, r3])

  return (
    <span className="p-inner" style={{ display: 'block', position: 'relative', width: size, height: size }} aria-hidden="true">
      {useGl ? (
        <canvas ref={ref} style={{ width: box, height: box, maxWidth: 'none', position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }} />
      ) : (
        <span className="css-planet" style={{ width: size, height: size, display: 'block', boxShadow: params.ring ? '0 0 0 1px #333' : undefined }} />
      )}
    </span>
  )
}
