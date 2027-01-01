import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import Answer from './Answer.jsx'
import ConflictCards, { ConflictTitle } from './ConflictCards.jsx'
import { hasSources } from './hasSources.js'
import Icon from './Icon.jsx'
import MiniAssistant from './MiniAssistant.jsx'
import MixedText from './MixedText.jsx'
import { useDirection, useTexts } from './preferences.jsx'
import { readConflict } from './readConflict.js'
import { textDirection } from './textDirection.js'
import { AiUnavailable, Cautions, NotFound } from './TrustNotes.jsx'
import { canRead } from './useReadAloud.js'
import WaitingReply from './WaitingReply.jsx'
import Warnings from './Warnings.jsx'
import { playReply } from './writeAnswer.js'

function findRobot(reply) {
  return reply.querySelector(':scope > .mini-assistant')
}

// These have their own place. The others are limits of the documents.
const ownPlace = ['llm_unavailable', 'documents_disagree']

// The robot only starts to read when the reply takes longer than this.
const READ_AFTER = 3000 // milliseconds

// One question with its answer. The robot waits where the answer will appear, and
// then sits under the newest answer, on the side where its text starts.
// openSource is the number of the source that is open now, or null.
// A new answer writes itself once. onWritten is called when it is complete.
// hasNoDepartment: explains why a user may find nothing.
// reading is { isOn, notes } if this answer is read aloud, or null. onRead gets
// the element with the warning and the answer.
function Message({
  ref,
  message,
  hasNoDepartment,
  isNewest,
  sourcesOpen,
  openSource,
  onSources,
  onCloseSources,
  onCopy,
  onRetry,
  onWritten,
  reading,
  onRead,
  onStopReading,
}) {
  const texts = useTexts()
  const direction = useDirection() // of our own words, not of the answer
  const { question, reply } = message
  const aiUnavailable = reply?.warnings.includes('llm_unavailable')
  // Without an answer, there is nothing to say about its documents.
  const warnings = aiUnavailable ? [] : (reply?.warnings ?? [])
  const cautions = warnings.filter((code) => !ownPlace.includes(code))
  // With cards, their heading says that the documents disagree. Without them,
  // the yellow message does.
  const conflict = aiUnavailable ? null : readConflict(reply)
  const onlySaysConflict =
    !conflict &&
    !aiUnavailable &&
    (reply?.conflict || warnings.includes('documents_disagree'))

  // Only a new answer writes itself, never an old chat or an error.
  const isError = message.failed || aiUnavailable
  const isNewAnswer = Boolean(message.isNew && reply?.found && !isError)
  const [isWritten, setIsWritten] = useState(false)
  const isWriting = isNewAnswer && isNewest && !isWritten
  // The robot is busy from the question until it is still again.
  const [isRobotDone, setIsRobotDone] = useState(false)
  const [isReading, setIsReading] = useState(false) // it has its page
  const isArriving =
    message.isNew && !message.waiting && isNewest && !isRobotDone
  const replyBox = useRef(null)
  const answer = useRef(null)
  const actions = useRef(null)
  const player = useRef(null)
  const robotPlace = useRef(null) // where it waits, inside the reply

  useLayoutEffect(() => {
    if (!message.waiting) return
    const place = () => {
      const box = replyBox.current.getBoundingClientRect()
      const robot = findRobot(replyBox.current).getBoundingClientRect()
      robotPlace.current = { x: robot.left - box.left, y: robot.top - box.top }
    }
    place()
    setIsWritten(false) // also after "Try again"
    setIsRobotDone(false)
    setIsReading(false)
    const observer = new ResizeObserver(place)
    observer.observe(replyBox.current)
    return () => observer.disconnect()
  }, [message.waiting])

  useEffect(() => {
    if (!message.waiting) return
    const timer = setTimeout(() => setIsReading(true), READ_AFTER)
    return () => clearTimeout(timer)
  }, [message.waiting])

  useLayoutEffect(() => {
    if (!isArriving) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIsWritten(true)
      setIsRobotDone(true)
      return
    }
    const box = replyBox.current.getBoundingClientRect()
    player.current = playReply({
      robot: findRobot(replyBox.current),
      from: {
        x: box.left + robotPlace.current.x,
        y: box.top + robotPlace.current.y,
      },
      chat: replyBox.current.closest('.chat'),
      answer: isWriting ? answer.current : null,
      actions: actions.current,
      isCalm: Boolean(isError),
      onWritten: () => {
        flushSync(() => setIsWritten(true))
        onWritten()
      },
      onDone: () => flushSync(() => setIsRobotDone(true)),
    })
    return () => player.current.stop()
    // It starts once, when the reply arrives.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [isArriving])

  // The next question is asked: this answer is complete and never starts again.
  useEffect(() => {
    if (!isNewest) setIsWritten(true)
  }, [isNewest])

  return (
    <div className="message" ref={ref}>
      <div className="question-line" dir={textDirection(question)}>
        {message.file && (
          <p className="added-file">
            <Icon name="document" />
            <bdi>{message.file.name}</bdi>
          </p>
        )}
        <p className="question-bubble">
          <MixedText text={question} />
        </p>
      </div>

      <div
        ref={replyBox}
        className={message.waiting ? 'reply is-waiting' : 'reply'}
        dir={textDirection(reply?.answer || question)}
      >
        {/* The waiting text and the answer are each read aloud once. */}
        {message.waiting && <WaitingReply />}
        <div className="reply-content" aria-live="polite">
          {message.failed && (
            <p className="error-box" dir={direction}>
              <Icon name="error" />
              {texts.answerFailed}
            </p>
          )}
          {message.noAccess && (
            <p className="no-access" dir={direction}>
              <Icon name="lock" />
              {texts.noAccess}
            </p>
          )}
          {aiUnavailable && <AiUnavailable />}
          <Cautions codes={cautions} />
          {onlySaysConflict && <Warnings codes={['documents_disagree']} />}
          {conflict && <ConflictTitle />}
          {/* When the AI is not available, show only that. */}
          {reply && !aiUnavailable && !reply.found && (
            <NotFound hasNoDepartment={hasNoDepartment} />
          )}
          {reply?.found && !aiUnavailable && (
            <>
              <Answer
                ref={answer}
                text={reply.answer}
                inWords={isNewAnswer}
                onSkip={isWriting ? () => player.current?.finish() : undefined}
                citations={reply.citations}
                openSource={openSource}
                onCitation={onSources}
              />
              {/* After the text is complete, so the robot has room for it. */}
              {conflict && !isWriting && (
                <ConflictCards
                  conflict={conflict}
                  isNew={isNewAnswer}
                  onSource={onSources}
                />
              )}
              {reply.citations.length === 0 && (
                <p
                  className={isWriting ? 'reply-status later' : 'reply-status'}
                  dir={direction}
                >
                  {texts.noSources}
                </p>
              )}
              <div
                ref={actions}
                className={isWriting ? 'answer-actions later' : 'answer-actions'}
                dir={direction}
                inert={isWriting}
              >
                <button
                  type="button"
                  className="copy-button"
                  aria-label={texts.copy}
                  data-tip={texts.copy}
                  onClick={() => onCopy(reply.answer)}
                >
                  <Icon name="copy" />
                </button>
                {canRead && (
                  <button
                    type="button"
                    className="read-button"
                    aria-label={
                      reading?.isOn ? texts.stopReading : texts.readAloud
                    }
                    data-tip={
                      reading?.isOn ? texts.stopReading : texts.readAloud
                    }
                    onClick={() =>
                      reading?.isOn ? onStopReading() : onRead(replyBox.current)
                    }
                  >
                    <Icon name={reading?.isOn ? 'stop' : 'speaker'} />
                  </button>
                )}
                {hasSources(reply) && (
                  <>
                    <span className="actions-line" />
                    <button
                      type="button"
                      className="sources-button"
                      aria-expanded={sourcesOpen}
                      onClick={() =>
                        sourcesOpen ? onCloseSources() : onSources(null)
                      }
                    >
                      <Icon name="document" />
                      {texts.sources} ({reply.citations.length})
                      <Icon name="forward" />
                    </button>
                  </>
                )}
              </div>
              {reading?.notes.map((note) => (
                <p key={note} className="reading-note" dir={direction}>
                  {texts[note]}
                </p>
              ))}
            </>
          )}
          {(message.failed || aiUnavailable) && message.isNew && (
            <button
              type="button"
              className="retry"
              dir={direction}
              onClick={onRetry}
            >
              <Icon name="retry" />
              {texts.askAgain}
            </button>
          )}
        </div>
        {isNewest && (
          <MiniAssistant
            mood={
              isReading && (message.waiting || isArriving) ? 'thinking' : 'still'
            }
          />
        )}
      </div>
    </div>
  )
}

export default Message
