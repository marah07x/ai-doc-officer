import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { useTexts } from './preferences.jsx'
import './QuickTour.css'
import { useMediaQuery } from './useMediaQuery.js'

// What each step points at. Steps 2 and 4 are in the side menu.
const steps = [
  { target: '[data-tour="composer"]' },
  { target: '[data-tour="tasks"]', inMenu: true },
  { target: '.sources-button' }, // not there in an empty chat: no spotlight
  { target: '[data-tour="search"]', inMenu: true },
]

// The tour for the very first login. See TOUR_IS_READY in api.js.
function QuickTour({ onMenu, onClose }) {
  const texts = useTexts()
  const isSmallScreen = useMediaQuery('(max-width: 899px)')
  const [index, setIndex] = useState(0)
  const [place, setPlace] = useState(null) // where the spotlight is
  const card = useRef(null)
  const { target, inMenu } = steps[index]
  const isLast = index === steps.length - 1
  const [title, text] = texts.tour[index]

  // On a small screen, open the menu for the steps that are inside it.
  useEffect(() => {
    if (!isSmallScreen) return
    onMenu(Boolean(inMenu))
    return () => onMenu(false)
  }, [isSmallScreen, inMenu, onMenu])

  useLayoutEffect(() => {
    function measure() {
      const box = document.querySelector(target)?.getBoundingClientRect()
      setPlace(
        box && {
          top: box.top - 6,
          left: box.left - 6,
          width: box.width + 12,
          height: box.height + 12,
          cardHeight: card.current.offsetHeight,
        },
      )
    }
    measure()
    const timer = setTimeout(measure, 260) // after the menu has moved
    window.addEventListener('resize', measure)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('resize', measure)
    }
  }, [target, texts, isSmallScreen])

  useEffect(() => {
    card.current.focus()
  }, [index])

  // The card goes below the spotlight, or above it when there is no room.
  const style = {}
  if (place) {
    const { top, height, cardHeight } = place
    const below = top + height + 12
    const fits = below + cardHeight < window.innerHeight
    style.top = fits ? below : Math.max(4, top - cardHeight - 8)
    style.left = Math.min(
      Math.max(12, place.left),
      window.innerWidth - Math.min(340, window.innerWidth - 24) - 12,
    )
  }

  return (
    <div
      className="tour"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
    >
      {place ? (
        <div
          className="spotlight"
          style={{
            top: place.top,
            left: place.left,
            width: place.width,
            height: place.height,
          }}
        />
      ) : (
        <div className="tour-dim" />
      )}
      <div
        ref={card}
        className={`tour-card${place ? '' : ' centered'}`}
        style={style}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-text"
        tabIndex={-1}
      >
        <div className="tour-head">
          <span>{texts.step(index + 1, steps.length)}</span>
          <button
            type="button"
            className="icon-button"
            aria-label={texts.close}
            title={texts.close}
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </div>
        <progress value={index + 1} max={steps.length} aria-hidden="true" />
        <h2 id="tour-title">{title}</h2>
        <p id="tour-text">{text}</p>
        <div className="tour-actions">
          {!isLast && (
            <button type="button" className="quiet-button" onClick={onClose}>
              {texts.skipTour}
            </button>
          )}
          {index > 0 && (
            <button type="button" onClick={() => setIndex(index - 1)}>
              {texts.back}
            </button>
          )}
          <button
            type="button"
            className="primary"
            onClick={() => (isLast ? onClose() : setIndex(index + 1))}
          >
            {isLast ? texts.getStarted : texts.next}
          </button>
        </div>
      </div>
    </div>
  )
}

export default QuickTour
