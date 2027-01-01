// Pretends to be the backend. Only used when USE_FAKE_DATA is true.
import {
  fakeDepartments,
  fakeDocumentRows,
  fakeExamples,
  fakeFollowUps,
  fakeSuggestions,
  fakeUsers,
} from './fakeData.js'
import { folders } from './filingGuide.js'
import { textDirection } from './textDirection.js'

// All documents. An admin can change them, and the changes stay until the page
// is refreshed. Made at the first use, like the requests below.
let documents = null

function documentsNow() {
  documents ??= fakeDocumentRows.map(([id, title, status, department_id]) => ({
    id,
    title,
    status,
    department_id,
    is_shared: department_id === null,
  }))
  return documents
}

function userOf(token) {
  return fakeUsers.find((one) => `fake-token-${one.username}` === token)
}

function departmentWith(id) {
  return fakeDepartments.find((one) => one.id === id) ?? null
}

// The rules: an admin sees everything. Everyone else, managers too, sees the
// shared documents and the ones of their own department.
function maySee(user, document) {
  if (user.role === 'admin' || document.is_shared) return true
  return (
    document.department_id !== null &&
    document.department_id === user.department_id
  )
}

export function canSee(token, documentId) {
  const document = documentsNow().find((one) => one.id === documentId)
  return Boolean(document) && maySee(userOf(token), document)
}

// null for a shared document.
export function departmentOfDocument(documentId) {
  const document = documentsNow().find((one) => one.id === documentId)
  return departmentWith(document?.department_id)
}

// All filing requests, also the decided ones: approval id -> request. Like in a
// database, they stay when the user signs out. Some are there from the start,
// made at the first use so that the real app does not contain them.
const approvals = new Map()
let nextApprovalId = 1

function requestsNow() {
  if (nextApprovalId === 1) {
    const decided = [
      [10, '/HR/Staff', 'huda', 9, { status: 'approved' }],
      [74, '/Training/Reports', 'sami', 8, { status: 'approved' }],
      [61, '/Finance/Budgets', 'fadi', 7, { folder: '/Management/Decisions' }],
      [
        73,
        '/Quality/Policies',
        'huda',
        6,
        { status: 'rejected', reason: 'This belongs to Human Resources.' },
      ],
    ]
    for (const [documentId, folder, username, daysAgo, decision] of decided) {
      const id = addRequest(documentId, folder, username, daysAgo)
      saveDecision(id, 'mona', decision, daysAgo - 1)
    }
    addRequest(202, '/Quality/Minutes', 'huda', 2)
    addRequest(204, '/Management/Decisions', 'sami', 1)
  }
  return approvals
}

function addRequest(documentId, folder, username, daysAgo = 0) {
  const id = nextApprovalId++
  const { title } = documentsNow().find((one) => one.id === documentId)
  approvals.set(id, {
    approval_id: id,
    document_id: documentId,
    title,
    folder,
    status: 'pending',
    requested_by: username,
    requested_at: timeBefore(daysAgo),
    final_folder: null,
    decided_by: null,
    decided_at: null,
    reason: null,
  })
  return id
}

function timeBefore(daysAgo) {
  return new Date(Date.now() - daysAgo * 86400000).toISOString()
}

// decision: { status, folder, reason }. With a folder, it was changed.
function saveDecision(id, username, { status, folder, reason }, daysAgo = 0) {
  const request = approvals.get(id)
  const isRejected = status === 'rejected'
  Object.assign(request, {
    status: folder ? 'overridden' : status,
    final_folder: isRejected ? null : (folder ?? request.folder),
    decided_by: username,
    decided_at: timeBefore(daysAgo),
    reason: reason ?? null,
  })
  return request
}

// A document can only have one pending request.
function pendingRequestOf(documentId) {
  return [...requestsNow().values()].find(
    (one) => one.document_id === documentId && one.status === 'pending',
  )
}

// Only mona is a manager.
export function isManager(token) {
  return userOf(token)?.role === 'manager'
}

// An admin decides about filing requests like a manager.
function canDecide(token) {
  return isManager(token) || userOf(token)?.role === 'admin'
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

export function backendError(status, detail = '') {
  const error = new Error(`The fake backend returned ${status}`)
  error.status = status
  error.detail = detail
  return error
}

// Any password that is not empty works for the test users.
export function login(username, password) {
  if (!fakeUsers.some((one) => one.username === username) || !password) {
    throw backendError(401)
  }
  return { token: `fake-token-${username}` }
}

export function getMe(token) {
  const { id, username, role, department_id } = userOf(token)
  return {
    id,
    username,
    role,
    is_admin: role === 'admin',
    department: departmentWith(department_id),
  }
}

// An answer from a document that this user may not see is never given, not even
// a part of it. It is then the same as when nothing was found.
export async function askQuestion(exampleName, token) {
  await wait(1000) // so you can see the waiting text
  const { question, response } = fakeExamples[exampleName]
  if (response.citations.every((one) => canSee(token, one.document_id))) {
    return response
  }
  const nothing = fakeExamples.notFound.response
  return textDirection(question) === 'rtl'
    ? { ...nothing, answer: 'لم يتم العثور على إجابة في المستندات.' }
    : nothing
}

function documentReply({ id, title, status, department_id, is_shared }) {
  return {
    id,
    title,
    status,
    department: departmentWith(department_id),
    is_shared,
  }
}

export async function getDocuments(token) {
  await wait(300)
  const user = userOf(token)
  return documentsNow()
    .filter((one) => maySee(user, one))
    .map(documentReply)
}

export async function updateDocument(documentId, changes, token) {
  await wait(300)
  needAdmin(token)
  const document = documentsNow().find((one) => one.id === documentId)
  if (!document) throw backendError(404)
  // The department and "shared" do not depend on each other.
  const { department_id = null } = changes
  if (department_id !== null && !departmentWith(department_id)) {
    throw backendError(422)
  }
  Object.assign(document, changes)
  return documentReply(document)
}

// The documents that were added with uploadDocument. Only these can be deleted.
const uploadedIds = new Set()

// Like the real one, it takes some time and then gives the document.
export async function uploadDocument(upload, token) {
  await wait(2500)
  needAdmin(token)
  const { file, title, department_id, is_shared, status } = upload
  if (!/\.(pdf|docx)$/i.test(file.name)) throw backendError(415)
  if (file.size > 20 * 1024 * 1024) throw backendError(413)
  if (file.size === 0) {
    throw backendError(422, 'The file could not be read')
  }
  if (department_id !== null && !departmentWith(department_id)) {
    throw backendError(422, 'No such department')
  }
  const id = Math.max(...documentsNow().map((one) => one.id)) + 1
  const document = { id, title, status, department_id, is_shared }
  documentsNow().push(document)
  uploadedIds.add(id)
  return documentReply(document)
}

export async function deleteDocument(documentId, token) {
  await wait(300)
  needAdmin(token)
  const index = documentsNow().findIndex((one) => one.id === documentId)
  if (index === -1) throw backendError(404)
  if (!uploadedIds.has(documentId)) throw backendError(409)
  documentsNow().splice(index, 1)
  return null
}

function needAdmin(token) {
  if (userOf(token).role !== 'admin') throw backendError(403)
}

// The real backend also gives the departments to someone who is not an admin.
export async function getDepartments() {
  await wait(200)
  return fakeDepartments
    .map((one) => ({ ...one }))
    .toSorted((a, b) => a.name_en.localeCompare(b.name_en))
}

// Two departments cannot have the same English name. Capitals do not matter.
function checkName(name, ownId) {
  const isTaken = fakeDepartments.some(
    (one) =>
      one.id !== ownId && one.name_en.toLowerCase() === name.toLowerCase(),
  )
  if (isTaken) throw backendError(409)
}

export async function createDepartment({ name_en, name_ar = null }, token) {
  await wait(300)
  needAdmin(token)
  checkName(name_en)
  const id = Math.max(0, ...fakeDepartments.map((one) => one.id)) + 1
  const department = { id, name_en, name_ar }
  fakeDepartments.push(department)
  return { ...department }
}

export async function updateDepartment(departmentId, names, token) {
  await wait(300)
  needAdmin(token)
  const department = departmentWith(departmentId)
  if (!department) throw backendError(404)
  if (names.name_en) checkName(names.name_en, departmentId)
  Object.assign(department, names)
  return { ...department }
}

export async function deleteDepartment(departmentId, token) {
  await wait(300)
  needAdmin(token)
  const index = fakeDepartments.findIndex((one) => one.id === departmentId)
  if (index === -1) throw backendError(404)
  const isUsed = [...fakeUsers, ...documentsNow()].some(
    (one) => one.department_id === departmentId,
  )
  if (isUsed) throw backendError(409)
  fakeDepartments.splice(index, 1)
  return null
}

// The role "employee" here is "staff" in the real backend. There, being an admin
// is not a role, and the list does not say who is one.
function userReply({ id, username, role, department_id }) {
  return {
    id,
    username,
    role: role === 'manager' ? 'manager' : 'staff',
    is_admin: role === 'admin',
    department: departmentWith(department_id),
  }
}

export async function getUsers(token) {
  await wait(300)
  needAdmin(token)
  return fakeUsers
    .toSorted((a, b) => a.username.localeCompare(b.username))
    .map(userReply)
}

export async function updateUser(userId, { department_id }, token) {
  await wait(300)
  needAdmin(token)
  const user = fakeUsers.find((one) => one.id === userId)
  if (!user) throw backendError(404)
  if (department_id !== null && !departmentWith(department_id)) {
    throw backendError(422)
  }
  user.department_id = department_id
  return userReply(user)
}

export async function suggestFolder(documentId, token) {
  await wait(500)
  if (!canSee(token, documentId)) throw backendError(404)
  const pending = pendingRequestOf(documentId)
  if (pending) {
    return {
      suggestion: null,
      approval_id: pending.approval_id,
      status: 'pending',
      warnings: ['already_pending'],
    }
  }
  const reply = fakeSuggestions[documentId]
  if (!reply.suggestion) {
    return reply
  }
  const id = addRequest(
    documentId,
    reply.suggestion.folder,
    userOf(token).username,
  )
  return { ...reply, approval_id: id, status: 'pending' }
}

export async function createApproval(documentId, folder, token) {
  await wait(300)
  if (!canSee(token, documentId)) throw backendError(404)
  if (!folders.includes(folder)) throw backendError(400)
  if (pendingRequestOf(documentId)) throw backendError(409)
  const id = addRequest(documentId, folder, userOf(token).username)
  return { approval_id: id, status: 'pending' }
}

export async function getApprovals(token) {
  await wait(300)
  if (!canDecide(token)) throw backendError(403)
  return [...requestsNow().values()]
    .filter((one) => one.status === 'pending' && canSee(token, one.document_id))
    .map((one) => ({
      approval_id: one.approval_id,
      document_id: one.document_id,
      title: one.title,
      folder: one.folder,
      status: one.status,
      requested_by: one.requested_by,
      requested_at: one.requested_at,
    }))
}

// An employee gets their own requests, a manager and an admin those of everyone.
// Nobody gets a document they may not read now. The newest request comes first.
export async function getApprovalHistory(token) {
  await wait(300)
  const user = userOf(token)
  return [...requestsNow().values()]
    .filter(
      (one) =>
        canSee(token, one.document_id) &&
        (user.role !== 'employee' || one.requested_by === user.username),
    )
    .sort((a, b) => b.requested_at.localeCompare(a.requested_at))
    .slice(0, 50)
    .map(({ folder, ...one }) => ({ ...one, suggested_folder: folder }))
}

export async function decideApproval(approvalId, choice, token) {
  await wait(300)
  if (!canDecide(token)) throw backendError(403)
  const request = requestsNow().get(approvalId)
  if (request?.status !== 'pending') throw backendError(404)
  if (!canSee(token, request.document_id)) throw backendError(404)
  if (choice.folder && !folders.includes(choice.folder)) throw backendError(400)
  const { status, final_folder } = saveDecision(
    approvalId,
    userOf(token).username,
    { ...choice, status: choice.reject ? 'rejected' : 'approved' },
  )
  return { status, folder: final_folder, write: 'simulated, no file changed' }
}

// The days are counted from today, like in the real backend.
function countDays(letter) {
  if (letter.days_waiting === null) return letter
  const [year, month, day] = letter.date.split('-')
  const start = new Date(year, month - 1, day)
  const today = new Date().setHours(0, 0, 0, 0)
  // Rounded, because a day with a clock change is not exactly 24 hours.
  return { ...letter, days_waiting: Math.round((today - start) / 86400000) }
}

export async function getFollowUp(exampleName) {
  await wait(500)
  const reply = fakeFollowUps[exampleName].response
  return { ...reply, needs_follow_up: reply.needs_follow_up.map(countDays) }
}
