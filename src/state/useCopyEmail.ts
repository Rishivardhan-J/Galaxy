import { useCallback, useState } from 'react'
import { profile } from '../content/profile'

/** Copies the profile email; `copied` is true for 1.8s afterwards. Silent if the clipboard is blocked. */
export function useCopyEmail() {
  const [copied, setCopied] = useState(false)
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch { /* clipboard blocked */ }
  }, [])
  return { copied, copy }
}
