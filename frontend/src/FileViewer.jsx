import { useEffect, useState } from 'react'
import { getDocumentFile } from './api.js'
import Dialog from './Dialog.jsx'
import Icon from './Icon.jsx'
import { useTexts } from './preferences.jsx'

function download({ url, name }) {
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
}

// Shows an original PDF inside the app and not in a new browser tab, because a
// new tab would stay open after logging out. Another file, like a Word file, is
// downloaded.
function FileViewer({ source, onClose, onMustLogIn }) {
  const texts = useTexts()
  const [file, setFile] = useState(null) // { url, name, isPdf }
  const [error, setError] = useState('') // '', 'fileMissing' or 'fileFailed'

  useEffect(() => {
    let isOpen = true
    let url = ''

    async function load() {
      try {
        const { blob, name } = await getDocumentFile(
          source.document_id,
          source.title,
        )
        if (!isOpen) return
        url = URL.createObjectURL(blob)
        const opened = {
          url,
          name: name || source.title,
          isPdf: blob.type === 'application/pdf',
        }
        setFile(opened)
        if (!opened.isPdf) download(opened)
      } catch (error) {
        if (!isOpen) return
        if (error.mustLogIn) onMustLogIn()
        else setError(error.status === 404 ? 'fileMissing' : 'fileFailed')
      }
    }

    load()
    return () => {
      isOpen = false
      URL.revokeObjectURL(url) // removes the file from the browser's memory
    }
  }, [source, onMustLogIn])

  return (
    <Dialog label={source.title} className="file-dialog" onClose={onClose}>
      <div className="dialog-head">
        <h2>
          <bdi>{source.title}</bdi>
        </h2>
        <button
          type="button"
          className="icon-button"
          data-autofocus
          aria-label={texts.closeFile}
          title={texts.closeFile}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>
      <div role="status">
        {!file && !error && <p className="waiting">{texts.loading}</p>}
        {error && <p className="field-error">{texts[error]}</p>}
      </div>
      {/* Only PDFs are shown. Another type of file could run its own code. */}
      {file?.isPdf && (
        <iframe
          title={source.title}
          src={source.page ? `${file.url}#page=${source.page}` : file.url}
        />
      )}
      {file && !file.isPdf && (
        <div className="file-download">
          <p>
            {texts.fileDownloaded}
            <br />
            <bdi dir="ltr">{file.name}</bdi>
          </p>
          <button type="button" onClick={() => download(file)}>
            {texts.downloadAgain}
          </button>
        </div>
      )}
    </Dialog>
  )
}

export default FileViewer
