import { useCallback, useEffect, useRef, useState } from 'react'
import {
  deleteConversation,
  getConversation,
  getConversations,
  saveTourSeen,
  SHOW_DEPARTMENTS,
  SHOW_UPLOAD,
} from './api.js'
import ApprovalsPage from './ApprovalsPage.jsx'
import AskPage from './AskPage.jsx'
import ConfirmDialog from './ConfirmDialog.jsx'
import DepartmentsPage from './DepartmentsPage.jsx'
import DocumentsPage from './DocumentsPage.jsx'
import EmployeesPage from './EmployeesPage.jsx'
import LettersPage from './LettersPage.jsx'
import './Pages.css'
import { useTexts } from './preferences.jsx'
import QuickTour from './QuickTour.jsx'
import SearchDialog from './SearchDialog.jsx'
import Sidebar from './Sidebar.jsx'
import Toast from './Toast.jsx'
import { forgetUnsaved, unsavedKind } from './unsavedChanges.js'
import UploadPage from './UploadPage.jsx'
import { useFiling } from './useFiling.js'
import { useLetters } from './useLetters.js'
import {
  adminPages,
  leaveHeldPage,
  openPage,
  replacePage,
  stayOnHeldPage,
  useIsHeld,
  usePage,
} from './usePage.js'
import { useSharedCalls } from './useSharedCalls.js'

// How long the old chat stays while the next one loads. After that, the next one
// opens with its loading text.
const LONGEST_WAIT = 400 // milliseconds

// Everything a signed-in user sees: the side menu and one page.
// onDepartment: an admin can change their own department too.
function Workspace({ user, onDepartment, onLogout }) {
  const { username, canDecide, isAdmin, department } = user
  const { isFirstLogin, canAddFiles } = user
  const hasNoDepartment = SHOW_DEPARTMENTS && !isAdmin && !department
  const texts = useTexts()
  // Only an admin gets the admin pages. Everyone else goes to the chat.
  const askedPage = usePage()
  const mayOpen =
    !adminPages.includes(askedPage) ||
    (isAdmin && (askedPage !== 'upload' || SHOW_UPLOAD))
  const page = mayOpen ? askedPage : 'ask'
  useEffect(() => {
    if (!mayOpen) replacePage('ask')
  }, [mayOpen])
  // What to do when the user agrees to leave without saving, or null. The Back
  // button is different: then the address has already changed (isHeld).
  const [afterLeaving, setAfterLeaving] = useState(null)
  const isHeld = useIsHeld()
  // The open chat. id is null until its first answer is saved.
  // Another key makes React start the Ask page again, empty.
  // find: the words that were searched, to jump to them.
  // opening: the conversation as it loads, see openChat. Only for the first time:
  // someone who comes back to the page gets it loaded again.
  const [chat, setChat] = useState({
    key: 0,
    id: null,
    find: '',
    opening: null,
  })
  // The conversation that loads now, while the old page is still there. So the
  // page changes once, and is never empty in between.
  const [nextId, setNextId] = useState(null)
  const next = useRef(null)
  const [conversations, setConversations] = useState(null) // null = loading
  const [conversationsFailed, setConversationsFailed] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false) // only on small screens
  const [searchOpen, setSearchOpen] = useState(false)
  const [toDelete, setToDelete] = useState(null) // the conversation to delete
  const [toast, setToast] = useState(null)
  const [tourOpen, setTourOpen] = useState(isFirstLogin)
  // The question that is not sent yet, to keep it while visiting other pages.
  const draft = useRef('')
  const filing = useFiling(user, onLogout)
  const letters = useLetters(onLogout)
  const { load: loadDocuments, loadRequests } = filing
  // The picked document, and the picked filing request.
  const [picked, setPicked] = useState({ documents: null, approvals: null })
  const [documentsTab, setDocumentsTab] = useState('all') // 'filing', 'pending'

  const showToast = useCallback(
    (text) => setToast({ id: Date.now(), text }), // see Toast
    [],
  )
  const closeToast = useCallback(() => setToast(null), [])

  const lastListCall = useRef(0)
  const loadConversations = useCallback(async () => {
    const call = ++lastListCall.current
    try {
      const list = await getConversations()
      // An older reply can come later, without the newest conversation.
      if (call !== lastListCall.current) return
      setConversations(list)
      setConversationsFailed(false)
    } catch (error) {
      if (error.mustLogIn) onLogout()
      else if (call === lastListCall.current) setConversationsFailed(true)
    }
  }, [onLogout])

  const share = useSharedCalls()
  useEffect(() => {
    share('conversations', loadConversations)
  }, [share, loadConversations])

  // For the number in the side menu.
  useEffect(() => {
    loadDocuments()
    loadRequests()
  }, [loadDocuments, loadRequests])

  // Saved as soon as the tour opens, so a visit that stops half-way counts.
  useEffect(() => {
    if (isFirstLogin) saveTourSeen().catch(() => {})
  }, [isFirstLogin])

  // Ctrl+K (or Cmd+K on a Mac) opens the search.
  useEffect(() => {
    function handleKey(event) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'k' &&
        !document.querySelector('dialog[open], .tour')
      ) {
        event.preventDefault() // the browser has its own Ctrl+K
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  // Closing or refreshing the browser page. The browser has its own question.
  useEffect(() => {
    function askFirst(event) {
      if (unsavedKind()) event.preventDefault()
    }
    window.addEventListener('beforeunload', askFirst)
    return () => window.removeEventListener('beforeunload', askFirst)
  }, [])

  // Does the action now, or first asks when something would be lost.
  function leaveFirst(action) {
    if (unsavedKind()) setAfterLeaving(() => action)
    else action()
  }

  function closeLeaveQuestion() {
    setAfterLeaving(null)
    if (isHeld) stayOnHeldPage()
  }

  function leave() {
    forgetUnsaved()
    setAfterLeaving(null)
    if (isHeld) leaveHeldPage()
    else afterLeaving()
  }

  // A conversation that still loads must not open any more.
  const forgetNext = useCallback(() => {
    clearTimeout(next.current?.timer)
    next.current = null
    setNextId(null)
  }, [])

  useEffect(() => forgetNext, [forgetNext])

  const handleStarted = useCallback(
    () => setChat((current) => ({ ...current, opening: null })),
    [],
  )

  function goTo(newPage) {
    forgetNext()
    openPage(newPage)
    setMenuOpen(false)
  }

  // id null = a new conversation.
  function openChat(id, find = '') {
    setSearchOpen(false)
    setMenuOpen(false)
    forgetNext()
    if (id !== null && id === chat.id && page === 'ask' && !find) return

    const show = (opening) => {
      if (page === 'ask') draft.current = ''
      setChat((current) => ({ key: current.key + 1, id, find, opening }))
      goTo('ask')
    }
    if (id === null) {
      show(null)
      return
    }

    const opening = { result: null } // null = still loading
    next.current = opening
    setNextId(id)
    opening.timer = setTimeout(() => show(opening), LONGEST_WAIT)
    opening.request = getConversation(id).then(
      (conversation) => ({ conversation }),
      (error) => ({ error }),
    )
    opening.request.then((result) => {
      if (next.current !== opening) return // another one was picked, or it is open
      opening.result = result
      if (result.error?.mustLogIn) onLogout()
      else show(opening)
    })
  }

  // Called after each saved answer. isOpen is false when the user already
  // went to another chat or page while waiting.
  function handleSaved(id, isOpen) {
    if (isOpen) setChat((current) => ({ ...current, id }))
    loadConversations()
  }

  async function handleDelete() {
    await deleteConversation(toDelete.id)
    setToDelete(null)
    if (toDelete.id === chat.id) {
      setChat({ key: chat.key + 1, id: null, find: '', opening: null })
    }
    showToast('conversationDeleted')
    loadConversations()
  }

  const pick = (name) => (id) =>
    setPicked((current) => ({ ...current, [name]: id }))

  function openTab(tab) {
    setDocumentsTab(tab)
    pick('documents')(null)
  }

  let selected = page
  if (page === 'ask') selected = chat.id ?? 'new'
  if (nextId !== null) selected = nextId
  if (searchOpen) selected = 'search'

  return (
    <>
      <div className="app" inert={tourOpen}>
        <Sidebar
          username={username}
          isAdmin={isAdmin}
          department={department}
          filingCount={filing.filingCount}
          pendingCount={filing.pendingCount}
          selected={selected}
          conversations={conversations}
          conversationsFailed={conversationsFailed}
          onRetry={loadConversations}
          onOpenChat={(id) => leaveFirst(() => openChat(id))}
          onOpenPage={(newPage) => {
            if (newPage === page) goTo(newPage)
            else leaveFirst(() => goTo(newPage))
          }}
          onSearch={() => setSearchOpen(true)}
          onDelete={setToDelete}
          onLogout={() => leaveFirst(onLogout)}
          menuOpen={menuOpen}
          onMenu={setMenuOpen}
        />

        <div className="page-area">
          {page === 'ask' && (
            <AskPage
              key={chat.key}
              username={username}
              canAddFiles={canAddFiles}
              hasNoDepartment={hasNoDepartment}
              conversationId={chat.id}
              opened={chat.opening}
              onStarted={handleStarted}
              isLeaving={nextId !== null}
              find={chat.find}
              draft={draft}
              onSaved={handleSaved}
              onToast={showToast}
              onMustLogIn={onLogout}
            />
          )}
          {page === 'documents' && (
            <DocumentsPage
              canDecide={canDecide}
              isAdmin={isAdmin}
              hasNoDepartment={hasNoDepartment}
              filing={filing}
              tab={documentsTab}
              onTab={openTab}
              pickedId={picked.documents}
              onPick={pick('documents')}
              onSaved={() => showToast('accessSaved')}
              leaveFirst={leaveFirst}
              onMustLogIn={onLogout}
              onReview={(id) => {
                pick('approvals')(id)
                goTo('approvals')
              }}
            />
          )}
          {page === 'approvals' && (
            <ApprovalsPage
              canDecide={canDecide}
              filing={filing}
              pickedId={picked.approvals}
              onPick={pick('approvals')}
              onClassify={() => {
                openTab('filing')
                goTo('documents')
              }}
              onDeciding={closeToast} // it is about the decision before
              onSaved={() => showToast('changesSaved')}
            />
          )}
          {page === 'letters' && <LettersPage letters={letters} />}
          {page === 'departments' && (
            <DepartmentsPage
              onSaved={showToast}
              onRenamed={(changed) => {
                if (changed.id === department?.id) onDepartment(changed)
              }}
              leaveFirst={leaveFirst}
              onMustLogIn={onLogout}
            />
          )}
          {page === 'upload' && (
            <UploadPage
              onChanged={filing.refreshDocuments}
              onSaved={showToast}
              onMustLogIn={onLogout}
            />
          )}
          {page === 'employees' && (
            <EmployeesPage
              onSaved={(changed, sentence) => {
                if (changed.username === username) {
                  onDepartment(changed.department)
                }
                showToast(sentence)
              }}
              onMustLogIn={onLogout}
            />
          )}
        </div>
      </div>

      {searchOpen && (
        <SearchDialog
          onPick={(id, find) => {
            setSearchOpen(false)
            leaveFirst(() => openChat(id, find))
          }}
          onClose={() => setSearchOpen(false)}
          onMustLogIn={onLogout}
        />
      )}
      {(afterLeaving || isHeld) && (
        <ConfirmDialog
          title={
            unsavedKind() === 'unsaved'
              ? texts.leaveQuestion
              : texts.leaveUploadQuestion
          }
          help={
            unsavedKind() === 'unsaved'
              ? texts.leaveHelp
              : texts.leaveUploadHelp
          }
          confirmLabel={texts.leave}
          cancelLabel={texts.stay}
          onConfirm={leave}
          onClose={closeLeaveQuestion}
        />
      )}
      {toDelete && (
        <ConfirmDialog
          title={texts.deleteQuestion}
          help={texts.deleteHelp}
          confirmLabel={texts.delete}
          isDanger
          onConfirm={handleDelete}
          onClose={() => setToDelete(null)}
          onMustLogIn={onLogout}
        >
          <bdi>{toDelete.title}</bdi>
        </ConfirmDialog>
      )}
      {tourOpen && (
        <QuickTour onMenu={setMenuOpen} onClose={() => setTourOpen(false)} />
      )}
      <Toast toast={toast} onClose={closeToast} />
    </>
  )
}

export default Workspace
