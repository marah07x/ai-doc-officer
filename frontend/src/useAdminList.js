import { useEffect, useState } from 'react'

// Loads what an admin page shows. getAll must be the same function each time.
// Returns { data, setData, hasFailed, reload }. data is null while it loads.
export function useAdminList(getAll, onMustLogIn) {
  const [data, setData] = useState(null)
  const [hasFailed, setHasFailed] = useState(false)
  const [attempt, setAttempt] = useState(0) // goes up to load again

  useEffect(() => {
    let isCurrent = true

    async function load() {
      try {
        const all = await getAll()
        if (isCurrent) setData(all)
      } catch (error) {
        if (!isCurrent) return
        if (error.mustLogIn) onMustLogIn()
        else setHasFailed(true)
      }
    }

    load()
    return () => {
      isCurrent = false
    }
  }, [getAll, attempt, onMustLogIn])

  return {
    data,
    setData,
    // When a refresh fails, the list we have stays.
    hasFailed: hasFailed && data === null,
    reload: () => {
      setHasFailed(false)
      setAttempt((current) => current + 1)
    },
  }
}
