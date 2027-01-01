import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { askQuestion, getConversation, USE_FAKE_DATA } from './api.js'
import './AskPage.css'
import Composer from './Composer.jsx'
import FakeExamplePicker from './FakeExamplePicker.jsx'
import { fakeExamples } from './fakeData.js'
import FileViewer from './FileViewer.jsx'
import { findText } from './findText.js'
import Greeting from './Greeting.jsx'
import { hasSources } from './hasSources.js'
import Icon from './Icon.jsx'
import Message from './Message.jsx'
import { useTexts } from './preferences.jsx'
import SourcesPanel from './SourcesPanel.jsx'
import { useMediaQuery } from './useMediaQuery.js'
import { useReadAloud } from './useReadAloud.js'

// A question without an answer. These are not saved.
function hasFailed(message) {
  return message.failed || message.reply?.warnings.includes('llm_unavailable')
}

// Returns what the page shows for { conversation } or { error }.
// start is the message to show first: the one with the searched words, or the last.
function readResult({ conversation, error }, find) {
  if (error) {
    return {
      messages: [],
      start: null,
      openError: error.status === 404 ? 'conversationMissing' : 'somethingWrong',
    }
  }
  const messages = conversation.messages.map((message) => ({
    question: message.question,
    reply: message.reply,
    noAccess: message.reply === null,
  }))
  const match = messages.findIndex(
    (message) =>
      findText(message.question, find) ||
      findText(message.reply?.answer ?? '', find),
  )
  return {
    messages,
    start: match === -1 ? messages.length - 1 : match,
    openError: '',
  }
}

// conversationId: the old conversation to open, or null for a new one.
// opened is that conversation if it is already loading: { request, result }.
// result is null while it still loads. onStarted is called when it was taken.
// isLeaving: another conversation opens in a moment, so nothing can be asked.
// find: words to jump to in an old conversation, or ''.
// onSaved is called with the id of the conversation after each saved answer.
// onMustLogIn is called when the backend no longer accepts the token (401).
// canAddFiles: true when this user may add a file to a question.
// hasNoDepartment: true when this user only sees shared documents.
// draft is a ref that keeps the question when the user visits another page.
function AskPage({
  username,
  canAddFiles,
  hasNoDepartment,
  conversationId,
  opened,
  onStarted,
  isLeaving,
  find,
  draft,
  onSaved,
  onToast,
  onMustLogIn,
}) {
  const texts = useTexts()
  const isWide = useMediaQuery('(min-width: 1280px)')
  const { reading, start: read, stop: stopReading } = useReadAloud()
  const [exampleName, setExampleName] = useState('normal') // fake mode only
  // The text in the question box.
  const [question, setQuestion] = useState(() => draft.current)
  const [addedFile, setAddedFile] = useState(null)
  // Each message is one question with its reply:
  // { question, file, reply, waiting, failed, noAccess, isNew }
  // isNew is true for questions asked now, not for an opened conversation.
  const [startId] = useState(conversationId) // does not change after saving
  const [loaded] = useState(opened) // null: load it here
  const [first] = useState(() =>
    loaded?.result ? readResult(loaded.result, find) : null,
  )
  const [messages, setMessages] = useState(first?.messages ?? [])
  const [opening, setOpening] = useState(startId !== null && !first)
  const [openError, setOpenError] = useState(first?.openError ?? '') // name of a text
  // Which sources are open: { index: message, number: citation or null }.
  // It also has closing: true for the short time that the panel slides away.
  const [panel, setPanel] = useState(null)
  const [file, setFile] = useState(null) // the source whose original is open
  const [atEnd, setAtEnd] = useState(true)

  const savedId = useRef(conversationId)
  const isOpen = useRef(false) // false after the user leaves this chat
  const questionBox = useRef(null)
  const chat = useRef(null)
  const composerArea = useRef(null)
  const composerTop = useRef(null) // where the box was before it moves
  const messageElements = useRef([])
  const scrollTo = useRef(first?.start ?? null) // the message to show after the next drawing
  const panelOpener = useRef(null) // gets the keyboard focus back

  const waiting = messages.at(-1)?.waiting ?? false
  const isEmpty = messages.length === 0 && !opening && !openError
  const openReply = panel && messages[panel.index]?.reply
  const isPanelOpen = Boolean(openReply) && !panel.closing
  // The button in the corner closes the panel, or opens the sources of the newest
  // answer. It never opens those of an older one.
  const newestReply = messages.at(-1)?.reply
  const hasNewestSources = Boolean(newestReply && hasSources(newestReply))

  useEffect(() => {
    isOpen.current = true
    return () => {
      isOpen.current = false
    }
  }, [])

  useEffect(() => {
    draft.current = question
  }, [question, draft])

  useEffect(() => {
    onStarted()
  }, [onStarted])

  // Open an old conversation that was not complete when this page started.
  useEffect(() => {
    if (startId === null || first) return
    let isCurrent = true

    async function load() {
      const result = await (loaded?.request ??
        getConversation(startId).then(
          (conversation) => ({ conversation }),
          (error) => ({ error }),
        ))
      if (!isCurrent) return
      if (result.error?.mustLogIn) {
        onMustLogIn()
        return
      }
      const now = readResult(result, find)
      scrollTo.current = now.start
      setMessages(now.messages)
      setOpenError(now.openError)
      setOpening(false)
    }

    load()
    return () => {
      isCurrent = false
    }
  }, [startId, first, loaded, find, onMustLogIn])

  // The scrollbar of the chat makes the chat narrower. The question box gets
  // the same width, so it stays exactly below the text. The first time is before
  // the page is drawn.
  useLayoutEffect(() => {
    const area = chat.current
    const fit = () =>
      area.parentElement.style.setProperty(
        '--scrollbar',
        `${area.offsetWidth - area.clientWidth}px`,
      )
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(area.firstElementChild)
    return () => observer.disconnect()
  }, [])

  function isAtEnd() {
    const { scrollHeight, scrollTop, clientHeight } = chat.current
    return scrollHeight - scrollTop - clientHeight < 80
  }

  // An opened conversation is at its place before it is drawn.
  useLayoutEffect(() => {
    if (scrollTo.current === null || messages.at(-1)?.isNew) return
    messageElements.current[scrollTo.current]?.scrollIntoView({
      block: 'start',
      behavior: 'instant',
    })
    scrollTo.current = null
    setAtEnd(isAtEnd())
  }, [messages])

  // Move the new question to the top. Its answer then appears below it.
  useEffect(() => {
    if (scrollTo.current !== null) {
      const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)')
      messageElements.current[scrollTo.current]?.scrollIntoView({
        block: 'start',
        behavior:
          messages.at(-1).waiting && !isCalm.matches ? 'smooth' : 'instant',
      })
      scrollTo.current = null
    }
    setAtEnd(isAtEnd())
  }, [messages])

  // The first question: the box moves smoothly from the middle to the bottom.
  useLayoutEffect(() => {
    if (composerTop.current === null) return
    const area = composerArea.current
    const distance = composerTop.current - area.getBoundingClientRect().top
    composerTop.current = null
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    area.animate(
      [{ transform: `translateY(${distance}px)` }, { transform: 'none' }],
      { duration: 450, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
  }, [messages])

  async function ask(asked, askedFile) {
    if (waiting || opening || openError || isLeaving || !asked.trim()) return

    // Puts the question back in the box, so the user can easily change it.
    const putBack = () => {
      setQuestion((current) => current || asked)
      setAddedFile((current) => current ?? askedFile)
    }

    stopReading()
    const earlier = messages.filter((message) => !hasFailed(message))
    const show = (changes) =>
      setMessages([
        ...earlier,
        { question: asked, file: askedFile, isNew: true, ...changes },
      ])
    const finish = (changes) => {
      // Someone who scrolled away to read keeps their place.
      if (chat.current && isAtEnd()) scrollTo.current = earlier.length
      show(changes)
    }

    if (isEmpty) {
      composerTop.current = composerArea.current.getBoundingClientRect().top
    }
    scrollTo.current = earlier.length
    show({ waiting: true })
    setQuestion('')
    setAddedFile(null)
    setPanel(null)
    try {
      const reply = await askQuestion(
        asked,
        exampleName,
        savedId.current,
        askedFile,
      )
      finish({ reply })
      if (reply.warnings.includes('llm_unavailable')) putBack()
      else {
        savedId.current = reply.conversation_id
        onSaved(reply.conversation_id, isOpen.current)
      }
    } catch (error) {
      if (error.mustLogIn) {
        onMustLogIn()
        return
      }
      finish({ failed: true })
      putBack()
    }
  }

  async function handleCopy(answer) {
    try {
      await navigator.clipboard.writeText(answer)
      onToast('copied')
    } catch {
      onToast('copyFailed')
    }
  }

  function openPanel(index, number) {
    panelOpener.current = document.activeElement
    setPanel({ index, number })
  }

  function closePanel() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPanel(null)
    } else {
      setPanel((current) => current && { ...current, closing: true })
      setTimeout(
        () => setPanel((current) => (current?.closing ? null : current)),
        240, // as long as the movement in AskPage.css
      )
    }
    // The rest of the page can only get the focus after the panel is gone.
    setTimeout(() => (panelOpener.current ?? questionBox.current)?.focus())
  }

  return (
    <div className="ask-page">
      <main
        className={`ask-main${isEmpty ? ' empty-chat' : ''}`}
        inert={isPanelOpen && !isWide}
      >
        {USE_FAKE_DATA && (
          <FakeExamplePicker
            examples={fakeExamples}
            value={exampleName}
            onChange={(event) => {
              setExampleName(event.target.value)
              setQuestion(fakeExamples[event.target.value].question)
            }}
            disabled={waiting}
          />
        )}

        <div
          className="chat"
          ref={chat}
          onScroll={() => setAtEnd(isAtEnd())}
        >
          <div className="chat-column">
            {isEmpty ? (
              <>
                <Greeting username={username} />
                {hasNoDepartment && (
                  <p className="no-department">{texts.noDepartmentHelp}</p>
                )}
              </>
            ) : (
              <h1 className="visually-hidden">{texts.productName}</h1>
            )}
            {opening && (
              <p className="waiting" role="status">
                {texts.loading}
              </p>
            )}
            {openError && (
              <p className="error-box" role="alert">
                <Icon name="error" />
                {texts[openError]}
              </p>
            )}
            {messages.map((message, index) => (
              <Message
                key={index}
                ref={(element) => {
                  messageElements.current[index] = element
                }}
                message={message}
                hasNoDepartment={hasNoDepartment}
                isNewest={index === messages.length - 1}
                sourcesOpen={isPanelOpen && panel.index === index}
                openSource={
                  isPanelOpen && panel.index === index ? panel.number : null
                }
                onSources={(number) => openPanel(index, number)}
                onCloseSources={closePanel}
                onCopy={handleCopy}
                onRetry={() => ask(message.question, message.file)}
                onWritten={() => chat.current && setAtEnd(isAtEnd())}
                reading={reading?.index === index ? reading : null}
                onRead={(reply) => read(index, reply)}
                onStopReading={stopReading}
              />
            ))}
          </div>
        </div>

        <div className="composer-area" ref={composerArea}>
          {!atEnd && !isEmpty && (
            <button
              type="button"
              className="to-latest icon-button"
              aria-label={texts.toLatest}
              title={texts.toLatest}
              onClick={() =>
                chat.current.scrollTo({ top: chat.current.scrollHeight })
              }
            >
              <Icon name="down" />
            </button>
          )}
          <Composer
            boxRef={questionBox}
            value={question}
            onChange={setQuestion}
            onSubmit={() => ask(question, addedFile)}
            note={isEmpty ? null : texts.checkAnswers}
            canAddFiles={canAddFiles}
            file={addedFile}
            onFile={setAddedFile}
            isReading={reading?.isOn ?? false}
            onListen={stopReading}
            disabled={waiting || opening || Boolean(openError)}
          />
        </div>
      </main>

      {openReply && (
        <SourcesPanel
          reply={openReply}
          target={panel}
          isWide={isWide}
          onClose={closePanel}
          onOpenFile={setFile}
        />
      )}
      {(hasNewestSources || isPanelOpen) && (
        <button
          type="button"
          className="sources-toggle"
          aria-expanded={isPanelOpen}
          aria-label={texts.sourcesPanel}
          title={texts.sourcesPanel}
          onClick={() =>
            isPanelOpen ? closePanel() : openPanel(messages.length - 1, null)
          }
          onKeyDown={(event) => {
            if (event.key === 'Escape' && isPanelOpen) closePanel()
          }}
        >
          <Icon name="sourcesPanel" />
        </button>
      )}
      {file && (
        <FileViewer
          source={file}
          onClose={() => setFile(null)}
          onMustLogIn={onMustLogIn}
        />
      )}
    </div>
  )
}

export default AskPage
