import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ATTRACT_IDLE_MS, ATTRACT_STEP_MS, resetAttract, useAttract } from './useAttract'

const slugs = ['a', 'b', 'c'] as const

describe('useAttract', () => {
  beforeEach(() => { vi.useFakeTimers(); resetAttract() })
  afterEach(() => vi.useRealTimers())

  it('starts after the idle delay and cycles in order', () => {
    const setHot = vi.fn()
    renderHook(() => useAttract(true, slugs, setHot))
    act(() => { vi.advanceTimersByTime(ATTRACT_IDLE_MS - 1) })
    expect(setHot).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(1) })
    expect(setHot).toHaveBeenLastCalledWith('a')
    act(() => { vi.advanceTimersByTime(ATTRACT_STEP_MS) })
    expect(setHot).toHaveBeenLastCalledWith('b')
    act(() => { vi.advanceTimersByTime(ATTRACT_STEP_MS * 2) })
    expect(setHot).toHaveBeenLastCalledWith('a')
  })

  it('stops on input, clears its own lock, and never restarts', () => {
    const setHot = vi.fn()
    const { rerender } = renderHook(() => useAttract(true, slugs, setHot))
    act(() => { vi.advanceTimersByTime(ATTRACT_IDLE_MS) })
    act(() => { dispatchEvent(new Event('keydown')) })
    expect(setHot).toHaveBeenLastCalledWith(null)
    const calls = setHot.mock.calls.length
    act(() => { vi.advanceTimersByTime(60000) })
    rerender()
    act(() => { vi.advanceTimersByTime(60000) })
    expect(setHot).toHaveBeenCalledTimes(calls)
  })

  it('does nothing when disabled', () => {
    const setHot = vi.fn()
    renderHook(() => useAttract(false, slugs, setHot))
    act(() => { vi.advanceTimersByTime(60000) })
    expect(setHot).not.toHaveBeenCalled()
  })
})
