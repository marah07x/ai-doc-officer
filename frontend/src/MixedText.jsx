// Finds numbers, dates and references that have parts joined by a sign,
// such as IN-2026-004, 2026-03-01 or /Training/Reports.
const joinedParts = /([+/]?[A-Za-z0-9٠-٩]+(?:[-/.:_][A-Za-z0-9٠-٩]+)+)/

// Shows a text and keeps those parts in the correct order inside Arabic text.
// Without this, a browser can show 2026-03-01 as 01-03-2026.
// inWords puts each word in its own element, for an answer that writes itself.
function MixedText({ text, inWords = false }) {
  return String(text)
    .split(joinedParts)
    .map((part, index) =>
      // split() puts the parts it found at the odd positions.
      index % 2 === 1 ? (
        <bdi
          key={index}
          dir="ltr"
          // A date or reference stays on one line. A long path may break.
          className={
            [part.length <= 20 && 'one-line', inWords && 'word']
              .filter(Boolean)
              .join(' ') || undefined
          }
        >
          {part}
        </bdi>
      ) : inWords ? (
        <Words key={index} text={part} />
      ) : (
        part
      ),
    )
}

// A word is never split, so Arabic letters stay joined.
export function Words({ text }) {
  return text
    .split(/(\s+)/)
    .map((part, index) =>
      index % 2 === 1 || !part ? (
        part
      ) : (
        <span key={index} className="word">
          {part}
        </span>
      ),
    )
}

export default MixedText
