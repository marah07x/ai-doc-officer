import { useEffect, useState } from 'react'
import { useDirection, useTexts } from './preferences.jsx'

const LONG_WAIT = 10_000

// Shown next to the reading robot until the answer arrives: one random line that
// stays the same for this question. After 10 seconds the line changes once.
// It never makes the answer wait: it disappears as soon as the answer is there.
function WaitingReply() {
  const texts = useTexts()
  const direction = useDirection()
  // A place from 0 to 1, so the line stays the same in the other language.
  const [place] = useState(Math.random)
  const [isLong, setIsLong] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setIsLong(true), LONG_WAIT)
    return () => clearTimeout(timer)
  }, [])

  const lines = texts.waitingLines
  return (
    <div className="reply-waiting">
      <p className="reply-status" role="status" dir={direction}>
        {isLong ? (
          <span className="still-waiting">{texts.stillWaiting}</span>
        ) : (
          lines[Math.floor(place * lines.length)]
        )}
      </p>
    </div>
  )
}

export default WaitingReply
