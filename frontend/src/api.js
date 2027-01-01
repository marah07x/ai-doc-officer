// All calls to the backend live in this file. The details are in API.md.
import * as fake from './fakeBackend.js'
import * as fakeChats from './fakeChats.js'

// "npm run dev" and "npm run build" use the real backend.
// "npm run dev:fake" uses fake data, to look at the screen without a backend.
export const USE_FAKE_DATA = import.meta.env.MODE === 'fake'

// Resetting a password is not in the backend yet. While this is null, there is
// no link to it. To turn it on, set both functions. They must only succeed
// after the backend has really answered:
// { request: async (email) => {}, reset: async (code, newPassword) => {} }
export const passwordRecovery = null

// The tour for the very first login. The backend must first be able to say
// "this account has never logged in before" and remember that the tour was
// shown. Until then the tour never opens.
export const TOUR_IS_READY = false

// The departments, and the admin pages Employees and Departments. When this is
// false, the real screen shows nothing about them. Fake data always shows them.
const DEPARTMENTS_ARE_READY = true
export const SHOW_DEPARTMENTS = USE_FAKE_DATA || DEPARTMENTS_ARE_READY

// The admin page Upload, and deleting that upload. It needs the departments too.
// Fake data always shows it.
const UPLOAD_IS_READY = true
export const SHOW_UPLOAD = USE_FAKE_DATA || UPLOAD_IS_READY

// The saved history of the filing requests. When this is false, the real screen
// never asks for it. Fake data always shows it.
const HISTORY_IS_READY = true
export const SHOW_HISTORY = USE_FAKE_DATA || HISTORY_IS_READY

// The role_id of a manager in GET /me. The backend's db/seed.sql adds this role
// first. It only chooses what the screen shows: the backend itself decides who
// may approve.
const MANAGER_ROLE_ID = 1

// The token from the last login. It is only kept in memory,
// so refreshing the browser page also logs the user out.
let token = ''

// Every real backend call goes through here.
// body is sent as JSON. A FormData (an upload) is sent as it is: the browser then
// sets the Content-Type itself, because only the browser knows its boundary.
// A reply without a body (204) gives back null.
// With replyIsFile, the reply is { blob, name }: a file and its name, or ''.
async function callBackend(method, path, body, replyIsFile = false) {
  const sentToken = token
  const headers = {}
  if (sentToken) {
    headers.Authorization = `Bearer ${sentToken}`
  }
  const isForm = body instanceof FormData
  if (body && !isForm) {
    headers['Content-Type'] = 'application/json'
  }

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: isForm || !body ? body : JSON.stringify(body),
  })

  if (!response.ok) {
    const error = new Error(`The backend returned ${response.status}`)
    error.status = response.status
    error.detail = await readDetail(response)
    // True when the backend no longer accepts the token of the current user.
    // (A late reply to a user who already logged out does not count.)
    error.mustLogIn =
      response.status === 401 && sentToken !== '' && sentToken === token
    throw error
  }
  if (response.status === 204) return null
  if (!replyIsFile) return response.json()
  const header = response.headers.get('Content-Disposition') ?? ''
  return { blob: await response.blob(), name: readFileName(header) }
}

// Why the backend refused, in its own English words, or ''. Only to tell two errors
// with the same number apart. It is never shown: the user gets a text of ours.
async function readDetail(response) {
  try {
    const { detail } = await response.json()
    return typeof detail === 'string' ? detail : ''
  } catch {
    return ''
  }
}

// The backend writes a name as filename="a.pdf", or as filename*=utf-8''a%20b.pdf
// when it has spaces or Arabic letters.
function readFileName(header) {
  const encoded = header.match(/filename\*=utf-8''([^;]+)/i)
  if (encoded) return decodeURIComponent(encoded[1])
  return header.match(/filename="([^"]+)"/i)?.[1] ?? ''
}

// The department part of GET /me. department is null for a user without one.
function readAccess(me) {
  if (!SHOW_DEPARTMENTS) return { isAdmin: false, department: null }
  return { isAdmin: me.is_admin === true, department: me.department ?? null }
}

// Managers and admins may decide about filing requests. This does not depend on
// the departments. Like above, it only chooses what the screen shows.
function mayDecide(isManager, me) {
  return isManager || me.is_admin === true
}

// Saves the token. Returns { username, canDecide, isAdmin, department,
// isFirstLogin, canAddFiles }.
// isAdmin is about the departments, so it is false while they are hidden.
// canAddFiles: a file with a question. Only managers, and only with fake data: the
// backend cannot take it with /ask, so with the real backend it is always false.
export async function login(username, password) {
  logout() // never send an old token with a new login
  let reply
  try {
    reply = USE_FAKE_DATA
      ? fake.login(username, password)
      : await callBackend('POST', '/login', { username, password })
  } catch (error) {
    error.wrongLogin = error.status === 401
    throw error
  }
  if (!reply.token) {
    throw new Error('The login reply has no token')
  }
  token = reply.token
  if (USE_FAKE_DATA) {
    const isManager = fake.isManager(token)
    const me = fake.getMe(token)
    return {
      username,
      canDecide: mayDecide(isManager, me),
      ...readAccess(me),
      isFirstLogin: false,
      canAddFiles: isManager,
    }
  }

  try {
    const me = await callBackend('GET', '/me')
    return {
      username: me.username,
      canDecide: mayDecide(me.role_id === MANAGER_ROLE_ID, me),
      ...readAccess(me),
      isFirstLogin: TOUR_IS_READY && me.first_login === true,
      canAddFiles: false,
    }
  } catch (error) {
    token = ''
    throw error
  }
}

export function logout() {
  token = ''
}

// Called as soon as the tour opens, so that it never opens a second time.
export async function saveTourSeen() {
  return callBackend('POST', '/me/tour-seen')
}

// exampleName is only used with fake data. The real backend never sees it.
// conversationId is the conversation to add this to. null = start a new one.
// The backend saves the question and the answer. The reply has the
// conversation_id, which is null when nothing was saved.
// file is only used with fake data, see canAddFiles above.
export async function askQuestion(
  question,
  exampleName,
  conversationId,
  file,
) {
  if (USE_FAKE_DATA) {
    const askToken = token
    if (file) await fakeChats.addFile(askToken, file)
    const reply = await fake.askQuestion(exampleName, askToken)
    return fakeChats.saveAnswer(askToken, question, reply, conversationId)
  }
  const body = { question }
  if (conversationId !== null) body.conversation_id = conversationId
  return callBackend('POST', '/ask', body)
}

export async function getDocuments() {
  if (USE_FAKE_DATA) return fake.getDocuments(token)
  return callBackend('GET', '/documents')
}

// Only for admins. changes: { department_id, is_shared }, and only what changed.
// department_id is null for no department. Returns the document, but the change is
// for all versions of it. 404: no such document. 422: no such department.
export async function updateDocument(documentId, changes) {
  if (USE_FAKE_DATA) return fake.updateDocument(documentId, changes, token)
  return callBackend('PATCH', `/documents/${documentId}`, changes)
}

// Only for admins. A list of { id, username, role, department }.
export async function getUsers() {
  if (USE_FAKE_DATA) return fake.getUsers(token)
  return callBackend('GET', '/users')
}

// Only for admins. departmentId is null for no department. Returns the user.
// 404: no such user. 422: no such department.
export async function updateUser(userId, departmentId) {
  const change = { department_id: departmentId }
  if (USE_FAKE_DATA) return fake.updateUser(userId, change, token)
  return callBackend('PATCH', `/users/${userId}`, change)
}

// Only for admins. upload: { file, title, department_id, is_shared, status }.
// status is 'draft' or 'approved'. Returns the document, after the backend has also
// read the file. That can take long. 413: too large. 415: not a PDF or .docx.
// 422: a problem with the file, the title or the department.
export async function uploadDocument(upload) {
  if (USE_FAKE_DATA) return fake.uploadDocument(upload, token)
  const form = new FormData()
  for (const [name, value] of Object.entries(upload)) {
    if (value !== null) form.append(name, value) // no department is left out
  }
  return callBackend('POST', '/documents', form)
}

// Only for admins, and only for an upload. 409: not an upload, or it has a filing
// request. 404: no such document.
export async function deleteDocument(documentId) {
  if (USE_FAKE_DATA) return fake.deleteDocument(documentId, token)
  return callBackend('DELETE', `/documents/${documentId}`)
}

// A list of { id, name_en, name_ar }. name_ar can be null.
export async function getDepartments() {
  if (USE_FAKE_DATA) return fake.getDepartments(token)
  return callBackend('GET', '/departments')
}

// names: { name_en, name_ar }, and name_ar can be left out. Returns the department.
// Only for admins, like the two below. 409: the name exists. 422: a wrong name.
export async function createDepartment(names) {
  if (USE_FAKE_DATA) return fake.createDepartment(names, token)
  return callBackend('POST', '/departments', names)
}

// Send only the names that changed. An Arabic name cannot be removed.
export async function updateDepartment(departmentId, names) {
  if (USE_FAKE_DATA) return fake.updateDepartment(departmentId, names, token)
  return callBackend('PATCH', `/departments/${departmentId}`, names)
}

// 409: it still has employees or documents.
export async function deleteDepartment(departmentId) {
  if (USE_FAKE_DATA) return fake.deleteDepartment(departmentId, token)
  return callBackend('DELETE', `/departments/${departmentId}`)
}

// With the warning "already_pending" there is no suggestion: someone already
// asked for a folder, maybe another user.
export async function suggestFolder(documentId) {
  if (USE_FAKE_DATA) return fake.suggestFolder(documentId, token)
  return callBackend('POST', `/documents/${documentId}/suggest-folder`)
}

// Asks for a decision about a folder the user picked.
// 409: the document already has a pending request. 400: not in the filing guide.
export async function createApproval(documentId, folder) {
  if (USE_FAKE_DATA) return fake.createApproval(documentId, folder, token)
  return callBackend('POST', '/approvals', {
    document_id: documentId,
    suggested_folder: folder,
  })
}

// All requests that still wait for a decision, for the documents this user can
// read. Only for managers and admins.
export async function getApprovals() {
  if (USE_FAKE_DATA) return fake.getApprovals(token)
  return callBackend('GET', '/approvals')
}

// The newest 50 requests, pending and decided ones together. An older pending one
// can be missing. An employee only gets their own. Only used when SHOW_HISTORY is
// true.
export async function getApprovalHistory() {
  if (USE_FAKE_DATA) return fake.getApprovalHistory(token)
  return callBackend('GET', '/approvals/history')
}

// choice: {} approves the requested folder, { folder } changes to that folder,
// and { reject: true, reason } rejects. The reason can be left out.
// 400: the folder is not in the filing guide.
export async function decideApproval(approvalId, choice) {
  if (USE_FAKE_DATA) return fake.decideApproval(approvalId, choice, token)
  return callBackend('POST', `/approvals/${approvalId}/decide`, choice)
}

// exampleName is only used with fake data. The real backend never sees it.
export async function getFollowUp(exampleName) {
  if (USE_FAKE_DATA) return fake.getFollowUp(exampleName)
  return callBackend('GET', '/follow-up')
}

// The chat history. Every user only gets their own conversations.

export async function getConversations() {
  if (USE_FAKE_DATA) return fakeChats.getConversations(token)
  return callBackend('GET', '/conversations')
}

export async function getConversation(conversationId) {
  if (USE_FAKE_DATA) return fakeChats.getConversation(token, conversationId)
  return callBackend('GET', `/conversations/${conversationId}`)
}

export async function searchConversations(words) {
  if (USE_FAKE_DATA) return fakeChats.searchConversations(token, words)
  return callBackend(
    'GET',
    `/conversations/search?q=${encodeURIComponent(words)}`,
  )
}

export async function deleteConversation(conversationId) {
  if (USE_FAKE_DATA) return fakeChats.deleteConversation(token, conversationId)
  return callBackend('DELETE', `/conversations/${conversationId}`)
}

// Returns the original file as { blob, name }. The name can be ''.
// title is only used with fake data. The real backend never sees it.
export async function getDocumentFile(documentId, title) {
  if (USE_FAKE_DATA) return fakeChats.getDocumentFile(token, documentId, title)
  return callBackend('GET', `/documents/${documentId}/file`, undefined, true)
}
