import { useEffect, useRef, useState } from 'react'
import AccessFields from './AccessFields.jsx'
import './AdminPages.css'
import { deleteDocument, getDepartments, uploadDocument } from './api.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import DocumentStatus from './DocumentStatus.jsx'
import './DocumentsPage.css'
import Icon from './Icon.jsx'
import './LettersPage.css'
import { useTexts } from './preferences.jsx'
import { useUnsaved } from './unsavedChanges.js'
import { useAdminList } from './useAdminList.js'
import { useAccessName } from './useDepartmentName.js'

const MAX_SIZE = 20 * 1024 * 1024 // 20 MB, like in the backend

const emptyForm = {
  file: null,
  title: '',
  access: { department: '', isShared: false },
  status: 'draft',
}

// Trying to delete again does not help with these.
const finalErrors = {
  403: 'adminsOnly',
  404: 'fileMissing',
  409: 'uploadHasRequest',
}

// What is wrong with an upload: { field, text }, the part of the form and the name
// of a text. 422 is used for several problems, and then only the words of the
// backend (error.detail) say which one.
function readError({ status, detail }) {
  if (status === 403) return { field: '', text: 'adminsOnly' }
  if (status === 413) return { field: 'file', text: 'fileTooLarge' }
  if (status === 415) return { field: 'file', text: 'uploadWrongType' }
  if (status !== 422) return { field: '', text: 'uploadUnknown' }
  if (detail.startsWith('No text found')) return { field: 'file', text: 'fileNoText' }
  if (detail.startsWith('The file could not')) {
    return { field: 'file', text: 'fileUnreadable' }
  }
  if (detail === 'No such department') return { field: '', text: 'departmentGone' }
  return { field: '', text: 'uploadRefused' }
}

function checkFile(file) {
  if (!/\.(pdf|docx)$/i.test(file.name)) return 'uploadWrongType'
  return file.size > MAX_SIZE ? 'fileTooLarge' : null
}

// The units are the same letters in both languages.
function sizeOf({ size }) {
  if (size < 1024 * 1024) return `${Math.ceil(size / 1024)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

// Only for an admin: adds one PDF or Word file. Sending and reading the file is one
// call, so there is no progress to show.
// onChanged: the list of documents is different now.
function UploadPage({ onChanged, onSaved, onMustLogIn }) {
  const texts = useTexts()
  const accessName = useAccessName()
  const {
    data: departments,
    hasFailed: departmentsFailed,
    reload,
  } = useAdminList(getDepartments, onMustLogIn)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState(null) // see readError
  const [working, setWorking] = useState(false)
  const [isOver, setIsOver] = useState(false) // a file is held above the area
  const [uploaded, setUploaded] = useState(null) // the document, when it is done
  const [isDeleting, setIsDeleting] = useState(false) // the question is open
  const page = useRef(null)
  const picker = useRef(null)
  const nextFocus = useRef(null) // a selector, for after the page has changed

  const { file, title, access, status } = form
  const isEmpty =
    !file &&
    !title &&
    !access.department &&
    !access.isShared &&
    status === 'draft'
  let kind = isEmpty || uploaded ? null : 'unsaved'
  if (working) kind = 'uploading'
  useUnsaved(kind)

  useEffect(() => {
    if (!nextFocus.current) return
    page.current.querySelector(nextFocus.current)?.focus()
    nextFocus.current = null
  })

  // A file that is dropped next to the area would open in the browser, in the
  // place of this page.
  useEffect(() => {
    const stop = (event) => event.preventDefault()
    window.addEventListener('dragover', stop)
    window.addEventListener('drop', stop)
    return () => {
      window.removeEventListener('dragover', stop)
      window.removeEventListener('drop', stop)
    }
  }, [])

  function change(changes) {
    setForm((current) => ({ ...current, ...changes }))
    setError(null)
  }

  // A wrong file does not replace the good one that was there.
  function takeFiles(files) {
    if (working || files.length === 0) return
    const problem = files.length > 1 ? 'onlyOneFile' : checkFile(files[0])
    if (problem) setError({ field: 'file', text: problem })
    else change({ file: files[0] })
    nextFocus.current = '.ad-browse'
  }

  function startAgain() {
    setForm(emptyForm)
    setError(null)
    setUploaded(null)
    nextFocus.current = '.ad-browse'
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (working || !file) return
    if (!title.trim()) {
      setError({ field: 'title', text: 'titleMissing' })
      nextFocus.current = '[name="title"]'
      return
    }
    setWorking(true)
    setError(null)
    try {
      const document = await uploadDocument({
        file,
        title: title.trim(),
        department_id: access.department === '' ? null : Number(access.department),
        is_shared: access.isShared,
        status,
      })
      setUploaded(document)
      nextFocus.current = '.ad-done h2'
      onChanged()
    } catch (error) {
      if (error.mustLogIn) {
        onMustLogIn()
        return
      }
      setError(readError(error))
      if (error.status === 422) reload() // the newest departments
    }
    setWorking(false)
  }

  async function remove() {
    await deleteDocument(uploaded.id)
    setIsDeleting(false)
    startAgain()
    onChanged()
    onSaved('uploadDeleted')
  }

  const errorText = (field) =>
    error?.field === field && (
      <p className="field-error" role="alert" id={`ad-error-${field || 'form'}`}>
        <Icon name="error" />
        {texts[error.text]}
      </p>
    )

  const browse = (label, className) => (
    <button
      type="button"
      className={`ad-browse ${className}`}
      aria-describedby={error?.field === 'file' ? 'ad-error-file' : 'ad-rules'}
      disabled={working}
      onClick={() => picker.current.click()}
    >
      {label}
    </button>
  )

  return (
    <main className="page dp-page lt-page ad-page" ref={page}>
      <h1>{texts.upload}</h1>
      <p className="page-help">{texts.uploadHelp}</p>

      {uploaded ? (
        <section className="dp-panel dp-workspace ad-card ad-done">
          <h2 tabIndex={-1}>
            <Icon name="check" />
            {texts.uploadDone}
          </h2>
          <div className="ad-file">
            <span className="dp-details-icon">
              <Icon name="document" />
            </span>
            <div>
              <strong>
                <bdi>{uploaded.title}</bdi>
              </strong>
              <p className="ad-note">{accessName(uploaded)}</p>
              <DocumentStatus status={uploaded.status} />
            </div>
          </div>
          <div className="ad-actions">
            <button type="button" onClick={startAgain}>
              {texts.uploadAnother}
            </button>
            <button
              type="button"
              className="quiet-button ad-delete"
              onClick={() => setIsDeleting(true)}
            >
              {texts.deleteUpload}
            </button>
          </div>
        </section>
      ) : (
        <form
          className="dp-panel dp-workspace ad-card"
          aria-label={texts.upload}
          onSubmit={handleSubmit}
        >
          <div className="ad-upload">
            <div
              className="ad-upload-file"
              role="group"
              aria-labelledby="ad-file"
              onDragOver={(event) => {
                event.preventDefault()
                if (!working) setIsOver(true)
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setIsOver(false)
                }
              }}
              onDrop={(event) => {
                event.preventDefault()
                setIsOver(false)
                takeFiles(event.dataTransfer.files)
              }}
            >
              <h2 id="ad-file">{texts.file}</h2>
              <input
                ref={picker}
                type="file"
                hidden
                accept=".pdf,.docx"
                onChange={(event) => {
                  takeFiles(event.target.files)
                  event.target.value = '' // so the same file can be picked again
                }}
              />
              {file ? (
                <div className={`ad-file ad-chosen${isOver ? ' is-over' : ''}`}>
                  <span className="dp-details-icon">
                    <Icon name="document" />
                  </span>
                  <div>
                    <strong>
                      <bdi>{file.name}</bdi>
                    </strong>
                    <p className="ad-note">
                      <bdi dir="ltr">{sizeOf(file)}</bdi>
                    </p>
                  </div>
                  {browse(texts.changeFile, 'quiet-button')}
                </div>
              ) : (
                <div
                  className={`ad-drop${isOver ? ' is-over' : ''}${error?.field === 'file' ? ' is-wrong' : ''}`}
                >
                  <Icon name="upload" />
                  <p>{texts.dropHere}</p>
                  {browse(texts.browse, '')}
                  <p className="ad-note" id="ad-rules">
                    {texts.fileRules}
                  </p>
                </div>
              )}
              {errorText('file')}
            </div>

            <div>
              <div className="field">
                <label htmlFor="ad-title">{texts.title}</label>
                <input
                  id="ad-title"
                  name="title"
                  dir={title ? 'auto' : undefined}
                  maxLength={300}
                  autoComplete="off"
                  value={title}
                  readOnly={working}
                  aria-invalid={error?.field === 'title' || undefined}
                  aria-describedby={
                    error?.field === 'title' ? 'ad-error-title' : undefined
                  }
                  onChange={(event) => change({ title: event.target.value })}
                />
                {errorText('title')}
              </div>

              <div>
                <AccessFields
                  access={access}
                  onAccess={(changed) => change({ access: changed })}
                  departments={departments}
                  current={null}
                  disabled={working}
                />
                {departmentsFailed && (
                  <p className="field-error" role="alert">
                    <Icon name="error" />
                    {texts.departmentsFailed}{' '}
                    <button
                      type="button"
                      className="link-button"
                      onClick={reload}
                    >
                      {texts.tryAgain}
                    </button>
                  </p>
                )}
              </div>

              <div className="field">
                <span id="ad-status">{texts.status}</span>
                <div
                  className="switch"
                  role="group"
                  aria-labelledby="ad-status"
                >
                  {['draft', 'approved'].map((name) => (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={status === name}
                      disabled={working}
                      onClick={() => change({ status: name })}
                    >
                      {texts.statuses[name]}
                    </button>
                  ))}
                </div>
                <p>
                  {status === 'draft' ? texts.draftHelp : texts.approvedHelp}
                </p>
              </div>
            </div>
          </div>

          <footer className="ad-foot">
            <div aria-live="polite">
              {working && (
                <p className="ad-reading">
                  <Icon name="spinner" />
                  {texts.readingFile}
                </p>
              )}
              {errorText('')}
            </div>
            <div className="ad-actions">
              <button
                type="button"
                className="quiet-button"
                disabled={working || isEmpty}
                onClick={startAgain}
              >
                {texts.cancel}
              </button>
              <button
                type="submit"
                className="primary"
                disabled={working || !file}
              >
                {texts.uploadNow}
              </button>
            </div>
          </footer>
        </form>
      )}

      {isDeleting && (
        <ConfirmDialog
          title={texts.deleteUploadQuestion}
          help={texts.deleteUploadHelp}
          confirmLabel={texts.delete}
          isDanger
          finalErrors={finalErrors}
          onConfirm={remove}
          onClose={() => setIsDeleting(false)}
          onMustLogIn={onMustLogIn}
        >
          <bdi>{uploaded.title}</bdi>
        </ConfirmDialog>
      )}
    </main>
  )
}

export default UploadPage
