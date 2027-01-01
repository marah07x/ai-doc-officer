import { useSyncExternalStore } from 'react'
import { unsavedKind } from './unsavedChanges.js'

// The pages that only an admin may open.
export const adminPages = ['employees', 'departments', 'upload']

export const pages = ['ask', 'documents', 'approvals', 'letters', ...adminPages]

// The page is in the address, like #/letters. This way the Back button works,
// and the same page opens after a refresh. No private information is in it.
function pageIn(address) {
  const name = address.split('#/')[1] ?? ''
  return pages.includes(name) ? name : 'ask'
}

// The Back button changes the address at once. When there are unsaved changes, the
// old page stays until the user has chosen. null = nothing to choose.
let heldPage = null
const listeners = new Set()

function tellAll() {
  for (const listener of listeners) listener()
}

function handleChange(event) {
  const newPage = pageIn(window.location.hash)
  if (heldPage === newPage) heldPage = null
  else if (heldPage === null && unsavedKind()) {
    const oldPage = pageIn(event.oldURL)
    if (oldPage !== newPage) heldPage = oldPage
  }
  tellAll()
}

function subscribe(listener) {
  if (listeners.size === 0) window.addEventListener('hashchange', handleChange)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    window.removeEventListener('hashchange', handleChange)
    heldPage = null // the user signed out
  }
}

export function usePage() {
  return useSyncExternalStore(
    subscribe,
    () => heldPage ?? pageIn(window.location.hash),
  )
}

// True while the user must choose: leave the page, or stay on it.
export function useIsHeld() {
  return useSyncExternalStore(subscribe, () => heldPage !== null)
}

export function leaveHeldPage() {
  heldPage = null
  tellAll()
}

export function stayOnHeldPage() {
  openPage(heldPage)
}

export function openPage(name) {
  window.location.hash = `/${name}`
}

// Like openPage, but the Back button does not come back to the page before.
export function replacePage(name) {
  window.location.replace(`#/${name}`)
}
