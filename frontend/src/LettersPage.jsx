import { useEffect, useState } from 'react'
import { USE_FAKE_DATA } from './api.js'
import FakeExamplePicker from './FakeExamplePicker.jsx'
import { fakeFollowUps } from './fakeData.js'
import Icon from './Icon.jsx'
import { localTime } from './localDate.js'
import MixedText from './MixedText.jsx'
import { isMissing, orDash } from './orDash.js'
import PageState from './PageState.jsx'
import { useTexts } from './preferences.jsx'
import Warnings from './Warnings.jsx'
import './DocumentsPage.css'
import './LettersPage.css'

// The letters that still need a reply.
// letters comes from useLetters. The last good list shows at once, and the AI is
// only asked again with the button.
function LettersPage({ letters }) {
  const texts = useTexts()
  const { saved, isChecking, problem, check } = letters
  const [exampleName, setExampleName] = useState('normal') // fake mode only
  const result = saved?.result
  const hasResult = Boolean(result)

  // Only the first visit asks by itself, or a visit after it did not work.
  useEffect(() => {
    if (!hasResult) check('normal')
  }, [hasResult, check])

  const checkAgain = () => check(exampleName)
  const isEmpty =
    result?.needs_follow_up.length === 0 && result.uncertain.length === 0

  return (
    <main className="page dp-page lt-page">
      {USE_FAKE_DATA && (
        <FakeExamplePicker
          examples={fakeFollowUps}
          value={exampleName}
          disabled={isChecking}
          onChange={(event) => {
            setExampleName(event.target.value)
            check(event.target.value)
          }}
        />
      )}
      <h1>{texts.letters}</h1>
      <p className="page-help">{texts.lettersHelp}</p>
      {result && (
        <div className="lt-check">
          <button type="button" onClick={checkAgain} disabled={isChecking}>
            <Icon name={isChecking ? 'spinner' : 'retry'} />
            {texts.checkAgain}
          </button>
          <p>
            {texts.lastChecked}{' '}
            <bdi dir="ltr">{localTime(saved.checkedAt)}</bdi>
          </p>
          <p role="status">{isChecking && texts.loading}</p>
        </div>
      )}
      {/* Above the last good list, which stays. */}
      {result && problem === 'failed' && (
        <p className="field-error lt-problem" role="alert">
          <Icon name="error" />
          {texts.lettersFailed}
        </p>
      )}
      {!result && problem !== 'aiUnavailable' && (
        <PageState
          error={problem === 'failed' && texts.lettersFailed}
          onRetry={checkAgain}
        />
      )}
      {problem === 'aiUnavailable' && <Warnings codes={['llm_unavailable']} />}
      {!result && problem === 'aiUnavailable' && (
        <button type="button" onClick={checkAgain}>
          {texts.tryAgain}
        </button>
      )}
      {result && <Warnings codes={result.warnings} />}

      {result && (
        <>
          <ul className="lt-overview">
            <OverviewCard
              icon="fileClock"
              color="amber"
              label={texts.needsFollowUp}
              number={result.needs_follow_up.length}
            />
            <OverviewCard
              icon="fileSearch"
              color="blue"
              label={texts.uncertain}
              number={result.uncertain.length}
            />
            <OverviewCard
              icon="fileCheck"
              color="green"
              label={texts.answered}
              number={orDash(result.answered)}
            />
            <OverviewCard
              icon="fileText"
              color="gray"
              label={texts.informationOnly}
              number={orDash(result.information_only)}
            />
          </ul>
          {isEmpty ? (
            <p className="empty">{texts.noLetters}</p>
          ) : (
            <>
              <LetterList
                heading={texts.needsFollowUp}
                letters={result.needs_follow_up}
              />
              <LetterList
                heading={texts.uncertain}
                help={texts.uncertainHelp}
                letters={result.uncertain}
              />
            </>
          )}
        </>
      )}
    </main>
  )
}

function OverviewCard({ icon, color, label, number }) {
  return (
    <li className="lt-card">
      <span>
        <strong>{number}</strong> {label}
      </span>
      <span className={`lt-card-icon is-${color}`}>
        <Icon name={icon} />
      </span>
    </li>
  )
}

function LetterList({ heading, help, letters }) {
  const texts = useTexts()
  return (
    <section className="dp-panel lt-group">
      <header className="lt-group-header">
        <h2>
          {heading} <span className="dp-count">{letters.length}</span>
        </h2>
        {help && letters.length > 0 && <p>{help}</p>}
      </header>
      {letters.length === 0 ? (
        <p className="lt-none">{texts.none}</p>
      ) : (
        <ul>
          {letters.map((letter) => (
            <li key={letter.document_id} className="lt-letter">
              <span className="dp-file-icon">
                <Icon name="mail" />
              </span>
              <div>
                <h3>
                  <bdi>
                    <MixedText text={orDash(letter.title)} />
                  </bdi>
                </h3>
                <ReferenceAndDate letter={letter} />
              </div>
              {!isMissing(letter.days_waiting) && (
                <p className="lt-days">
                  <strong>{letter.days_waiting}</strong> {texts.daysWaiting}
                </p>
              )}
              {letter.evidence && (
                <div className="lt-excerpt">
                  <p className="lt-label">{texts.evidence}</p>
                  <blockquote dir="auto">
                    <p>
                      <MixedText text={letter.evidence} />
                    </p>
                  </blockquote>
                </div>
              )}
              {letter.replies.length > 0 && (
                <div className="lt-replies">
                  <p className="lt-label">{texts.replies}</p>
                  <ul>
                    {letter.replies.map((reply) => (
                      <li key={reply.document_id}>
                        <ReferenceAndDate letter={reply} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// Of a letter, or of a reply to it: "IN-2026-041 · 2026-12-01".
// A screen reader also says what they are.
function ReferenceAndDate({ letter }) {
  const texts = useTexts()
  return (
    <p className="lt-facts">
      <span className="visually-hidden">{texts.reference}: </span>
      <bdi dir="ltr">{orDash(letter.ref)}</bdi>
      <span aria-hidden="true"> · </span>
      <span className="visually-hidden">{texts.date}: </span>
      <bdi dir="ltr" className="one-line">
        {orDash(letter.date)}
      </bdi>
    </p>
  )
}

export default LettersPage
