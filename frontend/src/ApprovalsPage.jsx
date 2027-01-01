import { useEffect, useRef, useState } from 'react'
import { Facts } from './AiClassification.jsx'
import { SHOW_HISTORY } from './api.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import DecidedRequest from './DecidedRequest.jsx'
import DocumentStatus from './DocumentStatus.jsx'
import {
  ChangeFolderButton,
  FolderComparison,
  FolderEditor,
} from './FolderChange.jsx'
import FolderPath from './FolderPath.jsx'
import FolderSection from './FolderSection.jsx'
import Icon from './Icon.jsx'
import { localDate } from './localDate.js'
import MixedText from './MixedText.jsx'
import PageState from './PageState.jsx'
import { useTexts } from './preferences.jsx'
import RequestTimeline from './RequestTimeline.jsx'
import SplitView, { useOpenRow } from './SplitView.jsx'
import './ApprovalsPage.css'

function statusOf({ decision }) {
  return decision?.status ?? 'pending'
}

// The filing requests. A manager or an admin (canDecide) sees the ones of
// everyone, and approves the folder, picks another one or rejects the request.
// The others see their own
// requests since they signed in, and that these wait for a manager.
// With a saved history (SHOW_HISTORY) there are two tabs: the pending requests and
// the decided ones.
function ApprovalsPage({
  canDecide,
  filing,
  pickedId,
  onPick,
  onClassify,
  onDeciding,
  onSaved,
}) {
  const texts = useTexts()
  const { loadRequests } = filing
  // A request that was picked on another page can be in the history.
  const [tab, setTab] = useState(
    filing.requests[pickedId]?.decision ? 'history' : 'pending',
  )
  const [decidedCount, setDecidedCount] = useState(0) // since the page opened
  // Why a decision was not possible: { title, text }, or null.
  const [message, setMessage] = useState(null)
  const tabs = useRef(null)
  const latestPick = useRef(pickedId)
  const isHistory = SHOW_HISTORY && tab === 'history'
  const requests = requestsIn(filing.requests, SHOW_HISTORY && tab)
  const openId = useOpenRow(requests, pickedId)
  // Only who can decide has a list of pending requests that does not need the history.
  const needsHistory = SHOW_HISTORY && (isHistory || !canDecide)
  const state = needsHistory ? filing.historyState : filing.requestsState
  const isLoading = state === 'loading' && requests.length === 0
  const hasFailed = state === 'failed'
  // What we already know stays when only the history fails.
  const hasList = requests.length > 0 && (!hasFailed || needsHistory)
  const hasOpen = hasList && openId !== null

  const isEmpty = state === 'ready' && requests.length === 0

  let help = canDecide ? texts.approvalsHelpManager : texts.approvalsHelp
  if (SHOW_HISTORY && !canDecide) help = texts.approvalsHelpOwn

  // Load the list again each time the page opens.
  useEffect(() => {
    loadRequests()
  }, [loadRequests])

  useEffect(() => {
    latestPick.current = pickedId
  }, [pickedId])

  // A decided request moves to the history, and its buttons are gone.
  useEffect(() => {
    if (decidedCount > 0 && document.activeElement === document.body) {
      tabs.current?.querySelector('[aria-pressed="true"]').focus()
    }
  }, [decidedCount])

  async function handleDecide(choice) {
    const id = openId
    const { title } = filing.requests[id].document
    setMessage(null)
    onDeciding()
    const result = await filing.decide(id, choice)
    if (!result) return
    if (result === 'saved') onSaved()
    else setMessage({ title, text: result })
    if (!SHOW_HISTORY) return
    // null: the first request, which opens by itself on a wide screen
    const isStillOpen = [id, null].includes(latestPick.current)
    if (result === 'alreadyDecided' && isStillOpen) {
      // Show what was really decided.
      setTab('history')
      onPick(id)
    } else if (latestPick.current === id) onPick(null)
    setDecidedCount((current) => current + 1)
  }

  function handlePick(id) {
    setMessage(null)
    onPick(id)
  }

  return (
    <main className={`page dp-page ap-page${hasOpen ? ' has-open' : ''}`}>
      <h1>{texts.approvals}</h1>
      <p className="page-help">{help}</p>
      {SHOW_HISTORY && (
        <div className="ap-tabs">
          <div
            className="switch"
            role="group"
            aria-label={texts.requests}
            ref={tabs}
          >
            {['pending', 'history'].map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={tab === name}
                onClick={() => {
                  setTab(name)
                  handlePick(null)
                }}
              >
                {name === 'history' ? texts.historyTab : texts.pendingTab}
              </button>
            ))}
          </div>
        </div>
      )}
      {message && (
        <p className="ap-notice is-blue ap-message" role="alert">
          <Icon name="error" />
          <span>
            <strong>
              <bdi>
                <MixedText text={message.title} />
              </bdi>
            </strong>
            {texts[message.text]}
          </span>
        </p>
      )}
      {(isLoading || hasFailed) && (
        <PageState
          error={
            hasFailed && (isHistory ? texts.historyFailed : texts.requestsFailed)
          }
          onRetry={loadRequests}
        />
      )}
      {isEmpty && isHistory && (
        <div className="empty">
          <p>{texts.noHistory}</p>
        </div>
      )}
      {isEmpty && !isHistory && (
        <NoPending canDecide={canDecide} onDocuments={onClassify} />
      )}
      {hasList && (
        <SplitView
          key={tab}
          label={isHistory ? texts.historyTab : texts.requests}
          rows={requests.map((request) => ({
            id: request.id,
            title: request.document.title,
            status: statusOf(request),
            folder: request.decision?.folder ?? request.folder,
          }))}
          pickedId={openId}
          onPick={handlePick}
          emptyText={texts.pickRequest}
        >
          {isHistory && openId !== null && (
            <DecidedRequest key={openId} request={filing.requests[openId]} />
          )}
          {!isHistory && openId !== null && (
            <Request
              key={openId}
              request={filing.requests[openId]}
              canDecide={canDecide}
              onDecide={handleDecide}
            />
          )}
        </SplitView>
      )}
    </main>
  )
}

// Nothing waits for a decision. Only the words depend on the role.
function NoPending({ canDecide, onDocuments }) {
  const texts = useTexts()
  const { title, help } = canDecide ? texts.noPendingToReview : texts.noPendingOwn
  return (
    <section className="ap-empty">
      <span className="ap-empty-icon">
        <Icon name="approve" />
      </span>
      <h2>{title}</h2>
      <p>{help}</p>
      <button type="button" className="primary" onClick={onDocuments}>
        {texts.viewDocuments}
      </button>
    </section>
  )
}

// inTab: 'pending', 'history', or false for all of them together.
function requestsIn(requests, inTab) {
  const all = Object.values(requests)
  if (!inTab) return all
  if (inTab === 'pending') return all.filter((one) => !one.decision)
  // The newest decision first. One without a time comes last.
  const time = (one) => Date.parse(one.decision.at) || 0
  return all
    .filter((one) => one.decision)
    .sort((a, b) => time(b) - time(a) || b.id - a.id)
}

function Request({ request, canDecide, onDecide }) {
  const texts = useTexts()
  const { suggestion, decision, working, error, lastChoice } = request
  // The backend refused the original folder, so another one is needed.
  const isOriginalWrong =
    error === 'folderNotInGuide' && !lastChoice.folder && !decision
  // Another folder that the manager picked. It is only sent when they approve.
  const [picked, setPicked] = useState('')
  const [draft, setDraft] = useState('') // the one in the menu
  // true, false, or null: only when another folder is needed.
  const [isEditing, setIsEditing] = useState(null)
  const [reason, setReason] = useState('') // why it is rejected
  // 'approve', 'change', 'reject' or null
  const [asking, setAsking] = useState(null)
  const heading = useRef(null)
  const panel = useRef(null)
  const nextFocus = useRef(null) // what to focus when it is on the page
  const wasWorking = useRef(false)
  const status = statusOf(request)
  const isApproved = Boolean(decision) && decision.status !== 'rejected'
  const isWaiting = !decision && !canDecide
  const hasTimeline = SHOW_HISTORY && Boolean(request.requestedBy)
  const canChange = canDecide && !decision
  const showsPicked = canChange && picked !== ''
  const isChoosing = canChange && (isEditing ?? isOriginalWrong)
  // An error about a folder only shows while that folder is the one to approve.
  const isOldError =
    error === 'folderNotInGuide' && (lastChoice.folder ?? '') !== picked
  const errorText = error && !isOldError && texts[error]

  // The button that was pressed is gone after a decision. When the original
  // folder was refused, the manager can pick another one at once.
  useEffect(() => {
    if (wasWorking.current && !working) {
      const menu = isOriginalWrong && panel.current.querySelector('select')
      ;(menu || heading.current).focus()
    }
    wasWorking.current = Boolean(working)
  }, [working, isOriginalWrong])

  useEffect(() => {
    if (!nextFocus.current) return
    panel.current.querySelector(nextFocus.current)?.focus()
    nextFocus.current = null
  }, [isChoosing, picked])

  function openEditor() {
    nextFocus.current = 'select'
    setDraft(picked)
    setIsEditing(true)
  }

  // folder: the one to approve from now on, '' = the original one.
  function closeEditor(folder) {
    nextFocus.current = '.ap-change-folder'
    setPicked(folder)
    setDraft('')
    setIsEditing(false)
  }

  // Who picked the requested folder. For a request of someone else the backend
  // does not say it, and then we do not either.
  let origin = null
  if (suggestion) origin = texts.suggestedByAi
  if (request.byUser) origin = texts.chosenByYou

  // What the small window says, and what it sends to the backend.
  const questions = {
    approve: {
      title: texts.confirmApprove,
      label: texts.approve,
      choice: {},
    },
    change: {
      title: texts.confirmChange,
      label: texts.approveSelected,
      choice: { folder: picked },
    },
    reject: {
      title: texts.confirmReject,
      label: texts.reject,
      choice: { reject: true, reason: reason.trim() || undefined },
    },
  }
  const asked = questions[asking]

  return (
    <>
      <article className="dp-panel ap-details" ref={panel}>
        <header className="ap-header">
          <span className="dp-details-icon">
            <Icon name="document" />
          </span>
          <div>
            <h2 ref={heading} tabIndex={-1}>
              <bdi>
                <MixedText text={request.document.title} />
              </bdi>
            </h2>
            {/* The timeline or the notice below already says that it waits. */}
            {!isWaiting && <DocumentStatus status={status} />}
          </div>
        </header>

        <div className="ap-body">
          <div className="ap-outcome" aria-live="polite">
            {isWaiting && !hasTimeline && (
              <p className="ap-notice is-blue">
                <Icon name="clock" />
                {texts.awaitingApproval}
              </p>
            )}
            {isApproved && (
              <p className="ap-notice is-green">
                <Icon name="check" />
                <span>
                  <strong>{texts.statuses[decision.status]}</strong>
                  {texts.simulation}
                </span>
              </p>
            )}
            {decision?.status === 'rejected' && (
              <p className="ap-notice is-red">
                <Icon name="close" />
                <span>
                  <strong>{texts.statuses.rejected}</strong>
                  {decision.reason ? (
                    <>
                      {texts.reason}: <bdi>{decision.reason}</bdi>
                    </>
                  ) : (
                    texts.rejectedHelp
                  )}
                </span>
              </p>
            )}
          </div>

          {isApproved && (
            <FolderSection title={texts.finalFolder} folder={decision.folder}>
              {decision.status === 'approved' && origin}
            </FolderSection>
          )}
          {decision?.status !== 'approved' && !isChoosing && !showsPicked && (
            <FolderSection
              title={texts.requestedFolder}
              folder={request.folder}
              action={
                canChange && (
                  <ChangeFolderButton onClick={openEditor} disabled={working} />
                )
              }
            >
              {origin}
            </FolderSection>
          )}
          {(isChoosing || showsPicked) && (
            <section className="ap-section">
              <h3>{texts.requestedFolder}</h3>
              {isChoosing ? (
                <FolderEditor
                  folder={request.folder}
                  draft={draft}
                  error={isOriginalWrong && errorText}
                  onDraft={setDraft}
                  onUse={() => closeEditor(draft)}
                  onCancel={() => closeEditor(picked)}
                />
              ) : (
                <FolderComparison
                  folder={request.folder}
                  picked={picked}
                  onRestore={() => closeEditor('')}
                  onChange={openEditor}
                  disabled={working}
                />
              )}
            </section>
          )}

          {((request.requestedBy && !SHOW_HISTORY) || suggestion) && (
            <div className="ap-facts">
              {request.requestedBy && !SHOW_HISTORY && (
                <dl className="facts">
                  <div>
                    <dt>{texts.requestedBy}</dt>
                    <dd>
                      <bdi>{request.requestedBy}</bdi>
                    </dd>
                  </div>
                  {request.requestedAt && (
                    <div>
                      <dt>{texts.date}</dt>
                      <dd>
                        <bdi dir="ltr">{localDate(request.requestedAt)}</bdi>
                      </dd>
                    </div>
                  )}
                </dl>
              )}
              {suggestion && <Facts suggestion={suggestion} hasReason={false} />}
            </div>
          )}

          {suggestion?.reason && (
            <section className="ap-section">
              <h3>{texts.reasonForFiling}</h3>
              <p>
                <bdi>
                  <MixedText text={suggestion.reason} />
                </bdi>
              </p>
            </section>
          )}
          {hasTimeline && <RequestTimeline request={request} />}
        </div>

        {canDecide && !decision && !isChoosing && (
          <footer className="ap-footer">
            <div className="ap-progress" aria-live="polite">
              {working && (
                <p className="waiting">
                  <Icon name="spinner" />
                  {texts.loading}
                </p>
              )}
              {errorText && (
                <p className="field-error">
                  <Icon name="error" />
                  {errorText}
                </p>
              )}
            </div>
            <div className="ap-actions">
              <button
                type="button"
                className={`primary${picked ? ' is-long' : ''}`}
                onClick={() => setAsking(picked ? 'change' : 'approve')}
                disabled={working}
              >
                {picked ? texts.approveSelected : texts.approve}
              </button>
              <button
                type="button"
                className="ap-reject"
                onClick={() => setAsking('reject')}
                disabled={working}
              >
                {texts.reject}
              </button>
            </div>
          </footer>
        )}
      </article>

      {asked && (
        <ConfirmDialog
          title={asked.title}
          help={texts.decisionHelp}
          confirmLabel={asked.label}
          isDanger={asking === 'reject'}
          field={
            asking === 'reject' && (
              <label className="reason-field">
                {texts.reasonOptional}
                <textarea
                  data-autofocus
                  rows={2}
                  maxLength={300} // the limit of the backend
                  dir="auto"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
            )
          }
          onConfirm={() => {
            setAsking(null)
            setIsEditing(null)
            onDecide(asked.choice)
          }}
          onClose={() => setAsking(null)}
        >
          <div className="ap-question">
            <strong>
              <bdi>
                <MixedText text={request.document.title} />
              </bdi>
            </strong>
            <div>
              <p className="ap-folder-label">
                {asking === 'change'
                  ? texts.originalFolder
                  : texts.requestedFolder}
              </p>
              <FolderPath folder={request.folder} />
            </div>
            {asking === 'change' && (
              <div>
                <p className="ap-folder-label">{texts.selectedFolder}</p>
                <FolderPath folder={picked} />
              </div>
            )}
          </div>
        </ConfirmDialog>
      )}
    </>
  )
}

export default ApprovalsPage
