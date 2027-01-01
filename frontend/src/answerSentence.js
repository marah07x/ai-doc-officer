import { textDirection } from './textDirection.js'

const citation = /\[\s*[0-9]+(?:\s*[,،]\s*[0-9]+)*\s*\]/g
const headingOrTable = /^\s*[#|]/
const mark = /^\s*(?:[0-9٠-٩]+[.)]|[-•*]|>)\s+/
const endThenCitations = /([.!?؟])((?:\s*\[[0-9\s,،]+\])+)/g
// "Dr. Sami" is not the end of a sentence.
const shortWord = /(?:^|\s)(?:Dr|Mr|Mrs|Ms|Prof|Eng|No|vs|e\.g|i\.e|د|م|أ)\.\s*$/

function hasCitation(text, number) {
  return (text.match(citation) ?? []).some((found) =>
    found.match(/[0-9]+/g).some((digits) => Number(digits) === number),
  )
}

// Together, the sentences are exactly the text.
export function readSentences(text) {
  const language = textDirection(text) === 'rtl' ? 'ar' : 'en'
  const segmenter = new Intl.Segmenter(language, { granularity: 'sentence' })
  const sentences = []
  for (const { segment } of segmenter.segment(text)) {
    if (shortWord.test(sentences.at(-1) ?? '')) {
      sentences.push(sentences.pop() + segment)
    } else {
      sentences.push(segment)
    }
  }
  return sentences
}

// The exact sentence of the answer that has this citation number, without the
// numbers. Returns null when there is no clear sentence, for example when the
// number is only in a table or a heading. It never writes a new sentence.
export function answerSentence(answer, number) {
  if (!Intl.Segmenter) return null // an old browser
  for (const line of (answer ?? '').split(/\r?\n/)) {
    if (headingOrTable.test(line) || !hasCitation(line, number)) continue
    const text = line
      .replace(mark, '')
      .replaceAll('**', '')
      // "It is late. [1]" belongs to the sentence before the number.
      .replace(endThenCitations, '$2$1')
    for (const sentence of readSentences(text)) {
      if (!hasCitation(sentence, number)) continue
      const words = sentence.replace(/\s*\[[0-9\s,،]+\]/g, '').trim()
      if (/\p{L}/u.test(words)) return words
    }
  }
  return null
}
