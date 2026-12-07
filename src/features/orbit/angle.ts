const TAU = Math.PI * 2

// Nearest equivalent of `target` to `current`, so the orbit never spins the long way round.
export function shortestTarget(current: number, target: number): number {
  let d = (target - current) % TAU
  if (d > Math.PI) d -= TAU
  if (d < -Math.PI) d += TAU
  return current + d
}

// Index (0..n-1) of the slot nearest to a free rotation `rot`, where slot i sits at i * 2π/n.
export function nearestIndex(rot: number, n: number): number {
  const step = TAU / n
  return ((Math.round(rot / step) % n) + n) % n
}
