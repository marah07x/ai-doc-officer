// The history has at most this many requests (see API.md).
export const MAX_HISTORY = 50

// Puts the saved history into the requests we already have. Both are stored by
// approval id, so a request is never there twice.
// requests: see useFiling. records: the reply of GET /approvals/history.
// canDecide: this user gets the pending requests from GET /approvals, so the
// pending ones in the history are not added.
export function mergeHistory(requests, records, canDecide) {
  const ids = new Set(records.map((one) => String(one.approval_id)))

  // A saved request that is no longer in the history goes away: this user may
  // not read its document any more. A new one that the reply does not know yet
  // stays, and so does a pending one when the history is full.
  function staysWithoutRecord(one) {
    if (!one.isSaved || one.decidedHere) return true
    return !one.decision && (canDecide || records.length >= MAX_HISTORY)
  }

  const merged = Object.fromEntries(
    Object.entries(requests).filter(
      ([id, one]) => ids.has(id) || staysWithoutRecord(one),
    ),
  )

  for (const record of records) {
    const id = record.approval_id
    const known = merged[id]
    const isPending = record.status === 'pending'
    if (isPending && canDecide && !known) continue
    merged[id] = {
      ...known,
      id,
      document: { id: record.document_id, title: record.title },
      folder: record.suggested_folder,
      requestedBy: record.requested_by,
      requestedAt: record.requested_at,
      isSaved: true,
      // A late reply can still say "pending". A decision we know stays.
      decision: isPending
        ? known?.decision
        : {
            status: record.status,
            folder: record.final_folder,
            reason: record.reason,
            by: record.decided_by,
            at: record.decided_at,
          },
    }
  }
  return merged
}
