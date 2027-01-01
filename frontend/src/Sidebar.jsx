import { useEffect, useRef, useState } from 'react'
import AccountMenu from './AccountMenu.jsx'
import { SHOW_DEPARTMENTS, SHOW_UPLOAD } from './api.js'
import Icon from './Icon.jsx'
import Logo from './Logo.jsx'
import { useTexts } from './preferences.jsx'
import './Sidebar.css'
import { useDepartmentName } from './useDepartmentName.js'
import { useMediaQuery } from './useMediaQuery.js'

// The burgundy side menu. On a small screen it is closed, and a bar at the top
// of the page opens it. "selected" is the one highlighted row.
function Sidebar({
  username,
  isAdmin,
  department,
  filingCount,
  pendingCount,
  selected,
  conversations,
  conversationsFailed,
  onRetry,
  onOpenChat,
  onOpenPage,
  onSearch,
  onDelete,
  onLogout,
  menuOpen,
  onMenu,
}) {
  const texts = useTexts()
  const departmentName = useDepartmentName()
  const isSmallScreen = useMediaQuery('(max-width: 899px)')
  const [collapsed, setCollapsed] = useState(false)
  const openButton = useRef(null)
  const closeButton = useRef(null)
  const wasOpen = useRef(false)
  const isNarrow = collapsed && !isSmallScreen

  // On a small screen: move the keyboard focus into the menu and back.
  useEffect(() => {
    if (menuOpen) closeButton.current?.focus()
    else if (wasOpen.current) openButton.current?.focus()
    wasOpen.current = menuOpen
  }, [menuOpen])

  let access = ''
  if (department) access = departmentName(department)
  else if (isAdmin) access = texts.administrator
  else if (SHOW_DEPARTMENTS) access = texts.noDepartment

  let toggleLabel = collapsed ? texts.expandMenu : texts.collapseMenu
  if (isSmallScreen) toggleLabel = texts.closeMenu

  function toggle() {
    if (isSmallScreen) onMenu(false)
    else setCollapsed(!collapsed)
  }

  // One row of the menu. When collapsed, only its icon is visible.
  // count: a number at the end, or nothing. countName: the text that explains it.
  function row(name, icon, label, onClick, count, countName) {
    const countText = count > 0 ? countName(count) : ''
    return (
      <button
        type="button"
        className="side-row"
        data-tour={name}
        aria-current={selected === name ? 'page' : undefined}
        title={
          isNarrow
            ? label + (countText && ` (${countText})`)
            : countText || undefined
        }
        onClick={onClick}
      >
        <Icon name={icon} />
        <span className="side-label">{label}</span>
        {countText && (
          <span className="side-label side-count">
            <span aria-hidden="true">{count}</span>
            <span className="visually-hidden">{countText}</span>
          </span>
        )}
      </button>
    )
  }

  return (
    <>
      <div className="top-bar">
        <button
          ref={openButton}
          type="button"
          className="icon-button"
          aria-label={texts.openMenu}
          title={texts.openMenu}
          aria-expanded={menuOpen}
          onClick={() => onMenu(true)}
        >
          <Icon name="menu" />
        </button>
        <Logo />
      </div>

      {menuOpen && (
        <div className="side-backdrop" onClick={() => onMenu(false)} />
      )}

      <div
        className={`sidebar${isNarrow ? ' collapsed' : ''}${menuOpen ? ' open' : ''}`}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && isSmallScreen) onMenu(false)
        }}
      >
        <div className="side-brand">
          <p>
            <Logo onBurgundy />
            <span className="side-label">{texts.productName}</span>
          </p>
          <button
            ref={closeButton}
            type="button"
            className="side-button"
            aria-label={toggleLabel}
            title={toggleLabel}
            onClick={toggle}
          >
            <Icon name={isSmallScreen ? 'close' : 'panel'} />
          </button>
        </div>

        <nav className="side-nav" aria-label={texts.mainMenu}>
          {row('new', 'newChat', texts.newConversation, () => onOpenChat(null))}
          {row('search', 'search', texts.searchConversations, onSearch)}
          <div data-tour="tasks">
            {row(
              'documents',
              'document',
              texts.documents,
              () => onOpenPage('documents'),
              filingCount,
              texts.needFiling,
            )}
            {row(
              'approvals',
              'approve',
              texts.approvals,
              () => onOpenPage('approvals'),
              pendingCount,
              texts.pendingRequests,
            )}
            {row('letters', 'mail', texts.letters, () => onOpenPage('letters'))}
          </div>
          {isAdmin && (
            <div
              className="side-admin"
              role="group"
              aria-label={texts.administration}
            >
              {!isNarrow && <h2>{texts.administration}</h2>}
              {row('employees', 'users', texts.employees, () =>
                onOpenPage('employees'),
              )}
              {row('departments', 'department', texts.departments, () =>
                onOpenPage('departments'),
              )}
              {SHOW_UPLOAD &&
                row('upload', 'upload', texts.upload, () => onOpenPage('upload'))}
            </div>
          )}
        </nav>

        {/* Only this part scrolls when there are many conversations. */}
        <div className="side-history">
          {!isNarrow && (
            <>
              <h2 id="recent">{texts.recent}</h2>
              {conversationsFailed && (
                <div className="side-note" role="alert">
                  <p>{texts.conversationsFailed}</p>
                  <button type="button" className="side-link" onClick={onRetry}>
                    {texts.tryAgain}
                  </button>
                </div>
              )}
              {!conversationsFailed && conversations?.length === 0 && (
                <p className="side-note">{texts.noConversations}</p>
              )}
              <ul aria-labelledby="recent">
                {conversations?.map((conversation) => (
                  <li key={conversation.id}>
                    <button
                      type="button"
                      className="side-row"
                      aria-current={
                        selected === conversation.id ? 'page' : undefined
                      }
                      title={conversation.title}
                      onClick={() => onOpenChat(conversation.id)}
                    >
                      <span className="side-title" dir="auto">
                        {conversation.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="side-delete"
                      aria-label={`${texts.deleteConversation}: ${conversation.title}`}
                      title={texts.deleteConversation}
                      onClick={() => onDelete(conversation)}
                    >
                      <Icon name="trash" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <AccountMenu
          username={username}
          access={access}
          isNarrow={isNarrow}
          onLogout={onLogout}
        />
      </div>

      {/* The thin edge also opens and closes the menu, for the mouse only:
          the button at the top does the same for the keyboard. */}
      {!isSmallScreen && (
        <div
          className="side-edge"
          aria-hidden="true"
          title={toggleLabel}
          onClick={toggle}
        />
      )}
    </>
  )
}

export default Sidebar
