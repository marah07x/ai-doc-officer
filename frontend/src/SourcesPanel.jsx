import { Fragment, useEffect, useRef } from 'react'
import { answerSentence } from './answerSentence.js'
import { SHOW_DEPARTMENTS } from './api.js'
import Icon from './Icon.jsx'
import MixedText from './MixedText.jsx'
import { isMissing } from './orDash.js'
import Passage from './Passage.jsx'
import { usePreferences, useTexts } from './preferences.jsx'
import { samePhrases } from './samePhrases.js'
import { readableDate, shownStatus } from './sourceFacts.js'
import StatusLabel from './StatusLabel.jsx'
import { textDirection } from './textDirection.js'
import { useDepartmentName } from './useDepartmentName.js'

// The sources of one answer: what the answer says, and below it the document with
// the words that support it. On a big screen it is next to the chat, on a
// smaller screen it covers the chat.
// target.number is the citation that was clicked, or null.
// target.closing is true while the panel slides away.
function SourcesPanel({ reply, target, isWide, onClose, onOpenFile }) {
  const texts = useTexts()
  const panel = useRef(null)
  const list = useRef(null)

  // Show the clicked source.
  useEffect(() => {
    if (target.closing || target.number === null) return
    const source = list.current.querySelector(
      `[data-number="${target.number}"]`,
    )
    if (!source) return
    const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    source.focus({ preventScroll: true })
    list.current.scrollTo({
      top: source.offsetTop - 16,
      behavior: isCalm ? 'instant' : 'smooth',
    })
  }, [target])

  // When the panel covers the chat, the keyboard focus must move into it.
  useEffect(() => {
    if (!isWide && !panel.current.contains(document.activeElement)) {
      panel.current.focus({ preventScroll: true })
    }
  }, [isWide])

  return (
    <>
      {!isWide && !target.closing && (
        <div className="sources-backdrop" onClick={onClose} />
      )}
      <aside
        ref={panel}
        id="sources"
        className={target.closing ? 'sources closing' : 'sources'}
        aria-label={texts.sources}
        tabIndex={-1}
        inert={Boolean(target.closing)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose()
        }}
      >
        <div className="sources-inner">
          <div className="sources-head">
            <h2>
              {texts.sources} <span>({reply.citations.length})</span>
            </h2>
            {/* Only on phones. Elsewhere the panel button closes it. */}
            <button
              type="button"
              className="icon-button"
              aria-label={texts.closeSources}
              title={texts.closeSources}
              onClick={onClose}
            >
              <Icon name="close" />
            </button>
          </div>

          <div
            key={target.index}
            ref={list}
            className="sources-list"
            tabIndex={0}
            role="group"
            aria-label={texts.sources}
          >
            <div className="sources-content">
              {reply.citations.length === 0 && <p>{texts.noSources}</p>}
              {/* The numbers can skip, for example 1, 2, 3, 5. Always show the
                  source's own number, never its position in the list. */}
              {reply.citations.map((source) => (
                <Source
                  key={source.number}
                  source={source}
                  sentence={answerSentence(reply.answer, source.number)}
                  // With one source, it is clear which one was clicked.
                  isPicked={
                    source.number === target.number && reply.citations.length > 1
                  }
                  onOpenFile={onOpenFile}
                />
              ))}
            </div>
            {reply.other_versions.length > 0 && (
              <OtherVersions versions={reply.other_versions} />
            )}
          </div>
        </div>
      </aside>
    </>
  )
}

// sentence is what the answer says, or null when there is no clear sentence.
function Source({ source, sentence, isPicked, onOpenFile }) {
  const texts = useTexts()
  const departmentName = useDepartmentName()
  const passage = source.passage ?? ''
  const phrases = samePhrases(sentence ?? '', passage)
  // null = shared. Not there at all = the backend did not say it.
  const hasAccess = SHOW_DEPARTMENTS && source.department !== undefined
  return (
    <article
      data-number={source.number}
      tabIndex={-1}
      className={isPicked ? 'source picked' : 'source'}
      aria-label={`${texts.source} ${source.number}: ${source.title}`}
    >
      {sentence && (
        <div className="answer-says">
          <p className="source-label">{texts.answerSays}</p>
          <p className="answer-text" dir={textDirection(sentence)}>
            <MarkedText text={sentence} places={phrases.first} as="strong" />
          </p>
        </div>
      )}
      <div className="source-card">
        <header className="source-head">
          <div className="source-top">
            <span className="source-icon">
              <Icon name="fileText" />
            </span>
            <div className="source-name">
              <h3>
                <bdi>
                  <MixedText text={source.title} />
                </bdi>
              </h3>
              <p>
                {texts.source} {source.number}
              </p>
            </div>
            <StatusLabel status={shownStatus(source.status)} />
          </div>
          <Details source={source} />
        </header>

        <div className="source-evidence">
          {passage && (
            <>
              <p className="source-label">{texts.supportingEvidence}</p>
              <Passage text={passage} lines={6} extra={2}>
                <MarkedText text={passage} places={phrases.second} as="mark" />
              </Passage>
            </>
          )}
          {(hasAccess || !isMissing(source.source)) && (
            <div className="source-access">
              {hasAccess && (
                <p>
                  <Icon name="users" />
                  {source.department ? (
                    <span>
                      {texts.visibleTo}{' '}
                      <bdi>{departmentName(source.department)}</bdi>
                    </span>
                  ) : (
                    <span>{texts.visibleToAll}</span>
                  )}
                </p>
              )}
              {!isMissing(source.source) && (
                <p>
                  <Icon name="folder" />
                  <span>
                    {texts.folderLocation} <bdi>{source.source}</bdi>
                  </span>
                </p>
              )}
            </div>
          )}
          <button
            type="button"
            className="open-original"
            aria-label={`${texts.openOriginalDocument}: ${source.title}`}
            onClick={() => onOpenFile(source)}
          >
            <Icon name="open" />
            {texts.openOriginalDocument}
          </button>
        </div>
      </div>
    </article>
  )
}

// The text with some of its phrases in another element.
// places: { start, end } of each phrase, in order.
function MarkedText({ text, places, as: Tag }) {
  return (
    <>
      {places.map(({ start, end }, index) => (
        <Fragment key={start}>
          <MixedText text={text.slice(places[index - 1]?.end ?? 0, start)} />
          <Tag>
            <MixedText text={text.slice(start, end)} />
          </Tag>
        </Fragment>
      ))}
      <MixedText text={text.slice(places.at(-1)?.end ?? 0)} />
    </>
  )
}

// The version, the date and the page. Only what we know: a Word file has no page.
function Details({ source }) {
  const texts = useTexts()
  const { language } = usePreferences()
  // CAVT's own files have a label like "0.2" and not a version number.
  const version = isMissing(source.version_label)
    ? source.version
    : source.version_label
  const details = [
    !isMissing(version) && (
      <span key="version">
        {texts.version} <bdi>{version}</bdi>
      </span>
    ),
    !isMissing(source.date) && (
      <span key="date">
        <span className="visually-hidden">{texts.date}: </span>
        <bdi>{readableDate(source.date, language)}</bdi>
      </span>
    ),
    !isMissing(source.page) && (
      <span key="page">
        {texts.page} <bdi>{source.page}</bdi>
      </span>
    ),
  ].filter(Boolean)
  if (details.length === 0) return null
  return (
    <p className="source-details">
      {details.map((detail, index) => (
        <Fragment key={detail.key}>
          {index > 0 && ' · '}
          {detail}
        </Fragment>
      ))}
    </p>
  )
}

function OtherVersions({ versions }) {
  const texts = useTexts()
  return (
    <details className="other-versions">
      <summary>
        {texts.otherVersions} ({versions.length})
        <Icon name="chevronDown" />
      </summary>
      <div className="other-versions-body">
        <p>{texts.otherVersionsHelp}</p>
        <ul>
          {versions.map((version) => (
            <li key={version.document_id}>
              <Icon name="fileClock" />
              <div className="other-version">
                <h3>
                  <bdi>
                    <MixedText text={version.title} />
                  </bdi>
                </h3>
                <Details source={version} />
              </div>
              <StatusLabel status={shownStatus(version.status)} />
            </li>
          ))}
        </ul>
      </div>
    </details>
  )
}

export default SourcesPanel
