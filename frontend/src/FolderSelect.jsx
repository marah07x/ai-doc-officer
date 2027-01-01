import { folders } from './filingGuide.js'
import { folderLabel } from './folderLabel.js'
import { useTexts } from './preferences.jsx'

const withoutSlashes = (folder) => folder.split('/').filter(Boolean).join('/')

// The folders of the filing guide. without: a folder to leave out, or nothing.
function FolderSelect({ label, value, onChange, disabled, without = '' }) {
  const texts = useTexts()
  const shown = folders.filter(
    (folder) => withoutSlashes(folder) !== withoutSlashes(without),
  )
  return (
    <label className="folder-select">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      >
        <option value="">{texts.chooseFolder}</option>
        {shown.map((folder) => (
          <option key={folder} value={folder} dir="ltr">
            {folderLabel(folder)}
          </option>
        ))}
      </select>
    </label>
  )
}

export default FolderSelect
