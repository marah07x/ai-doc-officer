import { useCallback, useRef } from 'react'

// Returns share(name, call). The side menu and a page can need the same list at the
// same moment. While that list is on its way, share does not ask for it again.
// Do not use it after a change: an older reply does not have that change.
export function useSharedCalls() {
  const running = useRef(new Set())
  return useCallback(async (name, call) => {
    if (running.current.has(name)) return
    running.current.add(name)
    try {
      await call()
    } finally {
      running.current.delete(name)
    }
  }, [])
}
