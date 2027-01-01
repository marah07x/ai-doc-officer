import { useEffect, useRef, useState } from 'react'
import AiClassification from './AiClassification.jsx'
import { getDepartments, SHOW_DEPARTMENTS } from './api.js'
import DepartmentSelect from './DepartmentSelect.jsx'
import DocumentDetails from './DocumentDetails.jsx'
import DocumentList from './DocumentList.jsx'
import './DocumentsPage.css'
import FileViewer from './FileViewer.jsx'
import { findText } from './findText.js'
import Icon from './Icon.jsx'
import PageState from './PageState.jsx'
import { useTexts } from './preferences.jsx'
import { useOpenRow } from './SplitView.jsx'
import { useUnsaved } from './unsavedChanges.js'
import { useAccessName } from './useDepartmentName.js'

// The status in the list. A document that needs filing shows how far that is.
function statusOf(document, { approval, decision, isBlocked }) {
  if (document.status !== 'unknown') return document.status
  if (isBlocked) return 'pending'
  if (decision?.status === 'approved') return 'folderApproved'
  return decision?.status ?? (approval ? 'pending' : 'needsFiling')
}

// The documents this user may see, and their filing (from useFiling).
// tab is 'all', 'filing' (still needs a folder) or 'pending' (waits for a
// manager).
// An admin sees all documents, and can change the department of each one.
// canDecide: a manager or an admin, who gets the requests of everyone.
// leaveFirst(action): does the action, or first asks when something is not saved.
// hasNoDepartment: true when this user only sees shared documents.
function DocumentsPage({
  canDecide,
  isAdmin,
  hasNoDepartment,
  filing,
  tab,
  onTab,
  pickedId,
  onPick,
  onReview,
  onSaved,
  leaveFirst,
  onMustLogIn,
}) {
  const texts = useTexts()
  const accessName = useAccessName()
  const { documents, load, loadRequests, itemOf } = filing
  const [words, setWords] = useState('')
  const [filter, setFilter] = useState('') // '' = all departments
  const [departments, setDepartments] = useState(null) // only for an admin
  const [departmentsFailed, setDepartmentsFailed] = useState(false)
  const [attempt, setAttempt] = useState(0) // goes up to load again
  const [file, setFile] = useState(null) // the document whose file is open
  // The access of one document that is changed but not saved, or null:
  // { id, access }. That document stays open until it is saved or cancelled.
  const [draft, setDraft] = useState(null)
  useUnsaved(draft ? 'unsaved' : null)
  const list = useRef(null)
  const details = useRef(null)
  const lastOpen = useRef(null)
  const hasFailed = departmentsFailed || filing.loadFailed
  const isEmployee = !canDecide

  // Load the list again each time the page opens.
  useEffect(() => {
    load()
    loadRequests()
  }, [load, loadRequests])

  useEffect(() => {
    if (!isAdmin) return
    let isCurrent = true

    async function loadDepartments() {
      try {
        const all = await getDepartments()
        if (isCurrent) setDepartments(all)
      } catch (error) {
        if (!isCurrent) return
        if (error.mustLogIn) onMustLogIn()
        else setDepartmentsFailed(true)
      }
    }

    loadDepartments()
    return () => {
      isCurrent = false
    }
  }, [isAdmin, attempt, onMustLogIn])

  // The documents without a folder come first: there is something to do.
  const isUnfiled = (one) => one.status === 'unknown'
  const all = (documents ?? []).toSorted((a, b) => isUnfiled(b) - isUnfiled(a))
  const toFile = all.filter(filing.needsFiling)
  // Without the saved history, an employee only has the requests they made since
  // they signed in. All of them count, also when the document has its folder now.
  const isSessionOnly = isEmployee && !filing.hasHistory
  const pending = all.filter(
    isSessionOnly ? (one) => itemOf(one.id).approval : filing.isPending,
  )
  const inTab = { all, filing: toFile, pending }[tab]
  const isFound = (one) => !words.trim() || findText(one.title, words)
  // A document can be shared and also have a department: then it is in both.
  const isInFilter = (one) => {
    if (!filter) return true
    if (filter === 'shared') return one.is_shared
    return String(one.department?.id) === filter
  }
  const matches = inTab.filter(
    (one) => isFound(one) && isInFilter(one),
  )
  // The picked document stays in the list after it changed, also when it does
  // not fit any more. Otherwise it would disappear under the mouse.
  const shown = all.filter(
    (one) =>
      matches.includes(one) ||
      (one.id === pickedId && isFound(one)) ||
      one.id === draft?.id,
  )
  const openId = useOpenRow(shown, draft?.id ?? pickedId)
  const openDocument = shown.find((one) => one.id === openId)

  // Another document, or null for the list.
  function pickOther(id) {
    if (id === openId) {
      onPick(id)
      return
    }
    leaveFirst(() => {
      setDraft(null)
      onPick(id)
    })
  }

  // A small screen shows the list or the details: move the focus along.
  useEffect(() => {
    if (!window.matchMedia('(max-width: 899px)').matches) return
    if (openId !== null) {
      details.current?.focus({ preventScroll: true })
      // The page can still be scrolled down to the row that was pressed.
      details.current?.closest('.page').scrollTo(0, 0)
    } else if (lastOpen.current !== null) {
      // The row can be gone, for example when it no longer needs filing.
      const row =
        list.current?.querySelector(`[data-id="${lastOpen.current}"]`) ??
        list.current?.querySelector('.dp-item, input')
      row?.focus()
    }
    lastOpen.current = openId
  }, [openId])

  // On a wide screen the details scroll by themselves: show the next document
  // from its top.
  useEffect(() => {
    details.current?.scrollTo(0, 0)
  }, [openId])

  let help = texts.documentsHelpShort
  if (SHOW_DEPARTMENTS) help = texts.documentsHelp
  if (isAdmin) help = texts.documentsHelpAdmin
  if (hasNoDepartment) help = texts.noDepartmentHelp

  let pendingName = texts.pendingApproval
  if (isEmployee) pendingName = texts.ownPendingRequests
  if (isSessionOnly) pendingName = texts.ownRequests
  const listNames = {
    all: texts.documents,
    filing: texts.needsFilingTab,
    pending: pendingName,
  }
  let emptyText = texts.noDocumentsYet
  if (tab === 'filing') emptyText = texts.noDocuments
  if (tab === 'pending') {
    emptyText = texts.noPendingDocuments
    if (isEmployee) emptyText = texts.noOwnPendingRequests
    if (isSessionOnly) emptyText = texts.noOwnRequests
  }
  if (words.trim() || filter) emptyText = texts.noDocumentMatches

  // A number that also chooses what the list shows. help: what it counts.
  function overviewCard(name, icon, color, label, number, help) {
    return (
      <button
        type="button"
        className="dp-card"
        aria-pressed={tab === name}
        aria-describedby={help && 'dp-card-help'}
        title={help}
        onClick={() => onTab(name)}
      >
        <span>
          <strong>{number}</strong>
          {label}
        </span>
        <span className={`dp-card-icon is-${color}`}>
          <Icon name={icon} />
        </span>
      </button>
    )
  }

  // For a manager or an admin the requests come from GET /approvals, and that can
  // fail. For the others they come from the history, if there is one.
  const isPendingKnown = canDecide
    ? filing.requestsState === 'ready'
    : filing.historyState !== 'loading'
  const pendingCount = isPendingKnown ? pending.length : '-'

  return (
    <main className={`page dp-page${openDocument ? ' has-open' : ''}`}>
      <h1>{texts.documents}</h1>
      <p className="page-help">{help}</p>

      {hasFailed && (
        <PageState
          error={texts.documentsFailed}
          onRetry={() => {
            setDepartmentsFailed(false)
            setAttempt(attempt + 1)
            load()
            loadRequests()
          }}
        />
      )}
      {/* Empty cards in the same places, so nothing moves when it is loaded. */}
      {!hasFailed && !documents && (
        <>
          <div className="dp-overview" aria-hidden="true">
            <div className="dp-panel" />
            <div className="dp-panel" />
            <div className="dp-panel" />
          </div>
          <div className="dp-workspace">
            <div className="dp-panel dp-list dp-loading">
              <PageState />
            </div>
            <div className="dp-panel dp-detail-panel dp-loading" />
          </div>
        </>
      )}
      {!hasFailed && documents && (
        <>
          <div className="dp-overview" role="group" aria-label={texts.documents}>
            {overviewCard(
              'all',
              'document',
              'burgundy',
              texts.totalDocuments,
              all.length,
            )}
            {overviewCard(
              'filing',
              'folder',
              'amber',
              texts.needsFilingTab,
              toFile.length,
            )}
            {overviewCard(
              'pending',
              'clock',
              pendingCount > 0 ? 'blue' : 'gray',
              pendingName,
              pendingCount,
              isSessionOnly ? texts.ownRequestsHelp : undefined,
            )}
            {isSessionOnly && (
              <span className="visually-hidden" id="dp-card-help">
                {texts.ownRequestsHelp}
              </span>
            )}
          </div>

          <div className="dp-workspace">
            <DocumentList
              ref={list}
              label={listNames[tab]}
              count={matches.length}
              rows={shown.map((document) => ({
                id: document.id,
                title: document.title,
                status: statusOf(document, itemOf(document.id)),
                note: SHOW_DEPARTMENTS && accessName(document),
              }))}
              listKey={`${tab} ${filter}`}
              openId={openId}
              onPick={pickOther}
              words={words}
              onWords={setWords}
              emptyText={emptyText}
              onSkip={() => details.current?.focus()}
            >
              {isAdmin && (
                <DepartmentSelect
                  label={
                    <span className="visually-hidden">
                      {texts.filterDepartment}
                    </span>
                  }
                  value={filter}
                  onChange={(value) => {
                    setFilter(value)
                    onPick(null)
                  }}
                  departments={departments ?? []}
                  disabled={!departments}
                >
                  <option value="">{texts.allDepartments}</option>
                  <option value="shared">{texts.sharedWithAll}</option>
                </DepartmentSelect>
              )}
            </DocumentList>

            <div
              className="dp-detail-panel"
              ref={details}
              tabIndex={-1}
              role="group"
              aria-label={openDocument?.title}
            >
              {!openDocument && shown.length > 0 && (
                <p className="dp-panel dp-empty">{texts.pickDocument}</p>
              )}
              {openDocument && (
                <>
                  <button
                    type="button"
                    className="quiet-button back-button"
                    onClick={() => pickOther(null)}
                  >
                    <Icon name="backward" />
                    {texts.backToList}
                  </button>
                  <DocumentDetails
                    key={openId}
                    document={openDocument}
                    status={statusOf(openDocument, itemOf(openId))}
                    isAdmin={isAdmin}
                    departments={departments}
                    draft={draft?.id === openId ? draft.access : null}
                    onDraft={(access) => {
                      if (access) {
                        onPick(openId)
                        setDraft({ id: openId, access })
                      } else {
                        // It can be a late reply about a document before.
                        setDraft((current) =>
                          current?.id === openId ? null : current,
                        )
                      }
                    }}
                    onOpenFile={() =>
                      setFile({ document_id: openId, title: openDocument.title })
                    }
                    onSaved={(changed) => {
                      filing.replaceDocument(changed)
                      onSaved()
                    }}
                    onMustLogIn={onMustLogIn}
                  />
                </>
              )}
              {openDocument?.status === 'unknown' && (
                <AiClassification
                  key={`ai-${openId}`}
                  item={itemOf(openId)}
                  isEmployee={isEmployee}
                  onSuggest={() => {
                    onPick(openId)
                    filing.suggest(openDocument)
                  }}
                  onSend={(folder) => {
                    onPick(openId)
                    filing.sendForApproval(openDocument, folder)
                  }}
                  onReview={() => onReview(itemOf(openId).approval.id)}
                />
              )}
            </div>
          </div>
        </>
      )}

      {file && (
        <FileViewer
          source={file}
          onClose={() => setFile(null)}
          onMustLogIn={onMustLogIn}
        />
      )}
    </main>
  )
}

export default DocumentsPage
