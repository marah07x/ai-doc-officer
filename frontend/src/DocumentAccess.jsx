import { useState } from 'react'
import AccessFields from './AccessFields.jsx'
import { updateDocument } from './api.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import { accessChanges, accessOf } from './documentAccess.js'
import Icon from './Icon.jsx'
import { useTexts } from './preferences.jsx'
import SaveButtons from './SaveButtons.jsx'

const errorTexts = {
  403: 'adminsOnly',
  404: 'fileMissing',
  422: 'departmentGone',
}

// Only for an admin: changes who can open a document.
// draft: what was changed but not saved, or null. The page keeps it, because the
// document must then stay open. departments is null while they load.
function DocumentAccess({
  document,
  draft,
  onDraft,
  departments,
  onSaved,
  onMustLogIn,
}) {
  const texts = useTexts()
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('') // the name of a text
  const [asking, setAsking] = useState(false) // before sharing with everyone

  function change(access) {
    const isSame = Object.keys(accessChanges(document, access)).length === 0
    setError('')
    onDraft(isSame ? null : access)
  }

  async function save() {
    setAsking(false)
    setWorking(true)
    setError('')
    try {
      const changed = await updateDocument(
        document.id,
        accessChanges(document, draft),
      )
      onDraft(null)
      onSaved(changed)
    } catch (error) {
      if (error.mustLogIn) {
        onMustLogIn()
        return
      }
      setError(errorTexts[error.status] ?? 'somethingWrong')
    }
    setWorking(false)
  }

  return (
    <section className="ad-document-access" aria-labelledby="ad-access">
      <h3 id="ad-access">{texts.documentAccess}</h3>
      <AccessFields
        access={draft ?? accessOf(document)}
        onAccess={change}
        departments={departments}
        current={document.department}
        disabled={working}
      >
        {draft && (
          <SaveButtons
            working={working}
            onSave={() => {
              if (draft.isShared && !document.is_shared) setAsking(true)
              else save()
            }}
            onCancel={() => {
              setError('')
              onDraft(null)
            }}
          />
        )}
      </AccessFields>
      {error && (
        <p className="field-error" role="alert">
          <Icon name="error" />
          {texts[error]}
        </p>
      )}
      {asking && (
        <ConfirmDialog
          title={texts.shareQuestion}
          help={texts.shareHelp}
          confirmLabel={texts.shareWithAll}
          onConfirm={save}
          onClose={() => setAsking(false)}
        >
          <bdi>{document.title}</bdi>
        </ConfirmDialog>
      )}
    </section>
  )
}

export default DocumentAccess
