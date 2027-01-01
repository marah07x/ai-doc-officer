import { isMissing } from './orDash.js'

const isText = (value) => typeof value === 'string' && value.trim() !== ''

function isRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const day = new Date(value)
  // February 30 becomes another day, so it is not the same text any more.
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value)
}

const isValid = {
  number: (value) => /^-?\d+(\.\d+)?$/.test(value),
  date: isRealDate,
  text: isText,
}

// What each document says when documents disagree:
// { kind, claims: [{ source, value, unit }] }. Returns null when anything is
// missing or wrong: then the screen shows only the yellow message. It never
// reads the values from the answer, and never guesses.
export function readConflict(reply) {
  const details = reply?.conflict_details
  if (!reply?.found || reply.conflict !== true || !details) return null
  const { kind, claims } = details
  if (!Object.hasOwn(isValid, kind) || !Array.isArray(claims)) return null

  const read = []
  for (const claim of claims) {
    const sources = reply.citations.filter(
      ({ number }) => number === claim?.citation,
    )
    if (sources.length !== 1 || isMissing(sources[0].title)) return null
    if (typeof claim.value !== 'string' || !isValid[kind](claim.value)) return null
    if (claim.unit != null && !isText(claim.unit)) return null
    read.push({ source: sources[0], value: claim.value, unit: claim.unit ?? null })
  }

  const count = (values) => new Set(values).size
  const documents = count(read.map(({ source }) => source.document_id))
  const answers = count(read.map(({ value, unit }) => `${value}|${unit}`))
  // Every claim is from another document, and they do not all say the same.
  if (read.length < 2 || documents < read.length || answers < 2) return null
  return { kind, claims: read }
}
