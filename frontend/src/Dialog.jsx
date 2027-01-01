import { useLayoutEffect, useRef } from 'react'
import './Dialog.css'

// A window on top of the page. The browser keeps the keyboard focus inside it,
// and gives it back when it closes. Escape and a click outside close it.
// Focus starts on the element with data-autofocus.
function Dialog({ label, className = '', onClose, children }) {
  const ref = useRef(null)

  useLayoutEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    dialog.querySelector('[data-autofocus]')?.focus()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={className}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onMouseDown={(event) => {
        if (event.target === ref.current) onClose()
      }}
    >
      <div className="dialog-content">{children}</div>
    </dialog>
  )
}

export default Dialog
