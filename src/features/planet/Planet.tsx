import { useEffect, useRef } from 'react'
import { useStore } from '../../state/store'
import { glSupported, registerPlanet, setPlanetAnimation, setPlanetLight, type PlanetParams } from './glPlanet'
import { use3d } from './use3d'

interface Props { params: PlanetParams; size: number; light?: boolean; three?: boolean }

// Ring planets draw into a larger square so the ring is not clipped; the sphere stays `size` wide.
// 3D planets without a ring get a little margin for the atmosphere halo.
// With `three`, the planet stays blank for the moment the 3D module takes to load, then rises in 3D;
// if 3D is unavailable it uses the 2D shader planet.
export function Planet({ params, size, light, three }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = useStore((s) => s.reducedMotion)
  const useGl = glSupported()
  const { r3, hold } = use3d(!!three)
  const box = params.ring ? Math.round(size * 1.95) : r3 ? Math.round(size * 1.15) : size

  useEffect(() => {
    const c = ref.current
    if (!useGl || !c || hold) return
    // reduced is read once at registration; later changes go through setAnimation
    return r3 ? r3.register(c, params, box, size, useStore.getState().reducedMotion) : registerPlanet(c, params, box)
  }, [useGl, params, box, size, r3, hold])
  useEffect(() => {
    if (!useGl) return
    if (r3) r3.setAnimation(!reduced)
    else setPlanetAnimation(!reduced)
  }, [useGl, reduced, r3])

  // cursor light (and, in 3D, a lean toward the cursor): fine pointers only, never under reduced motion
  useEffect(() => {
    const c = ref.current
    if (!light || !useGl || reduced || !c || !window.matchMedia('(pointer: fine)').matches) return
    const host = c.closest('button') ?? c
    const move = (e: Event) => {
      const r = c.getBoundingClientRect(), p = e as PointerEvent
      const x = (((p.clientX - r.left) / r.width) * 2 - 1) * 0.8, y = -(((p.clientY - r.top) / r.height) * 2 - 1) * 0.8
      if (r3) { r3.setLight(c, x, y); r3.setTilt(c, x * 1.25, -y * 1.25) }
      else setPlanetLight(c, x, y)
    }
    const leave = () => { if (r3) r3.setTilt(c, 0, 0) }
    host.addEventListener('pointermove', move)
    host.addEventListener('pointerleave', leave)
    return () => { host.removeEventListener('pointermove', move); host.removeEventListener('pointerleave', leave); leave() }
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
