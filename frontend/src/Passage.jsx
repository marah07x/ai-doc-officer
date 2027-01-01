import { useLayoutEffect, useRef, useState } from 'react'
import { useTexts } from './preferences.jsx'

// A passage from a document. A long one shows only its first lines and a
// "Show more" button. One that is at most "extra" lines longer is not cut.
// children is the text, with its marked phrases.
function Passage({ text, lines = 3, extra = 0, children }) {
  const texts = useTexts()
  const textRef = useRef(null)
  const [isLong, setIsLong] = useState(false)
  const [isOpen, setIsOpen] = useState(false)

  // Check if there are too many lines. Check again when the window size
  // or the font changes, because then the lines change too.
  useLayoutEffect(() => {
    if (isOpen) return

    function check() {
      const element = textRef.current
      if (!element) return
      const lineHeight = parseFloat(getComputedStyle(element).lineHeight)
      const count = Math.round(element.scrollHeight / lineHeight)
      setIsLong(count > lines + extra)
    }

    check()
    const observer = new ResizeObserver(check)
    observer.observe(textRef.current)
    document.fonts.addEventListener('loadingdone', check)
    return () => {
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', check)
    }
  }, [isOpen, text, lines, extra])

  return (
    <>
      <blockquote dir="auto">
        <p
          ref={textRef}
          className={isLong && !isOpen ? 'first-lines' : undefined}
          style={{ '--lines': lines }}
        >
          {children}
        </p>
      </blockquote>
      {isLong && (
        <button
          type="button"
          className="quiet-button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? texts.showLess : texts.showMore}
        </button>
      )}
    </>
  )
}

export default Passage
