// Prepares an answer for reading aloud: which sentences, and which voices.
import { readSentences } from './answerSentence.js'

const LONGEST = 220 // letters. Some browsers stop in the middle of a long text.
const PREFERRED = { ar: 'ar-JO', en: 'en-US' } // the same as in useSpeech.js

const arabic = /[\u0600-\u065F\u066E-\u06EF\u06FA-\u06FF]/g
const latin = /[A-Za-z\u00C0-\u024F]/g
const count = (text, letters) => text.match(letters)?.length ?? 0

// 'ar', 'en', or the other value when the text has no letters.
function languageOf(text, otherwise) {
  const difference = count(text, arabic) - count(text, latin)
  if (difference === 0) return otherwise
  return difference > 0 ? 'ar' : 'en'
}

// The words of one paragraph, point or table row as they are on the page.
// Each piece knows its place in the page, so we can highlight it later.
function readBlock(block) {
  const pieces = []
  let text = ''
  const add = (words, node) => {
    pieces.push({ start: text.length, end: text.length + words.length, node })
    text += words
  }
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  let cell = null
  while (walker.nextNode()) {
    const node = walker.currentNode
    const parent = node.parentElement
    if (parent.closest('.citation')) continue
    if (parent.closest('.mark')) {
      // The number of a point is read, but not the sign "•".
      if (/[0-9٠-٩]/.test(node.data)) add(`${node.data.replace(/\W$/, '')}, `)
      continue
    }
    // A short pause between the cells of a table.
    const nextCell = parent.closest('th, td')
    if (cell && nextCell !== cell) add(', ')
    cell = nextCell
    add(node.data, node)
  }
  return { text, pieces }
}

// The places on the page of a part of the text.
function findRanges(pieces, start, end) {
  const ranges = []
  for (const piece of pieces) {
    const from = Math.max(start, piece.start)
    const to = Math.min(end, piece.end)
    if (!piece.node || from >= to) continue
    const range = new Range()
    range.setStart(piece.node, from - piece.start)
    range.setEnd(piece.node, to - piece.start)
    ranges.push(range)
  }
  return ranges
}

// Without citations that have no source, like [9], and without extra spaces.
function clean(text) {
  return text
    .replace(/\[\s*[0-9]+(?:\s*[,،]\s*[0-9]+)*\s*\]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/ ([.,;:!?،؛؟])/g, '$1')
    .trim()
}

// Splits a sentence where the language changes. Numbers stay with the language of
// the sentence. Very long parts are split after a comma or a word.
function splitByLanguage(sentence, language) {
  const parts = []
  for (const word of sentence.split(' ')) {
    const own = languageOf(word, language)
    const last = parts.at(-1)
    const isFull =
      last &&
      (last.text.length + word.length > LONGEST ||
        (last.text.length > LONGEST * 0.6 && /[,،;؛:]$/.test(last.text)))
    if (last?.language === own && !isFull) last.text += ` ${word}`
    else parts.push({ language: own, text: word })
  }
  return parts.filter(({ text }) => /[\p{L}\p{N}]/u.test(text))
}

// The warnings and the answer inside a reply, sentence by sentence:
// { language, parts: [{ language, text }], ranges }.
export function findSentences(reply) {
  const answer = reply.querySelector('.answer')
  const main = languageOf(answer?.textContent ?? '', 'en')
  const blocks = reply.querySelectorAll(
    '.trust :is(h2, p), .warning bdi, .conflict-title bdi, .conflict-advice, .answer :is(p, li, h2, h3, tr)',
  )
  return [...blocks].flatMap((block) => {
    const { text, pieces } = readBlock(block)
    const blockLanguage = languageOf(text, main)
    const segments = Intl.Segmenter ? readSentences(text) : [text]
    let start = 0
    return segments.flatMap((segment) => {
      const end = start + segment.length
      const ranges = findRanges(pieces, start, start + segment.trimEnd().length)
      start = end
      const sentence = clean(segment)
      const language = languageOf(sentence, blockLanguage)
      const parts = splitByLanguage(sentence, language)
      return parts.length > 0 ? [{ language, parts, ranges }] : []
    })
  })
}

let askedAt = null // when we first asked the browser for its voices

// Asks the browser to get its voices ready. Online voices can come later.
export function prepareVoices() {
  askedAt ??= performance.now()
  return speechSynthesis.getVoices()
}

// The voices, as soon as there is one for each of these languages. In the first
// seconds after the page opens we wait for that.
export async function loadVoices(languages) {
  let voices = prepareVoices()
  while (
    languages.some((language) => !pickVoice(voices, language)) &&
    performance.now() - askedAt < 3000
  ) {
    await new Promise((resolve) => setTimeout(resolve, 100))
    voices = speechSynthesis.getVoices()
  }
  return voices
}

// The best voice for 'ar' or 'en', or null. A voice on this computer comes before
// an online one.
export function pickVoice(voices, language) {
  const score = (voice) =>
    (voice.localService ? 4 : 0) +
    (voice.lang.replace('_', '-') === PREFERRED[language] ? 2 : 0) +
    (voice.default ? 1 : 0)
  return voices
    .filter((voice) => voice.lang.toLowerCase().split(/[-_]/)[0] === language)
    .reduce(
      (best, voice) => (!best || score(voice) > score(best) ? voice : best),
      null,
    )
}
