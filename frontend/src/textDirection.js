// Returns 'rtl' when the first letter of a text is Arabic, else 'ltr'.
// A text without letters gives undefined: then it follows the page.
export function textDirection(text) {
  const letter = String(text ?? '').match(/[A-Za-z\u00C0-\u024F\u0600-\u06FF]/)?.[0]
  if (!letter) return undefined
  return letter >= '\u0600' ? 'rtl' : 'ltr'
}
