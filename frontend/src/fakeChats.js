// Pretends to be the chat history and the original files of the backend.
// The shapes are the ones in API.md.
// Only used when USE_FAKE_DATA is true.
import { createConversationStore } from './conversationStore.js'
import {
  backendError,
  canSee,
  departmentOfDocument,
  isManager,
} from './fakeBackend.js'
import { fakeExamples } from './fakeData.js'

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

// Document id -> where the document comes from. All others: Shared folders.
const diwanDocuments = [39, 40]

// The reply as this user may see it now, or null when they may not see one of
// its documents. The backend sends three more things with every citation.
function replyFor(token, reply) {
  const sees = (one) => canSee(token, one.document_id)
  if (!reply || !reply.citations.every(sees)) return null
  return {
    ...reply,
    other_versions: reply.other_versions.filter(sees),
    citations: reply.citations.map((citation) => ({
      version_label: null,
      ...citation,
      department: departmentOfDocument(citation.document_id),
      source: diwanDocuments.includes(citation.document_id)
        ? 'DIWAN'
        : 'Shared folders',
    })),
  }
}

const budgetExample = {
  question: 'What is the training budget for 2027?',
  response: {
    answer: 'The training budget for 2027 is 84,000 JOD [1].',
    found: true,
    citations: [
      {
        number: 1,
        document_id: 60,
        title: 'Training Budget 2027',
        status: 'approved',
        version: 1,
        date: '2026-11-30',
        page: 1,
        passage: 'The total training budget for 2027 is 84,000 JOD...',
      },
    ],
    conflict: false,
    other_versions: [],
    warnings: [],
  },
}

// This user may no longer see the documents, so the backend sends no reply.
const noAccessExample = {
  question: 'Who is on the interview committee?',
  response: null,
}

const {
  normal,
  arabic,
  password,
  formatted,
  sixSources,
  longAnswer,
  disagree,
  poorScan,
  notFound: nothing,
} = fakeExamples

// Each row: username, how many days ago, and the questions.
const savedRows = [
  ['sami', 0, [normal, password]],
  ['sami', 0, [arabic]],
  ['sami', 1, [sixSources]],
  ['sami', 3, [formatted]],
  ['sami', 5, [poorScan]],
  ['sami', 9, [nothing]],
  ['sami', 16, [noAccessExample, password]],
  ['mona', 0, [disagree, normal]],
  ['mona', 2, [arabic]],
  ['fadi', 1, [budgetExample]],
  ['huda', 4, [arabic, password]],
  ['lina', 1, [password]],
  ['admin', 0, [longAnswer]],
  ['admin', 2, [disagree]],
]

// All saved conversations of all users, like the table in a database.
// Made at the first use, so that the real app does not contain any of this.
let store = null

function saved() {
  if (store) return store
  store = createConversationStore(replyFor)
  savedRows.forEach(([username, daysAgo, examples], index) => {
    // The first rows are the newest, so each row is a few minutes older.
    const time = Date.now() - daysAgo * 86400000 - (index + 1) * 60000
    const date = new Date(time).toISOString()
    const messages = examples.map((example) => ({
      question: example.question,
      asked_at: date,
      reply: example.response,
    }))
    store.add(`fake-token-${username}`, date, messages)
  })
  return store
}

// The backend cannot do this yet. Pretends to take one PDF or Word file. The file never leaves the browser, and
// the fake answer does not use it.
export async function addFile(token, file) {
  await wait(300)
  let status = 0
  if (!isManager(token)) status = 403
  else if (file.size > 20 * 1024 * 1024) status = 413
  else if (!/\.(pdf|docx?)$/i.test(file.name)) status = 415
  if (status) {
    const error = new Error(`The fake backend returned ${status}`)
    error.status = status
    throw error
  }
}

export function saveAnswer(token, question, reply, conversationId) {
  return saved().save(token, question, reply, conversationId)
}

export async function getConversations(token) {
  await wait(200)
  return saved().list(token)
}

export async function getConversation(token, id) {
  await wait(250)
  return saved().get(token, id)
}

export async function searchConversations(token, words) {
  await wait(300)
  return saved().search(token, words)
}

export async function deleteConversation(token, id) {
  await wait(200)
  return saved().remove(token, id)
}

// These are Word files, like most of CAVT's own documents.
const wordDocuments = [110, 111]
const wordFile =
  'UEsDBBQAAAAIAAAAnl15bjPX6AAAAK0BAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbH1QyU' +
  '7DMBD9FWuuKHHggBCK0wPLETiUDxjZk8SqN3nc0v49Tlt6QIXjzFv1+tXeO7GjzDYGBbdt' +
  'B4KCjsaGScHn+rV5AMEFg0EXAyk4EMNq6NeHRCyqNrCCuZT0KCXrmTxyGxOFiowxeyz1zJ' +
  'NMqDc4kbzrunupYygUSlMWDxj6Zxpx64p42df3qUcmxyCeTsQlSwGm5KzGUnG5C+ZXSnNO' +
  'aKvyyOHZJr6pBJBXExbk74Cz7r0Ok60h8YG5vKGvLPkVs5Em6q2vyvZ/mys94zhaTRf94p' +
  'Zy1MRcF/euvSAebfjpL49zD99QSwMEFAAAAAgAAACeXZv9N+qtAAAAKQEAAAsAAABfcmVs' +
  'cy8ucmVsc43POw7CMAwG4KtE3mlaBoRQ0y4IqSsqB7ASN61oHkrCo7cnAwNFDIy2f3+W6/' +
  'ZpZnanECdnBVRFCYysdGqyWsClP232wGJCq3B2lgQsFKFt6jPNmPJKHCcfWTZsFDCm5A+c' +
  'RzmSwVg4TzZPBhcMplwGzT3KK2ri27Lc8fBpwNpknRIQOlUB6xdP/9huGCZJRydvhmz6ce' +
  'IrkWUMmpKAhwuKq3e7yCzwpuarF5sXUEsDBBQAAAAIAAAAnl3+N+9PvQAAAAIBAAARAAAA' +
  'd29yZC9kb2N1bWVudC54bWxFjsFqwzAMhl9F+N443WGMkKT0kMDYji09e7GWGGLJWN6yvv' +
  '3sltLLJ8SPPv3t4c+v8ItRHFOn9lWtAGli62ju1Pk07t4USDJkzcqEnbqiqEPfbo3l6ccj' +
  'JcgCkmbr1JJSaLSWaUFvpOKAlLNvjt6kvMZZbxxtiDyhSPb7Vb/U9av2xpEqyi+21zJDQS' +
  'xI/Xj8GGB8/xwqOC1O7l0EHEEWQ1oQOLrZkVnhku3wqFW1upwXxhvDjfcX+lm//wdQSwEC' +
  'FAAUAAAACAAAAJ5deW4z1+gAAACtAQAAEwAAAAAAAAAAAAAAgAEAAAAAW0NvbnRlbnRfVH' +
  'lwZXNdLnhtbFBLAQIUABQAAAAIAAAAnl2b/TfqrQAAACkBAAALAAAAAAAAAAAAAACAARkB' +
  'AABfcmVscy8ucmVsc1BLAQIUABQAAAAIAAAAnl3+N+9PvQAAAAIBAAARAAAAAAAAAAAAAA' +
  'CAAe8BAAB3b3JkL2RvY3VtZW50LnhtbFBLBQYAAAAAAwADALkAAADbAgAAAAA='

export async function getDocumentFile(token, documentId, title) {
  await wait(400)
  if (!canSee(token, documentId)) throw backendError(404)
  if (!wordDocuments.includes(documentId)) {
    return { blob: makePdf(documentId, title), name: `${title}.pdf` }
  }
  const bytes = Uint8Array.from(atob(wordFile), (letter) =>
    letter.charCodeAt(0),
  )
  // The backend sends Word files with this type too.
  const blob = new Blob([bytes], { type: 'application/octet-stream' })
  return { blob, name: `${title}.docx` }
}

// Makes a small real PDF, so the file window can be tried out.
function makePdf(documentId, title) {
  // The browser shows this title above the file. Each letter is 4 hex digits.
  const titleCode = [...`\uFEFF${title}`]
    .map((letter) => letter.charCodeAt(0).toString(16).padStart(4, '0'))
    .join('')
  const lines = [
    '/F1 22 Tf 60 740 Td (FAKE FILE) Tj',
    `/F1 13 Tf 0 -34 Td (This stands in for document ${documentId}.) Tj`,
    '0 -22 Td (With the real backend, the original file opens here.) Tj',
  ]
  const text = `BT ${lines.join(' ')} ET`
  const parts = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Title <${titleCode}> >>`,
  ]
  let pdf = '%PDF-1.4\n'
  const places = parts.map((part, index) => {
    const place = pdf.length
    pdf += `${index + 1} 0 obj\n${part}\nendobj\n`
    return place
  })
  const tableStart = pdf.length
  pdf += `xref\n0 ${parts.length + 1}\n0000000000 65535 f \n`
  for (const place of places) {
    pdf += `${String(place).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${parts.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${tableStart}\n%%EOF`
  return new Blob([pdf], { type: 'application/pdf' })
}
