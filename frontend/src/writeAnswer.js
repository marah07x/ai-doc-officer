// What happens when a reply arrives. The robot puts its page away and smiles,
// while a new answer appears word by word. The whole answer is already on the
// page, so a screen reader gets it once. One clock moves everything.
import {
  moveFace,
  movePage,
  part,
  PUT_AWAY,
  readPose,
  resetFace,
  soft,
} from './robotFace.js'

const FADE = 320 // milliseconds, the same as in AskPage.css
const SPACE = 24 // between the robot and the end of the chat
const GLIDE = 420 // the robot goes to its place below the text
const SMILE = 1000 // after the last word
const SMILE_END = 400

// A short answer takes 1 second. A longer one takes more, but never 3 seconds.
function timeFor(count) {
  return Math.min(2800, Math.max(1000, 1000 + (count - 12) * 24))
}

// The words in reading order. Each word is a list of elements, because a
// citation and its period appear together with the word before them.
function findWords(answer) {
  const words = []
  const walker = document.createTreeWalker(answer, NodeFilter.SHOW_TEXT)
  let block = null
  let isOpen = false // the next text belongs to the last word
  while (walker.nextNode()) {
    const text = walker.currentNode
    const element = text.parentElement.closest('.citation, .word')
    if (!element) {
      isOpen = false // a space
      continue
    }
    const home = element.closest('p, li > span, h2, h3, td, th')
    if (home !== block) isOpen = false
    else if (element.matches('.citation')) isOpen = true
    block = home
    if (isOpen) words.at(-1).push(element)
    else words.push([element])
    isOpen = true
  }
  return words
}

// When each word comes. A longer word gets a little more time.
function findStarts(words, total) {
  const sizes = words.map((word) =>
    word.reduce((sum, element) => sum + element.textContent.length + 2, 0),
  )
  const all = sizes.slice(0, -1).reduce((sum, size) => sum + size, 0) || 1
  let before = 0
  return sizes.map((size) => {
    const start = (before / all) * (total - FADE)
    before += size
    return start
  })
}

// Every line of the answer: when it starts and where it ends.
function findLines(answer, words, starts) {
  const top = answer.getBoundingClientRect().top
  const lines = []
  words.forEach(([word], index) => {
    const box = word.getBoundingClientRect()
    const row = word.closest('tr')
    const height = parseFloat(
      getComputedStyle(word.closest('p, li, h2, h3, td, th')).lineHeight,
    )
    const end = row
      ? row.getBoundingClientRect().bottom
      : box.bottom + Math.max(0, (height - box.height) / 2 || 0)
    const isNewLine = lines.length === 0 || end - top > lines.at(-1).end + 9
    if (isNewLine) lines.push({ start: starts[index], end: end - top })
  })
  lines.at(-1).end = answer.scrollHeight
  return lines.map(({ start, end }) => ({ start, end: Math.ceil(end) }))
}

// The way down for the robot: a smooth curve that never goes back. It makes room
// just before a new line starts, so the robot never covers the text.
function makeCurve(lines) {
  const points = [[lines[0].start, lines[0].end]]
  lines.slice(1).forEach(({ start, end }, index) => {
    if (start - points.at(-1)[0] > GLIDE) {
      points.push([start - 360, lines[index].end])
    }
    points.push([start, end])
  })
  const steps = points
    .slice(1)
    .map(([time, end], index) => (end - points[index][1]) / (time - points[index][0]))
  const slopes = points.map((_, index) => {
    const before = steps[index - 1]
    const after = steps[index]
    return before && after ? (2 * before * after) / (before + after) : 0
  })
  return (time) => {
    const next = points.findIndex(([start]) => start >= time)
    if (next === 0) return points[0][1]
    if (next === -1) return points.at(-1)[1]
    const [t0, y0] = points[next - 1]
    const [t1, y1] = points[next]
    const length = t1 - t0
    const x = (time - t0) / length
    return (
      y0 * (1 + 2 * x) * (1 - x) ** 2 +
      slopes[next - 1] * length * x * (1 - x) ** 2 +
      y1 * x * x * (3 - 2 * x) +
      slopes[next] * length * x * x * (x - 1)
    )
  }
}

// Starts when the reply is on the page. from is the place of the robot while it
// was waiting. answer is null if there is nothing to write. isCalm is for errors:
// no smile. The page follows the text down until the user scrolls up.
// onWritten is called when the text is complete, onDone when the robot is still.
// Returns { finish, stop }: finish shows the text at once, stop only cleans up.
export function playReply({
  robot,
  from,
  chat,
  answer,
  actions,
  isCalm,
  onWritten,
  onDone,
}) {
  const pose = readPose(robot)
  const wasReading = robot.classList.contains('thinking')
  robot.classList.remove('thinking')

  const words = answer ? findWords(answer) : []
  const total = timeFor(words.length)
  const starts = findStarts(words, total)
  const lines = words.length > 0 ? findLines(answer, words, starts) : []
  const curve = lines.length > 0 ? makeCurve(lines) : null

  let clock = 0
  let last = performance.now()
  let shown = 0
  let frame = 0
  let isDone = false
  let writtenAt = words.length > 0 ? null : 0
  let early = 0 // the space above the robot that is not used yet
  let endGap = 0 // the buttons came above the robot: it glides down from here
  let follows = false

  function moveText() {
    early = 0
    if (writtenAt !== null) return
    while (shown < words.length && starts[shown] <= clock) {
      for (const element of words[shown]) element.classList.add('on')
      shown += 1
    }
    const end = curve(clock)
    const line = lines.find((one) => one.end >= end - 0.01) ?? lines.at(-1)
    answer.style.height = `${line.end}px`
    early = end - line.end
    if (clock >= total) endText()
  }

  function moveRobot() {
    const smile =
      isCalm
        ? 0
        : soft(part(clock, 160, PUT_AWAY)) *
          (writtenAt === null
            ? 1
            : 1 -
              soft(
                part(clock, writtenAt + SMILE, writtenAt + SMILE + SMILE_END),
              ))
    movePage(robot, pose, clock, isCalm)
    moveFace(robot, pose, clock, smile)
    const left = (1 - part(clock, 0, GLIDE)) ** 3
    const down =
      endGap && endGap * (1 - soft(part(clock, writtenAt, writtenAt + GLIDE)))
    const x = first.x * left
    const y = first.y * left + early + down
    robot.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`
  }

  function follow() {
    if (!follows) return
    // It stops when the text is complete and the buttons are in their place.
    if (writtenAt !== null && clock > writtenAt + GLIDE) {
      follows = false
      return
    }
    const end = chat.getBoundingClientRect().bottom - SPACE
    const away = robot.getBoundingClientRect().bottom - end
    // Softly, but the robot never goes below the end of the chat.
    if (away > 0) {
      chat.scrollTop += Math.max(1, away * 0.34, away - SPACE + 8)
    }
  }

  function step(now) {
    clock += Math.min(100, now - last)
    last = now
    moveText()
    moveRobot()
    follow()
    const end = writtenAt === null ? Infinity : writtenAt + SMILE + SMILE_END
    if (clock > (isCalm ? PUT_AWAY : Math.max(PUT_AWAY, end))) {
      stop()
      onDone()
    } else frame = requestAnimationFrame(step)
  }

  // The text is complete: the buttons appear, and the robot makes room for them.
  function endText() {
    const gap = () =>
      robot.getBoundingClientRect().top - answer.getBoundingClientRect().top
    const before = gap()
    writtenAt = clock
    early = 0
    answer.style.height = ''
    onWritten()
    robot.style.transform = ''
    endGap = before - gap()
    actions.animate(
      [{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }],
      GLIDE,
    )
  }

  function finish() {
    if (isDone || writtenAt !== null) return
    writtenAt = clock
    first = { x: 0, y: 0 }
    follows = false
    answer.style.height = ''
    onWritten()
  }

  function handleSign(event) {
    if (event.type === 'keydown') {
      if (event.key === 'Escape') finish()
      if (!['ArrowUp', 'PageUp', 'Home'].includes(event.key)) return
      if (event.target.matches?.('input, textarea, select')) return
    }
    if (event.type === 'wheel' && event.deltaY >= 0) return
    // The chat itself is only clicked on its scrollbar or empty space.
    if (event.type === 'pointerdown' && event.target !== chat) return
    follows = false
  }
  const signs = [
    [chat, 'wheel'],
    [chat, 'touchmove'],
    [chat, 'pointerdown'],
    [document, 'keydown'],
  ]

  function stop() {
    if (isDone) return
    isDone = true
    cancelAnimationFrame(frame)
    if (answer) answer.style.height = ''
    robot.style.transform = ''
    resetFace(robot)
    if (wasReading) robot.classList.add('thinking') // as React has drawn it
    for (const [place, name] of signs) {
      place.removeEventListener(name, handleSign)
    }
  }

  for (const [place, name] of signs) {
    place.addEventListener(name, handleSign, { passive: true })
  }
  moveText()
  const place = robot.getBoundingClientRect()
  let first = { x: from.x - place.left, y: from.y - place.top }
  // Now the answer is one line high. Someone who scrolled away before it came
  // keeps their place.
  follows =
    words.length > 0 &&
    chat.scrollHeight - chat.scrollTop - chat.clientHeight < 80
  moveRobot()
  frame = requestAnimationFrame(step)
  return { finish, stop }
}
