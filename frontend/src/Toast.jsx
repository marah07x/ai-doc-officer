import { useEffect } from 'react'
import Icon from './Icon.jsx'
import { useTexts } from './preferences.jsx'

// A small message about something that just happened. It closes by itself.
// toast is { id, text } or null. text is the name of a text, or a whole sentence.
function Toast({ toast, onClose }) {
  const texts = useTexts()

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(onClose, 4000)
    return () => clearTimeout(timer)
  }, [toast, onClose])

  return (
    <div className="toast-place" role="status">
      {toast && (
        <div className="toast" key={toast.id}>
          <Icon name={toast.text === 'copyFailed' ? 'error' : 'check'} />
          <p>{texts[toast.text] ?? toast.text}</p>
          <button
            type="button"
            className="icon-button"
            aria-label={texts.close}
            title={texts.close}
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </div>
      )}
    </div>
  )
}

export default Toast
