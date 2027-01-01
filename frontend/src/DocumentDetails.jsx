import { SHOW_DEPARTMENTS } from './api.js'
import DocumentAccess from './DocumentAccess.jsx'
import DocumentStatus from './DocumentStatus.jsx'
import Icon from './Icon.jsx'
import MixedText from './MixedText.jsx'
import { useTexts } from './preferences.jsx'
import { useAccessName } from './useDepartmentName.js'

// The card with the document itself: only what the backend says about it.
// An admin can change who sees the document: see DocumentAccess for departments and
// draft.
function DocumentDetails({
  document,
  status,
  isAdmin,
  departments,
  draft,
  onDraft,
  onOpenFile,
  onSaved,
  onMustLogIn,
}) {
  const texts = useTexts()
  const accessName = useAccessName()

  return (
    <section className="dp-panel dp-details">
      <div className="dp-details-heading">
        <span className="dp-details-icon">
          <Icon name="document" />
        </span>
        <h2>
          <bdi>
            <MixedText text={document.title} />
          </bdi>
        </h2>
        <button type="button" className="dp-open" onClick={onOpenFile}>
          <Icon name="open" />
          {texts.openOriginal}
        </button>
      </div>

      <dl className="dp-metadata">
        <div>
          <dt>{texts.status}</dt>
          <dd>
            <DocumentStatus status={status} />
          </dd>
        </div>
        {/* An admin sees the same in the fields below. */}
        {SHOW_DEPARTMENTS && !isAdmin && (
          <div>
            <dt>{texts.department}</dt>
            <dd>{accessName(document)}</dd>
          </div>
        )}
      </dl>

      {isAdmin && (
        <DocumentAccess
          document={document}
          draft={draft}
          onDraft={onDraft}
          departments={departments}
          onSaved={onSaved}
          onMustLogIn={onMustLogIn}
        />
      )}
    </section>
  )
}

export default DocumentDetails
