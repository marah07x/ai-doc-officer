import FolderPath from './FolderPath.jsx'
import FolderSelect from './FolderSelect.jsx'
import Icon from './Icon.jsx'
import { useTexts } from './preferences.jsx'

// Picks another folder for a request. Nothing is sent from here: the folder only
// counts when the manager approves.
// error: a text, or nothing. draft: the folder in the menu, '' = none yet.
export function FolderEditor({
  folder,
  draft,
  error,
  onDraft,
  onUse,
  onCancel,
}) {
  const texts = useTexts()
  return (
    <div className="ap-editor">
      {error && (
        <p className="field-error" role="alert">
          <Icon name="error" />
          {error}
        </p>
      )}
      <div>
        <p className="ap-folder-label">{texts.originalFolder}</p>
        <FolderPath folder={folder} />
      </div>
      <FolderSelect
        label={texts.otherFolder}
        value={draft}
        onChange={onDraft}
        without={folder}
      />
      <div className="ap-editor-actions">
        <button
          type="button"
          className="primary"
          onClick={onUse}
          disabled={!draft}
        >
          {texts.useFolder}
        </button>
        <button type="button" className="quiet-button" onClick={onCancel}>
          {texts.cancel}
        </button>
      </div>
    </div>
  )
}

// The original folder, and the one that is used when the manager approves.
export function FolderComparison({
  folder,
  picked,
  onRestore,
  onChange,
  disabled,
}) {
  const texts = useTexts()
  return (
    <>
      <div className="ap-comparison">
        <div>
          <p className="ap-folder-label">{texts.originalFolder}</p>
          <FolderPath folder={folder} />
        </div>
        <div className="ap-picked">
          <Icon name="folder" />
          <div>
            <p className="ap-folder-label">{texts.selectedFolder}</p>
            <FolderPath folder={picked} />
          </div>
        </div>
      </div>
      <div className="ap-folder-actions">
        <button
          type="button"
          className="link-button"
          onClick={onRestore}
          disabled={disabled}
        >
          {texts.restoreOriginal}
        </button>
        <ChangeFolderButton onClick={onChange} disabled={disabled} />
      </div>
    </>
  )
}

export function ChangeFolderButton({ onClick, disabled }) {
  const texts = useTexts()
  return (
    <button
      type="button"
      className="link-button ap-change-folder"
      onClick={onClick}
      disabled={disabled}
    >
      {texts.changeFolder}
    </button>
  )
}
