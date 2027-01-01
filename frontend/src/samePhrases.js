import { simplify } from './findText.js'

// A word, a number or a reference, such as "offers", "84,000" or "IN-2026-004"
const word = /[+/]?[\p{L}\p{M}\p{N}]+(?:[-/.:_,'’][\p{L}\p{M}\p{N}]+)*/gu
// These say nothing by themselves. They do not count, and a phrase does not start
// or end with one.
const smallWords = new Set(
  (
    'a an the and or of to in on for is are was were be by at with from that ' +
    'this it as has have had must can may will should not all من في على إلى عن أن إن ما هو هي هذا هذه التي الذي أو و كل يجب لا لم قد'
  )
    .split(' ')
    .map(simple),
)

function simple(text) {
  return [...text].map(simplify).join('')
}

function readWords(text) {
  return [...text.matchAll(word)].map((found) => ({
    start: found.index,
    end: found.index + found[0].length,
    simple: simple(found[0]),
    isSmall: smallWords.has(simple(found[0])),
    hasNumber: /\p{N}/u.test(found[0]),
  }))
}

// True when there is only a space between this word and the one before it.
function isJoined(text, words, index) {
  return /^\s+$/.test(text.slice(words[index - 1].end, words[index].start))
}

// Finds phrases that are word for word in both texts, with three words that count,
// or two when one is a number. It only compares the words, it does not know if they mean
// the same. Returns { first, second }: lists of { start, end } for each text.
export function samePhrases(firstText, secondText) {
  const a = readWords(firstText)
  const b = readWords(secondText)
  const runs = []

  // lengths[j]: how many words before and at a[i] and b[j] are the same
  let lengths = []
  for (let i = 0; i < a.length; i++) {
    const next = []
    for (let j = 0; j < b.length; j++) {
      if (a[i].simple !== b[j].simple) continue
      const goesOn =
        lengths[j - 1] && isJoined(firstText, a, i) && isJoined(secondText, b, j)
      next[j] = goesOn ? lengths[j - 1] + 1 : 1
      runs.push({ i: i - next[j] + 1, j: j - next[j] + 1, length: next[j] })
    }
    lengths = next
  }

  const phrases = []
  for (let { i, j, length } of runs.sort((x, y) => y.length - x.length)) {
    while (length > 0 && a[i].isSmall) {
      i++
      j++
      length--
    }
    while (length > 0 && a[i + length - 1].isSmall) length--
    const counting = a.slice(i, i + length).filter((one) => !one.isSmall)
    const hasNumber = counting.some((one) => one.hasNumber)
    if (counting.length < (hasNumber ? 2 : 3)) continue
    const isTaken = phrases.some(
      (one) =>
        (i < one.i + one.length && one.i < i + length) ||
        (j < one.j + one.length && one.j < j + length),
    )
    if (!isTaken) phrases.push({ i, j, length, count: counting.length })
  }

  // Everything is the same: then there is no special phrase.
  const count = phrases.reduce((sum, one) => sum + one.count, 0)
  if (count === b.filter((one) => !one.isSmall).length) return { first: [], second: [] }

  const places = (words, key) =>
    phrases
      .map((one) => ({
        start: words[one[key]].start,
        end: words[one[key] + one.length - 1].end,
      }))
      .sort((x, y) => x.start - y.start)
  return { first: places(a, 'i'), second: places(b, 'j') }
}
