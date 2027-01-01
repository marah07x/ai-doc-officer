import DocumentStatus from './DocumentStatus.jsx'
import Icon from './Icon.jsx'
import MixedText from './MixedText.jsx'
import { useTexts } from './preferences.jsx'
import SearchField from './SearchField.jsx'

// The panel with the search and the documents. On a wide screen only the
// documents scroll.
// rows: { id, title, note, status }
// listKey: another one starts the list at the top again.
// onSkip: moves the focus to the open document, past all the rows.
// children: more filters, next to the search.
function DocumentList({
  ref,
  label,
  count,
  rows,
  listKey,
  openId,
  onPick,
  words,
  onWords,
  emptyText,
  onSkip,
  children,
}) {
  const texts = useTexts()
  return (
    <section className="dp-panel dp-list" ref={ref} aria-label={label}>
      <div className="dp-list-header">
        <h2>
          {label} <span className="dp-count">{count}</span>
        </h2>
        <div className="dp-tools">
          <SearchField
            label={texts.searchDocuments}
            words={words}
            onWords={onWords}
          />
          {children}
        </div>
      </div>

      <div className="dp-scroll" key={listKey}>
        {openId !== null && (
          <div className="dp-skip">
            <a
              href="#document"
              onClick={(event) => {
                event.preventDefault() // the address says which page is open
                onSkip()
              }}
            >
              {texts.skipToDocument}
            </a>
          </div>
        )}
        {rows.length === 0 && (
          <p className="dp-empty" role="status">
            {emptyText}
          </p>
        )}
        <ul>
          {rows.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                className="dp-item"
                data-id={row.id}
                aria-current={row.id === openId ? 'true' : undefined}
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
                  {row.note && <span className="dp-item-note">{row.note}</span>}
                  <DocumentStatus status={row.status} />
                </span>
                <Icon name="forward" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default DocumentList
