import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createApproval,
  decideApproval,
  getApprovalHistory,
  getApprovals,
  getDocuments,
  SHOW_HISTORY,
  suggestFolder,
} from './api.js'
import { MAX_HISTORY, mergeHistory } from './mergeHistory.js'
import { useSharedCalls } from './useSharedCalls.js'

// Remembers the documents and the filing requests while the user is signed in,
// so the documents page and the approvals page show the same thing.
// Managers and admins (canDecide) also get all pending requests from the backend.
// The others only see the requests they made since they signed in, or, when there is a saved
// history (SHOW_HISTORY), all the ones in it.
export function useFiling({ username, canDecide }, onMustLogIn) {
  const [documents, setDocuments] = useState(null) // null = still loading
  const [loadFailed, setLoadFailed] = useState(false)
  // Document id -> { reply, requestId, working, error, refusal }
  // refusal: the backend said that there already is a pending request. It is
  // 'unknown' until we have that request, and then 'known'. For an employee it can
  // stay unknown: it can be a request of someone else.
  const [items, setItems] = useState({})
  // Approval id -> { id, document, folder, suggestion, byUser, requestedBy,
  // requestedAt, decision, working, error, lastChoice }
  // error is the name of a text.
  // lastChoice: what was sent last, so the error is about that.
  // isSaved: it was in the history. decidedHere: decided since signing in.
  const [requests, setRequests] = useState({})
  // 'loading', 'ready' or 'failed'. Only loaded when canDecide.
  const [requestsState, setRequestsState] = useState(
    canDecide ? 'loading' : 'ready',
  )
  // The same for the history. hasLoadedHistory stays true when a refresh fails.
  const [historyState, setHistoryState] = useState(
    SHOW_HISTORY ? 'loading' : 'ready',
  )
  const [hasLoadedHistory, setHasLoadedHistory] = useState(false)
  // False when the history is full: older requests can then be missing.
  const [isHistoryComplete, setIsHistoryComplete] = useState(false)
  const lastHistoryCall = useRef(0)
  const lastDocumentsCall = useRef(0)
  // The documents with an 'unknown' refusal, for the next list of requests.
  const refusedIds = useRef(new Set())
  // The requests with a decision on its way, so fast clicks send it only once.
  const decidingIds = useRef(new Set())
  // A reply after signing out must not start anything new.
  const isSignedIn = useRef(true)
  useEffect(() => {
    isSignedIn.current = true
    return () => {
      isSignedIn.current = false
    }
  }, [])
  const latestRequests = useRef(requests)
  useEffect(() => {
    latestRequests.current = requests
  }, [requests])

  // isQuiet: only a refresh. When it fails, the list we have stays.
  const load = useCallback(async (isQuiet = false) => {
    if (!isQuiet) setLoadFailed(false)
    const call = ++lastDocumentsCall.current
    try {
      const all = await getDocuments()
      // An older reply can come later, without the newest change.
      if (call === lastDocumentsCall.current) setDocuments(all)
    } catch (error) {
      if (error.mustLogIn) onMustLogIn()
      else if (!isQuiet) setLoadFailed(true)
    }
  }, [onMustLogIn])

  // The refusals of these documents are explained by the requests we have now.
  const markKnown = useCallback((documentIds) => {
    for (const id of documentIds) refusedIds.current.delete(id)
    setItems((current) =>
      Object.fromEntries(
        Object.entries(current).map(([id, item]) => [
          id,
          item.refusal && documentIds.includes(Number(id))
            ? { ...item, refusal: 'known' }
            : item,
        ]),
      ),
    )
  }, [])

  const takeHistory = useCallback((records) => {
    setRequests((current) => mergeHistory(current, records, canDecide))
    markKnown(
      records
        .filter((one) => one.status === 'pending')
        .map((one) => one.document_id),
    )
    setHasLoadedHistory(true)
    setIsHistoryComplete(records.length < MAX_HISTORY)
    setHistoryState('ready')
  }, [canDecide, markKnown])

  const loadHistory = useCallback(async () => {
    if (!SHOW_HISTORY) return
    const call = ++lastHistoryCall.current
    // Only the newest call counts, an older reply can come later.
    const isOld = () => !isSignedIn.current || call !== lastHistoryCall.current
    setHistoryState((current) => (current === 'failed' ? 'loading' : current))
    try {
      const records = await getApprovalHistory()
      if (isOld()) return
      takeHistory(records)
    } catch (error) {
      if (isOld()) return
      if (error.mustLogIn) onMustLogIn()
      else setHistoryState('failed')
    }
  }, [takeHistory, onMustLogIn])

  // pending: the reply of GET /approvals. known: the ids we had when we asked.
  const takePending = useCallback((pending, known) => {
    setRequests((current) => {
      // Requests made while we wait are not in the reply, so they must stay.
      const kept = Object.entries(current).filter(
        ([id, request]) => request.decision || !known.has(id),
      )
      const loaded = pending.map((one) => [
        one.approval_id,
        {
          ...current[one.approval_id],
          id: one.approval_id,
          document: { id: one.document_id, title: one.title },
          folder: one.folder,
          requestedBy: one.requested_by,
          requestedAt: one.requested_at,
        },
      ])
      return Object.fromEntries([...loaded, ...kept])
    })
    setRequestsState('ready')
  }, [])

  const loadPending = useCallback(async () => {
    if (!canDecide) return
    const refused = [...refusedIds.current]
    const known = new Set(Object.keys(latestRequests.current))
    setRequestsState((current) => (current === 'failed' ? 'loading' : current))
    try {
      takePending(await getApprovals(), known)
      // This list has every pending request. One that is not in it was decided.
      markKnown(refused)
    } catch (error) {
      if (error.mustLogIn) onMustLogIn()
      else setRequestsState('failed')
    }
  }, [canDecide, markKnown, takePending, onMustLogIn])

  // Two separate calls: the pending requests also work without the history.
  const loadRequests = useCallback(() => {
    loadPending()
    loadHistory()
  }, [loadPending, loadHistory])

  // For a page that opens, and for "Try again".
  const share = useSharedCalls()
  const openDocuments = useCallback(
    () => share('documents', load),
    [share, load],
  )
  const openRequests = useCallback(() => {
    share('pending', loadPending)
    share('history', loadHistory)
  }, [share, loadPending, loadHistory])

  function changeItem(id, changes) {
    setItems((current) => ({ ...current, [id]: { ...current[id], ...changes } }))
  }

  function changeRequest(id, changes) {
    setRequests((current) => ({
      ...current,
      [id]: { ...current[id], ...changes },
    }))
  }

  // Runs one backend action for a document, and handles waiting and errors.
  async function run(id, action) {
    changeItem(id, { working: true, error: null })
    try {
      const changes = await action()
      refusedIds.current.delete(id)
      changeItem(id, { refusal: null, ...changes, working: false })
    } catch (error) {
      if (!isSignedIn.current) return
      if (error.mustLogIn) onMustLogIn()
      else if (error.status === 409) {
        changeItem(id, { working: false })
        refuse(id)
      } else {
        const isWrongFolder = error.status === 400
        changeItem(id, {
          working: false,
          error: isWrongFolder ? 'folderNotInGuide' : 'somethingWrong',
        })
      }
    }
  }

  // The document already has a pending request. Load it, if we may see it.
  function refuse(id) {
    if (!isSignedIn.current) return
    refusedIds.current.add(id)
    changeItem(id, { refusal: 'unknown' })
    refresh()
  }

  // There can also be requests of others. One that still waits comes first.
  function requestFor(documentId) {
    const all = Object.values(requests).filter(
      (one) => one.document.id === documentId,
    )
    return all.find((one) => !one.decision) ?? all.at(-1)
  }

  // The backend has no pending request with this id (404), but it does not say
  // why. The newest lists do. Gives back what decide() gives back.
  async function findOutWhy(id) {
    const known = new Set(Object.keys(latestRequests.current))
    lastHistoryCall.current++ // an older reply does not count any more
    const replies = await Promise.allSettled([
      SHOW_HISTORY ? getApprovalHistory() : [],
      getApprovals(),
    ])
    if (!isSignedIn.current) return null
    if (replies.some(({ reason }) => reason?.mustLogIn)) {
      onMustLogIn()
      return null
    }
    const [records, pending] = replies.map(({ value }) => value)
    const isDecided = records?.some(
      (one) => one.approval_id === id && one.status !== 'pending',
    )
    // Without both lists we do not know it, so the request stays.
    if (!isDecided && !(records && pending)) {
      changeRequest(id, { working: false, error: 'somethingWrong' })
      return null
    }
    if (SHOW_HISTORY) takeHistory(records)
    if (isDecided) changeRequest(id, { working: false, error: null })
    if (pending) takePending(pending, known)
    if (isDecided) return 'alreadyDecided'
    if (pending.some((one) => one.approval_id === id)) {
      changeRequest(id, { working: false, error: 'requestGone' })
      return null
    }
    return 'requestGone'
  }

  // After a new request: the newest documents and numbers.
  function refresh() {
    if (!isSignedIn.current) return
    load(true)
    loadRequests()
  }

  // The state of one document, with its filing request if it has one.
  function itemOf(documentId) {
    const item = items[documentId] ?? {}
    let request = requests[item.requestId] ?? requestFor(documentId)
    // With the history there can be a newer one than the one sent from here.
    if (SHOW_HISTORY && request?.decision) request = requestFor(documentId)
    const approval = request ?? null
    const isWaiting = Boolean(approval) && !approval.decision
    // A pending request that we cannot show. It is newer than a decided one.
    const isBlocked = item.refusal === 'unknown' && !isWaiting
    return {
      ...item,
      approval: isBlocked ? null : approval,
      decision: isBlocked ? undefined : approval?.decision,
      isBlocked,
      isRefused: isBlocked || (Boolean(item.refusal) && isWaiting),
    }
  }

  // True while nobody has asked for a folder yet, or when it was rejected.
  function needsFiling(document) {
    const { approval, decision, isBlocked } = itemOf(document.id)
    return (
      document.status === 'unknown' &&
      !isBlocked &&
      (!approval || decision?.status === 'rejected')
    )
  }

  // True while the request of a document waits for a manager. An employee only
  // counts their own requests.
  function isPending(document) {
    const { approval, decision, isBlocked } = itemOf(document.id)
    const isWaiting = Boolean(approval) && !decision
    return (
      document.status === 'unknown' && (isWaiting || (canDecide && isBlocked))
    )
  }

  // All pending requests this user may see, or null when we do not know them all.
  // Managers and admins have a complete list. The others only have the history.
  const isCountKnown = canDecide
    ? requestsState === 'ready'
    : SHOW_HISTORY && historyState === 'ready' && isHistoryComplete
  const pendingCount = isCountKnown
    ? Object.values(requests).filter((one) => !one.decision).length
    : null

  // How many documents need filing, or null when we do not know it yet. A document
  // stays 'unknown' after its request, so this needs the requests too.
  const areRequestsKnown =
    requestsState === 'ready' && (!SHOW_HISTORY || hasLoadedHistory)
  const filingCount =
    documents && areRequestsKnown ? documents.filter(needsFiling).length : null

  return {
    documents,
    filingCount,
    pendingCount,
    needsFiling,
    isPending,
    // After an admin changed a document. The change is for all its versions, and
    // the reply has only one, so the list is loaded again too.
    replaceDocument(changed) {
      setDocuments((current) =>
        current.map((one) => (one.id === changed.id ? changed : one)),
      )
      load(true)
    },
    // After an upload was added or deleted.
    refreshDocuments: () => load(true),
    loadFailed,
    load: openDocuments,
    itemOf,
    requests,
    requestsState,
    loadRequests: openRequests,
    historyState,
    // False when there is no history, or when it could not be loaded.
    hasHistory:
      SHOW_HISTORY && (hasLoadedHistory || historyState === 'loading'),

    suggest: (document) =>
      run(document.id, async () => {
        const reply = await suggestFolder(document.id)
        if (reply.warnings.includes('already_pending')) {
          const error = new Error('There already is a pending request')
          error.status = 409 // the same as what POST /approvals says
          throw error
        }
        if (!reply.suggestion) return { reply }
        const id = reply.approval_id
        changeRequest(id, {
          id,
          document,
          folder: reply.suggestion.folder,
          suggestion: reply.suggestion,
        })
        refresh()
        return { reply, requestId: id }
      }),

    // For a document with no safe suggestion.
    sendForApproval: (document, folder) =>
      run(document.id, async () => {
        const { approval_id: id } = await createApproval(document.id, folder)
        changeRequest(id, { id, document, folder, byUser: true })
        refresh()
        return { requestId: id }
      }),

    // choice: {} approves, { folder } changes to that folder, and
    // { reject: true, reason } rejects. Gives back 'saved', 'alreadyDecided' (by
    // someone else), 'requestGone', or null when the request did not change.
    async decide(id, choice) {
      if (decidingIds.current.has(id)) return null
      decidingIds.current.add(id)
      changeRequest(id, { working: true, error: null, lastChoice: choice })
      try {
        const decision = await decideApproval(id, choice)
        if (!isSignedIn.current) return null
        // The backend does not send the reason, the user and the time back. The
        // history has them, and replaces these when it is loaded.
        changeRequest(id, {
          decision: {
            ...decision,
            reason: choice.reason,
            by: username,
            at: new Date().toISOString(),
          },
          decidedHere: true,
          working: false,
        })
        loadHistory()
        return 'saved'
      } catch (error) {
        if (!isSignedIn.current) return null
        if (error.status === 404) return await findOutWhy(id)
        if (error.mustLogIn) onMustLogIn()
        else {
          const names = { 403: 'mayNotDecide' }
          if (!choice.reject) names[400] = 'folderNotInGuide'
          changeRequest(id, {
            working: false,
            error: names[error.status] ?? 'somethingWrong',
          })
        }
        return null
      } finally {
        decidingIds.current.delete(id)
      }
    },
  }
}
