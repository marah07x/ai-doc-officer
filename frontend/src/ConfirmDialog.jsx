import { useRef, useState } from 'react'
import Dialog from './Dialog.jsx'
import Icon from './Icon.jsx'
import { useTexts } from './preferences.jsx'

// Asks before something that cannot be undone. onConfirm may be a backend
// call: when it fails, the dialog stays open and says so.
// field: something to fill in, or nothing.
// finalErrors: { the number of an error: the name of a text }, or nothing. Trying
// again does not help with these, so then there is only a button to close.
// cancelLabel: another word than "Cancel", or nothing.
function ConfirmDialog({
  title,
  help,
  confirmLabel,
  cancelLabel,
  isDanger,
  finalErrors,
  onConfirm,
  onClose,
  onMustLogIn,
  field,
  children,
}) {
  const texts = useTexts()
  const cancelButton = useRef(null)
  const [working, setWorking] = useState(false)
  const [failed, setFailed] = useState(false)
  const [finalError, setFinalError] = useState(null) // the name of a text

  async function handleConfirm() {
    setWorking(true)
    setFailed(false)
    try {
      await onConfirm()
    } catch (error) {
      if (error.mustLogIn) {
        onMustLogIn()
        return
      }
      if (finalErrors?.[error.status]) {
        setFinalError(finalErrors[error.status])
        cancelButton.current?.focus() // the other button disappears
      } else setFailed(true)
      setWorking(false)
    }
  }

  return (
    <Dialog label={title} className="small-dialog" onClose={onClose}>
      <h2>{title}</h2>
      {children && <div className="dialog-quote">{children}</div>}
      {field}
      {finalError ? (
        <p className="field-error" role="alert">
          <Icon name="error" />
          {texts[finalError]}
        </p>
      ) : (
        <p>{help}</p>
      )}
      {failed && (
        <p className="field-error" role="alert">
          {texts.somethingWrong}
        </p>
      )}
      <div className="dialog-actions">
        <button
          ref={cancelButton}
          type="button"
          data-autofocus
          onClick={onClose}
        >
          {finalError ? texts.close : (cancelLabel ?? texts.cancel)}
        </button>
        {!finalError && (
          <button
            type="button"
            className={isDanger ? 'danger' : 'primary'}
            disabled={working}
            onClick={handleConfirm}
          >
            {confirmLabel}
          </button>
        )}
      </div>
    </Dialog>
  )
}

export default ConfirmDialog
