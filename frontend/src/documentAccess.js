// Who sees a document, as AccessFields uses it. The department and "shared" do not
// depend on each other: a document can have both, one, or none.
export function accessOf(document) {
  return {
    department: String(document.department?.id ?? ''),
    isShared: document.is_shared,
  }
}

// What to send to the backend: only what changed.
export function accessChanges(document, access) {
  const saved = accessOf(document)
  const changes = {}
  if (access.department !== saved.department) {
    changes.department_id =
      access.department === '' ? null : Number(access.department)
  }
  if (access.isShared !== saved.isShared) changes.is_shared = access.isShared
  return changes
}
