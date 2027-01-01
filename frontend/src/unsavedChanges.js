import { useEffect, useId } from 'react'

// Which open parts have something that is lost when the user leaves the page.
// id -> 'unsaved' or 'uploading'. Only one page is open at a time.
const waiting = new Map()

// kind: 'unsaved' while there are changes that are not saved, 'uploading' while a
// file is on its way, or null when nothing can be lost.
export function useUnsaved(kind) {
  const id = useId()
  useEffect(() => {
    if (!kind) return
    waiting.set(id, kind)
    return () => waiting.delete(id)
  }, [id, kind])
}

// What can be lost now, or null.
export function unsavedKind() {
  const kinds = [...waiting.values()]
  return kinds.includes('uploading') ? 'uploading' : (kinds[0] ?? null)
}

// The user chose to leave.
export function forgetUnsaved() {
  waiting.clear()
}
