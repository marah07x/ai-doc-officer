import { useEffect, useId, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { useTexts } from './preferences.jsx'
import Switches from './Switches.jsx'

// The name of the user at the bottom of the side menu. A click opens a small
// menu above it, with the language, the colors and signing out.
// access is the department or the role, as words, or '' to show nothing.
function AccountMenu({ username, access, isNarrow, onLogout }) {
  const texts = useTexts()
  const [isOpen, setIsOpen] = useState(false)
  const area = useRef(null)
  const opener = useRef(null)
  const id = useId()

  // A click or the keyboard focus anywhere else closes it.
  useEffect(() => {
    if (!isOpen) return
    function closeOutside(event) {
      if (!area.current.contains(event.target)) setIsOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
    }
  }, [isOpen])

  return (
    <div
      ref={area}
      className="side-bottom"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !isOpen) return
        event.stopPropagation() // on a phone, the side menu stays open
        setIsOpen(false)
        opener.current.focus()
      }}
    >
      <button
        ref={opener}
        type="button"
        className="side-user"
        aria-expanded={isOpen}
        aria-controls={isOpen ? id : undefined}
        title={
          isNarrow
            ? `${texts.signedInAs}: ${username}${access && ` (${access})`}`
            : texts.accountMenu
        }
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="initial" aria-hidden="true">
          {username.charAt(0).toUpperCase()}
        </span>
        <span className="side-label">
          <span className="visually-hidden">{texts.signedInAs} </span>
          <bdi>{username}</bdi>
          {access && (
            <span className="side-access">
              <span className="visually-hidden">, </span>
              {access}
            </span>
          )}
          <span className="visually-hidden">. {texts.accountMenu}</span>
        </span>
        <Icon name="chevrons" />
      </button>

      {isOpen && (
        <div
          id={id}
          className="account-menu"
          role="group"
          aria-label={texts.accountMenu}
        >
          <Switches />
          <button type="button" className="side-logout" onClick={onLogout}>
            <Icon name="logOut" />
            {texts.signOut}
          </button>
        </div>
      )}
    </div>
  )
}

export default AccountMenu
