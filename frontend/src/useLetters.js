import { useCallback, useEffect, useRef, useState } from 'react'
import { getFollowUp } from './api.js'

// Remembers the last good list of letters while the user is signed in, because
// every check uses the AI. It is only in memory, and it is gone after signing
// out, together with the Workspace that uses it.
export function useLetters(onMustLogIn) {
  const [saved, setSaved] = useState(null) // { result, checkedAt } or null
  const [isChecking, setIsChecking] = useState(false)
  // Why the last check gave nothing: 'failed', 'aiUnavailable' or null.
  const [problem, setProblem] = useState(null)
  const isRunning = useRef(false)
  const isSignedIn = useRef(true)

  useEffect(() => {
    isSignedIn.current = true
    return () => {
      isSignedIn.current = false
    }
  }, [])

  // Asks the AI. It never runs twice at the same time.
  // exampleName is only used with fake data.
  const check = useCallback(
    async (exampleName) => {
      if (isRunning.current) return
      isRunning.current = true
      setIsChecking(true)
      setProblem(null)
      try {
        const result = await getFollowUp(exampleName)
        // The lists and numbers are not reliable without the AI (see API.md).
        if (result.warnings.includes('llm_unavailable')) {
          setProblem('aiUnavailable')
        } else {
          setSaved({ result, checkedAt: new Date().toISOString() })
        }
      } catch (error) {
        if (!isSignedIn.current) return
        if (error.mustLogIn) onMustLogIn()
        else setProblem('failed')
      } finally {
        isRunning.current = false
        setIsChecking(false)
      }
    },
    [onMustLogIn],
  )

  return { saved, isChecking, problem, check }
}
