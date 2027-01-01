import Icon from './Icon.jsx'
import MixedText from './MixedText.jsx'
import { isMissing } from './orDash.js'
import { useDirection, usePreferences, useTexts } from './preferences.jsx'
import { readableDate, shownStatus } from './sourceFacts.js'
import { textDirection } from './textDirection.js'
import './ConflictCards.css'

export function ConflictTitle() {
  const texts = useTexts()
  return (
    <h2 className="conflict-title" dir={useDirection()}>
      <Icon name="warning" />
      <bdi>{texts.conflictTitle}</bdi>
    </h2>
  )
}

// What each document says, next to each other. All cards look the same: a person
// decides which document is right, never the screen.
// conflict comes from readConflict.js. onSource gets the number of a source.
function ConflictCards({ conflict, isNew, onSource }) {
  const texts = useTexts()
  return (
    <div className={isNew ? 'conflict new' : 'conflict'} dir={useDirection()}>
      <ul aria-label={texts.conflictTitle}>
        {conflict.claims.map(({ source, value, unit }) => (
          <li key={source.number}>
            <h3>
              <Icon name="fileText" />
              <bdi>
                <MixedText text={source.title} />
              </bdi>
            </h3>
            <Facts source={source} nameDate={conflict.kind === 'date'} />
            <Value kind={conflict.kind} value={value} unit={unit} />
            <span className="conflict-line" />
            <button
              type="button"
              aria-label={`${texts.viewSource} ${source.number}: ${source.title}`}
              onClick={() => onSource(source.number)}
            >
              <span>
                {texts.viewSource} {source.number}
              </span>
              <Icon name="forward" />
            </button>
          </li>
        ))}
      </ul>
      <p className="conflict-advice">{texts.conflictAdvice}</p>
    </div>
  )
}

// The status and date of the document, if we know them. Without the status
// colors: green would look like "this one is right".
// nameDate: the documents disagree about a date, so say which date this one is.
function Facts({ source, nameDate }) {
  const texts = useTexts()
  const { language } = usePreferences()
  const status = shownStatus(source.status)
  const hasStatus = !isMissing(status)
  const hasDate = !isMissing(source.date)
  if (!hasStatus && !hasDate) return null
  return (
    <p className="conflict-facts">
      {hasStatus && (
        <span>
          <span className="visually-hidden">{texts.status}: </span>
          {texts.statuses[status] ?? status}
        </span>
      )}
      {hasStatus && hasDate && ' · '}
      {hasDate && (
        <span>
          <span className={nameDate ? undefined : 'visually-hidden'}>
            {texts.documentDate}:{' '}
          </span>
          <bdi>{readableDate(source.date, language)}</bdi>
        </span>
      )}
    </p>
  )
}

function Value({ kind, value, unit }) {
  const { language } = usePreferences()
  if (kind === 'text') {
    return (
      <>
        <p className="conflict-value is-text" dir={textDirection(value)}>
          <MixedText text={value} />
        </p>
        {unit && <Unit unit={unit} />}
      </>
    )
  }
  const isPercent = unit === '%'
  const shown =
    kind === 'date' ? readableDate(value, language) : readableNumber(value)
  return (
    <div>
      <p className={`conflict-value is-${kind}`}>
        <bdi>
          {shown}
          {isPercent && '%'}
        </bdi>
      </p>
      {unit && !isPercent && <Unit unit={unit} />}
    </div>
  )
}

function Unit({ unit }) {
  return (
    <p className="conflict-unit">
      <bdi>
        <MixedText text={unit} />
      </bdi>
    </p>
  )
}

// "84000.50" -> "84,000.50". The same digits as the rest of the screen, and
// nothing is rounded. 2026 stays 2026: it can be a year.
function readableNumber(value) {
  const [whole, decimals] = value.split('.')
  const grouped =
    whole.replace('-', '').length > 4
      ? whole.replace(/\B(?=(\d{3})+$)/g, ',')
      : whole
  return decimals ? `${grouped}.${decimals}` : grouped
}

export default ConflictCards
