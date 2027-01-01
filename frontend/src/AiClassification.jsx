import { useEffect, useRef, useState } from 'react'
import './AiClassification.css'
import DocumentStatus from './DocumentStatus.jsx'
import { folderLabel } from './folderLabel.js'
import FolderSelect from './FolderSelect.jsx'
import Icon from './Icon.jsx'
import MixedText from './MixedText.jsx'
import { useTexts } from './preferences.jsx'
import Warnings from './Warnings.jsx'

// The AI found no safe folder. The other warnings say something else.
const noFolderCodes = ['no_clear_folder', 'suggestion_not_in_guide']

// The AI card of one document: asks for a folder, shows the suggestion, and
// then how far its filing request is. It can be used on any page.
// It shows one state at a time: ready, loading, an error or a result.
// item comes from itemOf() of useFiling.
// onSuggest asks the AI. onSend(folder) sends a folder the user picked.
// onReview opens the filing request. isEmployee: this user can only look at it.
// Give it a key for each document, so the focus stays when another one opens.
function AiClassification({ item, isEmployee, onSuggest, onSend, onReview }) {
  const texts = useTexts()
  const [folder, setFolder] = useState('')
  const [lastAction, setLastAction] = useState('') // 'suggest' or 'send'
  const heading = useRef(null)
  const wasWorking = useRef(false)
  // isBlocked: there is a pending request that this user cannot see. isRefused: the
  // last try was refused because of a pending request.
  const { reply, approval, decision, working, error } = item
  const { isBlocked, isRefused } = item
  const isRejected = decision?.status === 'rejected'
  const isFiled = Boolean(decision) && !isRejected
  const hasRequest = Boolean(approval) && !isRejected
  const aiFailed =
    !isBlocked && Boolean(reply?.warnings.includes('llm_unavailable'))
  const hasFailed = !working && !hasRequest && Boolean(error || aiFailed)
  const hasResult = !working && hasRequest
  const suggestion = hasResult
    ? (approval.suggestion ?? reply?.suggestion)
    : null
  // After a rejection the reply can be older than it, when the user had picked
  // the rejected folder. Then it only counts after the AI answered again.
  const isNewReply =
    lastAction === 'send' || (lastAction === 'suggest' && !working && !error)
  const isCurrentReply =
    !approval || (isRejected && (!approval.byUser || isNewReply))
  // The AI had no safe suggestion, so the user must pick a folder.
  const mustChoose = Boolean(
    reply &&
      !reply.suggestion &&
      !aiFailed &&
      isCurrentReply &&
      !isBlocked,
  )
  const canSuggest = !hasRequest && !mustChoose && !isBlocked

  // The button that was pressed can be gone when the answer is there.
  useEffect(() => {
    if (wasWorking.current && !working) heading.current.focus()
    wasWorking.current = Boolean(working)
  }, [working])

  // The folder to show: the final one, the suggested one or the requested one.
  let shownFolder = null
  let folderLabel = ''
  if (hasResult && isFiled) {
    shownFolder = decision.folder
    folderLabel = texts.finalFolder
  } else if (suggestion) {
    shownFolder = suggestion.folder
    folderLabel = texts.recommendedFolder
  } else if (hasResult) {
    shownFolder = approval.folder
    folderLabel = texts.requestedFolder
  }

  let reviewLabel = isEmployee ? texts.seeRequest : texts.goToApproval
  if (decision) reviewLabel = texts.seeDecision

  // Shown first, or below the new choice when it is only history.
  const rejection = isRejected && !working && !hasFailed && (
    <div className="ai-notice">
      {mustChoose && (
        <p className="ai-label">
          {texts.previousRequest}:{' '}
          <bdi dir="ltr">{folderLabel(approval.folder)}</bdi>
        </p>
      )}
      <DocumentStatus status="rejected" />
      <p>
        {decision.reason ? (
          <>
            {texts.reason}: <bdi>{decision.reason}</bdi>
          </>
        ) : (
          texts.rejectedHelp
        )}
      </p>
    </div>
  )

  return (
    <section className="ai-panel" aria-labelledby="ai-panel">
      <div className="ai-header">
        <span className="ai-header-icon">
          <Icon name="sparkle" />
        </span>
        <div>
          <h2 id="ai-panel" ref={heading} tabIndex={-1}>
            {texts.aiClassification}
          </h2>
          <p>{texts.aiClassificationHelp}</p>
        </div>
      </div>

      <div className="ai-body">
        <div className="ai-status" aria-live="polite">
          {working && (
            <p className="ai-loading">
              <Icon name="spinner" />
              {mustChoose ? texts.loading : texts.aiWorking}
            </p>
          )}
          {hasFailed && error && (
            <p className="ai-error">
              <Icon name="error" />
              {texts[error]}
            </p>
          )}
          {mustChoose && isRejected && !working && !error && (
            <p className="warning">
              <Icon name="warning" />
              {texts.noSafeFolder}
            </p>
          )}
          {(mustChoose || (aiFailed && !hasRequest)) && !working && !error && (
            <Warnings
              codes={
                isRejected
                  ? reply.warnings.filter((code) => !noFolderCodes.includes(code))
                  : reply.warnings
              }
            />
          )}
          {((hasResult && !decision) || (isBlocked && !working)) && (
            <p className="ai-pending">
              <Icon name="clock" />
              {isRefused ? texts.alreadyRequested : texts.awaitingApproval}
            </p>
          )}
        </div>

        {!mustChoose && rejection}
        {canSuggest && !isRejected && !working && !hasFailed && (
          <div className="ai-ready">
            <h3>{texts.readyToClassify}</h3>
            <p>{texts.readyToClassifyHelp}</p>
          </div>
        )}

        {shownFolder && (
          <div>
            <p className="ai-label">{folderLabel}</p>
            <FolderCard folder={shownFolder}>
              {isFiled && texts.simulation}
              {!isFiled && approval?.byUser && texts.chosenByYou}
            </FolderCard>
          </div>
        )}
        {suggestion && !isFiled && (
          <>
            {suggestion.reason && (
              <div className="ai-reason">
                <h3>{texts.whyThisFolder}</h3>
                <p>
                  <bdi>
                    <MixedText text={suggestion.reason} />
                  </bdi>
                </p>
              </div>
            )}
            <Facts suggestion={suggestion} hasReason={false} />
          </>
        )}

        {canSuggest && (
          <button
            type="button"
            className="primary"
            onClick={() => {
              setLastAction('suggest')
              onSuggest()
            }}
            disabled={working}
          >
            <Icon name="sparkle" />
            {hasFailed ? texts.retrySuggestion : texts.suggestFolder}
          </button>
        )}
        {/* We do not hear when the request of someone else is decided. */}
        {isBlocked && (
          <button
            type="button"
            className="ai-secondary"
            onClick={onSuggest}
            disabled={working}
          >
            {texts.retrySuggestion}
          </button>
        )}
        {mustChoose && (
          <>
            <FolderSelect
              label={texts.folder}
              value={folder}
              onChange={setFolder}
              disabled={working}
            />
            <button
              type="button"
              className="primary"
              onClick={() => {
                setLastAction('send')
                onSend(folder)
              }}
              disabled={working || !folder}
            >
              {hasFailed ? texts.retrySuggestion : texts.sendForApproval}
            </button>
          </>
        )}
        {mustChoose && rejection}
        {approval && !working && !hasFailed && (
          <button type="button" className="ai-secondary" onClick={onReview}>
            {reviewLabel}
          </button>
        )}
      </div>
    </section>
  )
}

// "/Training/Reports": the folder, and the folders it is in.
function FolderCard({ folder, children }) {
  const parts = folder.split('/').filter(Boolean)
  return (
    <div className="ai-folder">
      <span className="ai-folder-icon">
        <Icon name="folder" />
      </span>
      <div>
        <h3>
          <bdi dir="ltr">{parts.at(-1)}</bdi>
        </h3>
        {parts.length > 1 && (
          <p>
            <bdi dir="ltr">{folderLabel(folder)}</bdi>
          </p>
        )}
        {children && <p>{children}</p>}
      </div>
    </div>
  )
}

// What the AI said about a document. hasReason false: the reason is shown
// somewhere else.
export function Facts({ suggestion, hasReason = true }) {
  const texts = useTexts()
  return (
    <dl className="facts">
      <div>
        <dt>{texts.category}</dt>
        <dd>
          <bdi>{suggestion.category}</bdi>
        </dd>
      </div>
      <div>
        <dt>{texts.department}</dt>
        <dd>
          <bdi>{suggestion.department}</bdi>
        </dd>
      </div>
      <div>
        <dt>{texts.tags}</dt>
        <dd>
          <bdi>
            <MixedText text={suggestion.tags.join(', ')} />
          </bdi>
        </dd>
      </div>
      {hasReason && (
        <div>
          <dt>{texts.reason}</dt>
          <dd>
            <bdi>
              <MixedText text={suggestion.reason} />
            </bdi>
          </dd>
        </div>
      )}
    </dl>
  )
}

export default AiClassification
