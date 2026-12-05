import { describe, expect, it } from 'vitest'
import { formatAhead, presence } from './presence'

const IST = 'Asia/Kolkata'
const at = (utc: string, visitor = 330) => presence(new Date(`2026-12-05T${utc}:00Z`), IST, visitor)

describe('presence', () => {
  it('is online from 09:00 to before 23:00 IST', () => {
    expect(at('03:29').online).toBe(false) // 08:59
    expect(at('03:30').online).toBe(true) // 09:00
    expect(at('17:29').online).toBe(true) // 22:59
    expect(at('17:30').online).toBe(false) // 23:00
  })
  it('formats the IST time', () => {
    expect(at('05:54').time).toBe('11:24')
    expect(at('18:30').time).toBe('00:00')
  })
  it('reports the offset from the visitor, or null in the same zone', () => {
    expect(at('05:54', 330).aheadMin).toBeNull()
    expect(at('05:54', 0).aheadMin).toBe(330)
    expect(at('05:54', -300).aheadMin).toBe(630)
    expect(at('05:54', 480).aheadMin).toBe(-150)
  })
  it('words the offset', () => {
    expect(formatAhead(330)).toBe('5h 30m ahead of you')
    expect(formatAhead(-150)).toBe('2h 30m behind you')
    expect(formatAhead(60)).toBe('1h ahead of you')
    expect(formatAhead(45)).toBe('45m ahead of you')
  })
})
