import { useLayoutEffect, useRef } from 'react'
import Icon from './Icon.jsx'
import { useTexts } from './preferences.jsx'

// Save and Cancel, next to something that changed. Without onSave, Save sends the
// form around it.
// When the buttons disappear, the keyboard focus goes to the list next to them again,
// unless the user is already somewhere else.
// about: what this is about, for someone who only hears the button.
// saveLabel: another word than "Save", or nothing.
function SaveButtons({ about, saveLabel, working, onSave, onCancel }) {
  const texts = useTexts()
  const label = saveLabel ?? texts.save
  const buttons = useRef(null)

  useLayoutEffect(() => {
    const area = buttons.current.closest('li, section')
    return () => {
      // After this change of the page: until then the list can still be off.
      setTimeout(() => {
        if (document.activeElement === document.body) {
          area.querySelector('select')?.focus()
        }
      })
    }
  }, [])

  return (
    <div className="ad-actions" ref={buttons}>
      <button
        type={onSave ? 'button' : 'submit'}
        className="primary"
        aria-label={about && `${label}: ${about}`}
        disabled={working}
        onClick={onSave}
      >
        {working ? <Icon name="spinner" /> : label}
      </button>
      <button
        type="button"
        className="quiet-button"
        aria-label={about && `${texts.cancel}: ${about}`}
        disabled={working}
        onClick={onCancel}
      >
        {texts.cancel}
      </button>
      {working && (
        <span className="visually-hidden" role="status">
          {texts.loading}
        </span>
      )}
    </div>
  )
}

export default SaveButtons
