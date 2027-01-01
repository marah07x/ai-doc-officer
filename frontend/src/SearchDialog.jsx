import { useEffect, useRef, useState } from 'react'
import { searchConversations } from './api.js'
import Dialog from './Dialog.jsx'
import { findText } from './findText.js'
import Icon from './Icon.jsx'
import { localDate } from './localDate.js'
import { useTexts } from './preferences.jsx'
import './SearchDialog.css'

// The backend sends at most this many, so there can be more (see API.md).
const MOST_RESULTS = 50

// Which heading a conversation goes under.
function groupOf(isoDate) {
  const startOfToday = new Date().setHours(0, 0, 0, 0)
  const startOfDay = new Date(isoDate).setHours(0, 0, 0, 0)
  // Rounded, because a day with a clock change is not exactly 24 hours.
  const daysAgo = Math.round((startOfToday - startOfDay) / 86400000)
  if (daysAgo <= 0) return 'today'
  if (daysAgo === 1) return 'yesterday'
  return daysAgo <= 7 ? 'lastWeek' : 'older'
}

// Shows a text with the searched words marked.
function Marked({ text, words }) {
  const match = findText(text, words)
  if (!match) return text
  return (
    <>
      {text.slice(0, match.start)}
      <mark>{text.slice(match.start, match.end)}</mark>
      {text.slice(match.end)}
    </>
  )
}

// Searches the user's own old conversations. It never starts a new one.
function SearchDialog({ onPick, onClose, onMustLogIn }) {
  const texts = useTexts()
  const [words, setWords] = useState('')
  const [found, setFound] = useState(null) // { words, results } or null
  const [failed, setFailed] = useState(false)
  const field = useRef(null)
  const wanted = words.trim()

  // Search when the user stops typing for a moment.
  useEffect(() => {
    if (!wanted) return
    let isCurrent = true

    async function search() {
      try {
        const results = await searchConversations(wanted)
        if (isCurrent) setFound({ words: wanted, results })
      } catch (error) {
        if (!isCurrent) return
        if (error.mustLogIn) onMustLogIn()
        else setFailed(true)
      }
    }

    const timer = setTimeout(search, 250)
    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [wanted, onMustLogIn])

  const results = found?.words === wanted ? found.results : null

  function change(newWords) {
    setWords(newWords)
    setFailed(false)
  }

  return (
    <Dialog
      label={texts.searchConversations}
      className="search-dialog"
      onClose={onClose}
    >
      <div className="dialog-head">
        <h2>{texts.searchConversations}</h2>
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
      <div className="search-box">
        <Icon name="search" />
        <input
          ref={field}
          data-autofocus
          aria-label={texts.searchConversations}
          placeholder={texts.searchPlaceholder}
          autoComplete="off"
          dir={words ? 'auto' : undefined}
          value={words}
          onChange={(event) => change(event.target.value)}
        />
        {words && (
          <button
            type="button"
            className="icon-button"
            aria-label={texts.clearSearch}
            title={texts.clearSearch}
            onClick={() => {
              change('')
              field.current.focus()
            }}
          >
            <Icon name="close" />
          </button>
        )}
      </div>

      <div className="search-results">
        {!wanted && (
          <div className="search-start">
            <span className="search-start-icon">
              <Icon name="messageSquare" />
            </span>
            <h3>{texts.searchStart}</h3>
            <p>{texts.searchHelp}</p>
          </div>
        )}
        <div role="status">
          {wanted && failed && (
            <div className="search-message">
              <p className="field-error">{texts.somethingWrong}</p>
            </div>
          )}
          {wanted && !results && !failed && (
            <div className="search-message">
              <p>{texts.searching}</p>
            </div>
          )}
          {results?.length === 0 && (
            <div className="search-message">
              <strong>{texts.noMatches}</strong>
              <p>{texts.noMatchesHelp}</p>
            </div>
          )}
          {results?.length > 0 && (
            <p className="search-count">
              {texts.matches}:{' '}
              <bdi dir="ltr">
                {results.length}
                {results.length >= MOST_RESULTS && '+'}
              </bdi>
            </p>
          )}
        </div>
        {['today', 'yesterday', 'lastWeek', 'older'].map((group) => {
          const inGroup = results?.filter(
            (result) => groupOf(result.updated_at) === group,
          )
          if (!inGroup?.length) return null
          return (
            <section key={group}>
              <h3>{texts[group]}</h3>
              <ul>
                {inGroup.map((result) => (
                  <li key={result.id}>
                    <button type="button" onClick={() => onPick(result.id, wanted)}>
                      <Icon name="chat" />
                      <span className="result-text">
                        <span className="result-title">
                          {/* The bdi is inside, so the text starts next to the
                              icon, also in the other language. */}
                          <span className="result-name">
                            <bdi>
                              <Marked text={result.title} words={wanted} />
                            </bdi>
                          </span>
                          <bdi className="result-date" dir="ltr">
                            {localDate(result.updated_at)}
                          </bdi>
                        </span>
                        {/* The snippet can be the title itself. */}
                        {result.snippet.replace(/^\.\.\.|\.\.\.$/g, '') !== result.title && (
                          <span className="result-snippet">
                            <bdi>
                              <Marked text={result.snippet} words={wanted} />
                            </bdi>
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </Dialog>
  )
}

export default SearchDialog
