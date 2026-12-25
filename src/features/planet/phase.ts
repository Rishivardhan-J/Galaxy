// Light direction for a body travelling around something: in front it is lit from the upper left,
// toward the sides the lit face turns to the centre, at the back it is backlit (a crescent).
// `side` is the body's angle from the front, positive to the right, in radians.
const HOME = [-0.55, 0.5, 0.7] as const
export function phaseLight(side: number): [number, number, number] {
  const t = Math.atan2(Math.sin(side), Math.cos(side))
  const a = -0.8 * t, c = Math.cos(a), s = Math.sin(a)
  return [HOME[0] * c + HOME[2] * s, HOME[1], -HOME[0] * s + HOME[2] * c]
}
