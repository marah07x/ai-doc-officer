import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { usePreferences, useTexts } from './preferences.jsx'
import { useMediaQuery } from './useMediaQuery.js'
import { canListen, useSpeech } from './useSpeech.js'

const maxLength = 1000 // the backend does not accept more
const maxFileSize = 20 * 1024 * 1024 // 20 MB
const fileTypes = ['.pdf', '.doc', '.docx']

// The size of the box: one row until the text does not fit next to the buttons.
// Then it stays tall until it is empty, so nothing jumps while someone edits.
// The styles move the buttons below the text. --grown is how much higher the box
// is than with one row.
function fitBox(form, box, hasFile) {
  const style = getComputedStyle(form)
  const row = parseFloat(style.getPropertyValue('--row'))
  const space = 8 // above and below the text, inside the field
  const scrolled = box.scrollTop
  box.style.height = `${row + space}px`
  if (hasFile) form.classList.add('tall')
  else if (!box.value) form.classList.remove('tall')
  else if (box.scrollHeight > row + space + 2) form.classList.add('tall')

  const isTall = form.classList.contains('tall')
  const lines = Math.round((box.scrollHeight - space) / row)
  const shown = isTall ? Math.min(6, Math.max(1, lines)) : 1 // then it scrolls
  box.style.height = `${shown * row + space}px`
  const grown = form.offsetHeight - parseFloat(style.minHeight)
  form.style.setProperty('--grown', `${grown}px`)
  // Someone types at the end: keep the last line in view.
  const isAtEnd = box.selectionEnd === box.value.length
  box.scrollTop = isAtEnd ? box.scrollHeight : scrolled
}

// The question box: one row with +, the text, the microphone and Send. With more
// text it grows, up to six lines, and the buttons are below the text.
// Enter sends the question, Shift+Enter starts a new line.
// note is a small line under the box. While listening, it says something else.
// isReading: an answer is read aloud now. Then the microphone does not listen, and
// onListen is called before it starts.
// file is the added file or null. The + button is only there with canAddFiles.
function Composer({
  boxRef,
  value,
  onChange,
  onSubmit,
  disabled,
  note,
  canAddFiles,
  file,
  onFile,
  isReading,
  onListen,
}) {
  const texts = useTexts()
  const { language } = usePreferences()
  const [problem, setProblem] = useState('') // the name of a text
  const speech = useSpeech(language, setProblem)
  const { isListening, stop } = speech
  const fileInput = useRef(null)
  const form = useRef(null)
  const isNarrow = useMediaQuery('(max-width: 599px)')

  // Again when the text, the file or the width changes
  const hasFile = Boolean(file)
  useLayoutEffect(() => {
    const box = boxRef.current
    const fit = () => fitBox(form.current, box, hasFile)
    fit()
    // While someone speaks, keep the newest words in view.
    if (isListening) box.scrollTop = box.scrollHeight
    // The width also changes when the sources panel opens. The first call comes
    // at once, and the soft change of the height does not matter.
    let width = form.current.offsetWidth
    const observer = new ResizeObserver(([{ target }]) => {
      if (target.offsetWidth === width) return
      width = target.offsetWidth
      fit()
    })
    observer.observe(form.current)
    return () => observer.disconnect()
  }, [boxRef, value, hasFile, isListening, language, canAddFiles])

  // Escape stops listening, wherever the focus is. It does nothing else then,
  // but a window that is open closes too.
  useEffect(() => {
    if (!isListening) return
    function handleEscape(event) {
      if (event.key !== 'Escape') return
      stop()
      if (document.querySelector('dialog[open]')) return
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('keydown', handleEscape, true)
    return () => window.removeEventListener('keydown', handleEscape, true)
  }, [isListening, stop])

  // The microphone must not hear the answer.
  useEffect(() => {
    if (isReading) stop()
  }, [isReading, stop])

  function submit() {
    speech.cancel() // late words must not fill the empty box again
    setProblem('')
    onSubmit()
  }

  function handleKey(event) {
    if (event.key !== 'Enter' || event.shiftKey) return
    // This Enter only finishes a word (some keyboards work like that).
    if (event.nativeEvent.isComposing) return
    // On a phone, Enter starts a new line, and the button sends.
    if (window.matchMedia('(pointer: coarse)').matches) return
    event.preventDefault()
    submit()
  }

  // The spoken words come after the text that is already in the box.
  function listen() {
    onListen()
    setProblem('')
    const before = value.trim() ? `${value.trimEnd()} ` : ''
    speech.start((words) => onChange((before + words).slice(0, maxLength)))
  }

  function handleFile(event) {
    const [picked] = event.target.files
    event.target.value = '' // so the same file can be picked again
    if (!picked) return
    const name = picked.name.toLowerCase()
    if (!fileTypes.some((type) => name.endsWith(type))) {
      setProblem('fileWrongType')
    } else if (picked.size > maxFileSize) {
      setProblem('fileTooBig')
    } else {
      setProblem('')
      onFile(picked)
    }
  }

  return (
    <>
      {problem && (
        <p className="field-error" role="alert">
          <Icon name="error" />
          {texts[problem]}
        </p>
      )}
      <form
        ref={form}
        className="composer"
        data-tour="composer"
        onMouseDown={(event) => {
          // A click on the empty part of the box also starts typing.
          if (event.target.closest('button, textarea')) return
          event.preventDefault()
          boxRef.current.focus()
        }}
        onSubmit={(event) => {
          event.preventDefault() // stops the browser from reloading the page
          submit()
        }}
      >
        <label htmlFor="question" className="visually-hidden">
          {texts.yourQuestion}
        </label>
        <div className="question-field">
          <textarea
            id="question"
            ref={boxRef}
            rows={1}
            dir={value ? 'auto' : undefined}
            maxLength={maxLength}
            placeholder={
              isListening
                ? texts.listening
                : isNarrow
                  ? texts.questionPlaceholderShort
                  : texts.questionPlaceholder
            }
            value={value}
            onChange={(event) => {
              speech.cancel() // typing and speaking would overwrite each other
              onChange(event.target.value)
            }}
            onKeyDown={handleKey}
          />
        </div>

        <div className="composer-row">
          {canAddFiles && (
            <>
              <input
                ref={fileInput}
                type="file"
                accept={fileTypes.join()}
                hidden
                onChange={handleFile}
              />
              <button
                type="button"
                className="add-file"
                aria-label={texts.addFile}
                data-tip={texts.addFile}
                onClick={() => fileInput.current.click()}
              >
                <Icon name="plus" />
              </button>
            </>
          )}
          {file && (
            <p className="added-file">
              <Icon name="document" />
              <bdi>{file.name}</bdi>
              <button
                type="button"
                aria-label={`${texts.removeFile}: ${file.name}`}
                data-tip={texts.removeFile}
                onClick={() => {
                  onFile(null)
                  boxRef.current.focus()
                }}
              >
                <Icon name="close" />
              </button>
            </p>
          )}
          <span className="composer-space" />
          {value.length > maxLength - 100 && (
            <bdi className="letters-left" dir="ltr">
              {value.length} / {maxLength}
            </bdi>
          )}
          <span className="visually-hidden" role="status">
            {isListening && texts.listening}
          </span>
          {canListen && (
            <button
              type="button"
              className="microphone"
              aria-pressed={isListening}
              aria-label={isListening ? texts.stopSpeaking : texts.speak}
              data-tip={isListening ? texts.stopSpeaking : texts.speak}
              onClick={isListening ? stop : listen}
            >
              <Icon name={isListening ? 'stop' : 'microphone'} />
            </button>
          )}
          <button
            type="submit"
            className="primary"
            aria-label={texts.send}
            data-tip={texts.send}
            disabled={disabled || !value.trim()}
          >
            <Icon name="send" />
          </button>
        </div>
      </form>
      {(isListening || note) && (
        <p className="composer-note">
          {isListening ? texts.speechNote : note}
        </p>
      )}
    </>
  )
}

export default Composer
