// Finds words the way people type them: capital letters, Arabic marks and
// the different shapes of alef make no difference.

const marks = /[\u064B-\u0655\u0640]/

export function simplify(letter) {
  if (marks.test(letter)) return ''
  if ('أإآ'.includes(letter)) return 'ا'
  if (letter === 'ى') return 'ي'
  if (letter === 'ة') return 'ه'
  const small = letter.toLowerCase()
  return small.length === 1 ? small : letter
}

// Returns { start, end } of the first match in the original text, or null.
export function findText(text, words) {
  const wanted = [...words.trim()].map(simplify).join('')
  if (!wanted) return null

  let simple = ''
  const places = [] // for each simplified letter: its place in the original
  for (let place = 0; place < text.length; place++) {
    const letter = simplify(text[place])
    if (letter) {
      simple += letter
      places.push(place)
    }
  }

  const found = simple.indexOf(wanted)
  if (found === -1) return null
  let end = places[found + wanted.length - 1] + 1
  while (end < text.length && marks.test(text[end])) end++ // keep its marks
  return { start: places[found], end }
}
