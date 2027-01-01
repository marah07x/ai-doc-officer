import { useEffect, useRef } from 'react'
import DocumentStatus from './DocumentStatus.jsx'
import './DocumentsPage.css'
import { folderLabel } from './folderLabel.js'
import Icon from './Icon.jsx'
import MixedText from './MixedText.jsx'
import { useTexts } from './preferences.jsx'
import { useMediaQuery } from './useMediaQuery.js'

// A list with the details of the picked row next to it. On a small screen only
// one of them shows, with a button back to the list. It looks like the Documents
// page, so it uses those styles. The page needs the classes dp-page, and has-open
// when a row is open.
// rows: { id, title, status, folder }
// The row that is open: the picked one, or the first one on a wide screen, where
// the details would be empty.
export function useOpenRow(rows, pickedId) {
  const isWide = useMediaQuery('(min-width: 900px)')
  const isThere = rows.some((row) => row.id === pickedId)
  if (isThere) return pickedId
  return isWide ? (rows[0]?.id ?? null) : null
}

function SplitView({ label, rows, pickedId, onPick, emptyText, children }) {
  const texts = useTexts()
  const details = useRef(null)
  const list = useRef(null)
  const lastPicked = useRef(null)
  const picked = rows.find((row) => row.id === pickedId)

  // On a small screen, move the focus along with the part that shows.
  useEffect(() => {
    if (!window.matchMedia('(max-width: 899px)').matches) return
    if (pickedId !== null) {
      details.current?.focus({ preventScroll: true })
      // The page can still be scrolled down to the row that was pressed.
      details.current?.closest('.page').scrollTo(0, 0)
    } else if (lastPicked.current !== null) {
      list.current?.querySelector(`[data-id="${lastPicked.current}"]`)?.focus()
    }
    lastPicked.current = pickedId
  }, [pickedId])

  return (
    <div className="dp-workspace">
      <section className="dp-panel dp-list" aria-label={label} ref={list}>
        <div className="dp-list-header">
          <h2>
            {label} <span className="dp-count">{rows.length}</span>
          </h2>
        </div>
        <div className="dp-scroll">
          <ul>
            {rows.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className="dp-item"
                  data-id={row.id}
                  aria-current={row.id === pickedId ? 'true' : undefined}
                  onClick={() => onPick(row.id)}
                >
                  <span className="dp-file-icon">
                    <Icon name="document" />
                  </span>
                  <span className="dp-item-text">
                    <span className="dp-item-title">
                      <bdi>
                        <MixedText text={row.title} />
                      </bdi>
                    </span>
                    {row.folder && (
                      <span className="dp-item-note">
                        <bdi dir="ltr">{folderLabel(row.folder)}</bdi>
                      </span>
                    )}
                    {row.status && <DocumentStatus status={row.status} />}
                  </span>
                  <Icon name="forward" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        className="dp-detail-panel"
        ref={details}
        tabIndex={-1}
        aria-label={picked?.title}
      >
        {picked ? (
          <>
            <button
              type="button"
              className="quiet-button back-button"
              onClick={() => onPick(null)}
            >
              <Icon name="backward" />
              {texts.backToList}
            </button>
            {children}
          </>
        ) : (
          <p className="dp-panel dp-empty">{emptyText}</p>
        )}
      </section>
    </div>
  )
}

export default SplitView
