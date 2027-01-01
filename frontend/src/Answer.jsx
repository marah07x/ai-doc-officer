import { useTexts } from './preferences.jsx'
import MixedText, { Words } from './MixedText.jsx'
import { textDirection } from './textDirection.js'

const heading = /^\s*(#{1,6})\s+(.*)$/
const listPoint = /^(\s*)([0-9٠-٩]+[.)]|[-•*])\s+(.*)$/
const quote = /^\s*>\s?(.*)$/
const tableRow = /^\s*\|(.*)\|\s*$/
const tableLine = /^\s*\|(\s*:?-+:?\s*\|)+\s*$/

// Puts the lines of an answer into blocks: headings, lists, tables, quotes and
// paragraphs. A line that is none of these is its own paragraph.
function readBlocks(text) {
  const blocks = []
  for (const line of (text ?? '').split(/\r?\n/)) {
    if (!line.trim()) {
      blocks.push({ type: 'gap' })
      continue
    }
    let type = 'paragraph'
    let content = line
    let match
    if ((match = line.match(heading))) {
      type = 'heading'
      content = { level: match[1].length, text: match[2] }
    } else if ((match = line.match(listPoint))) {
      type = 'list'
      // Two spaces before a point put it under the point above.
      const depth = Math.min(2, Math.floor(match[1].length / 2))
      content = { mark: match[2], text: match[3], depth }
    } else if (tableRow.test(line)) {
      type = 'table'
      content = line
    } else if ((match = line.match(quote))) {
      type = 'quote'
      content = match[1]
    }

    const last = blocks.at(-1)
    const canJoin = ['list', 'table', 'quote'].includes(type)
    if (canJoin && last?.type === type) last.lines.push(content)
    else blocks.push({ type, lines: [content] })
  }
  return blocks.filter((block) => block.type !== 'gap')
}

function cells(line) {
  return line.match(tableRow)[1].split('|').map((cell) => cell.trim())
}

// Shows the answer. An Arabic answer reads from right to left.
// openSource is the number of the source that is open now, or null.
// onCitation is called with the number when a citation is clicked.
// inWords: each word is its own element, for a new answer (see writeAnswer.js).
// onSkip is there while the answer writes itself: it shows everything at once.
function Answer({
  ref,
  text,
  citations,
  openSource,
  onCitation,
  inWords = false,
  onSkip,
}) {
  const show = (line) => (
    <Line
      text={line}
      citations={citations}
      openSource={openSource}
      onCitation={onCitation}
      inWords={inWords}
    />
  )

  return (
    <div
      ref={ref}
      className={onSkip ? 'answer writing' : 'answer'}
      dir={textDirection(text)}
      onClick={onSkip}
      onFocus={onSkip}
    >
      {readBlocks(text).map((block, index) => {
        if (block.type === 'heading') {
          const { level, text: title } = block.lines[0]
          const Heading = level <= 2 ? 'h2' : 'h3'
          return <Heading key={index}>{show(title)}</Heading>
        }
        if (block.type === 'quote') {
          return (
            <blockquote key={index}>
              {block.lines.map((line, place) => (
                <p key={place}>{show(line)}</p>
              ))}
            </blockquote>
          )
        }
        if (block.type === 'list') {
          // The marks stay exactly as they were written, like "1." or "٢)".
          return (
            <ul key={index}>
              {block.lines.map((point, place) => (
                <li key={place} className={`depth-${point.depth}`}>
                  <span className={inWords ? 'mark word' : 'mark'}>
                    {/^[-*]$/.test(point.mark) ? '•' : point.mark}
                  </span>
                  <span>{show(point.text)}</span>
                </li>
              ))}
            </ul>
          )
        }
        if (block.type === 'table') {
          const hasHead = tableLine.test(block.lines[1] ?? '')
          const rows = block.lines.filter((line) => !tableLine.test(line))
          return (
            <div key={index} className="answer-table" tabIndex={0} role="group">
              <table>
                <tbody>
                  {rows.map((row, place) => (
                    <tr key={place}>
                      {cells(row).map((cell, column) =>
                        hasHead && place === 0 ? (
                          <th key={column} scope="col">
                            {show(cell)}
                          </th>
                        ) : (
                          // A short one like "2 days" stays on one line.
                          <td
                            key={column}
                            className={cell.length <= 10 ? 'short' : undefined}
                          >
                            {show(cell)}
                          </td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        return <p key={index}>{show(block.lines[0])}</p>
      })}
    </div>
  )
}

// Citations like [5] or [1, 3], and bold text like **this**.
const special = /(\[\s*[0-9]+(?:\s*[,،]\s*[0-9]+)*\s*\]|\*\*[^*]+\*\*)/

const endMarks = /^[.,;:!?)،؛؟]+/

function Line({ text, citations, openSource, onCitation, inWords }) {
  const texts = useTexts()

  const showText = (words, key) =>
    inWords && words ? <Words key={key} text={words} /> : words

  function showCitations(mark) {
    return mark.match(/[0-9]+/g).map((digits, index) => {
      const number = Number(digits)
      // Match the number of the source, never its position in the list.
      const source = citations.find((one) => one.number === number)
      if (!source) return showText(`[${digits}]`, index)
      return (
        <button
          key={index}
          type="button"
          className="citation"
          aria-pressed={number === openSource}
          aria-label={`${texts.source} ${number}: ${source.title}`}
          title={source.title}
          onClick={() => onCitation(number)}
        >
          {number}
        </button>
      )
    })
  }

  const parts = text.split(special)
  return parts.map((part, place) => {
    // split() puts the special parts at the odd positions.
    if (place % 2 === 0) {
      const isAfterCitation = parts[place - 1]?.startsWith('[')
      const rest = isAfterCitation ? part.replace(endMarks, '') : part
      return <MixedText key={place} text={rest} inWords={inWords} />
    }
    if (part.startsWith('**')) {
      return (
        <strong key={place}>
          <MixedText text={part.slice(2, -2)} inWords={inWords} />
        </strong>
      )
    }
    // A period after a number stays on the same line as the number.
    return (
      <span key={place} className="one-line">
        {showCitations(part)}
        {showText(parts[place + 1].match(endMarks)?.[0])}
      </span>
    )
  })
}

export default Answer
