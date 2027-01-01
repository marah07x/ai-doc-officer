import './AdminPages.css'
import DepartmentSelect from './DepartmentSelect.jsx'
import Icon from './Icon.jsx'
import { useTexts } from './preferences.jsx'
import { useDepartmentName } from './useDepartmentName.js'

// Who can open a document: the department, and "Shared with everyone". The two do
// not depend on each other. Below them, one line says what they mean together.
// access: { department, isShared }. department is an id as a text, '' for none.
// departments is null while they load. current: the department that the document
// has now, or null. It is shown until the others are loaded.
// children: at the end of that line.
function AccessFields({
  access,
  onAccess,
  departments,
  current,
  disabled,
  children,
}) {
  const texts = useTexts()
  const departmentName = useDepartmentName()
  const { department, isShared } = access
  const all = departments ?? (current ? [current] : [])
  const picked = all.find((one) => String(one.id) === department)
  const onlyAdmins = !isShared && department === ''

  let explanation = texts.onlyAdminsOpen
  if (isShared) explanation = texts.everyoneOpens
  else if (picked) explanation = texts.departmentOpens(departmentName(picked))

  return (
    <div className="ad-access">
      <div className="ad-access-fields">
        <DepartmentSelect
          label={texts.department}
          value={department}
          onChange={(value) => onAccess({ ...access, department: value })}
          departments={all}
          disabled={disabled || !departments}
        >
          <option value="">{texts.noDepartment}</option>
        </DepartmentSelect>
        <label className="ad-check">
          <input
            type="checkbox"
            checked={isShared}
            disabled={disabled}
            onChange={(event) =>
              onAccess({ ...access, isShared: event.target.checked })
            }
          />
          {texts.sharedWithAll}
        </label>
      </div>
      <div className="ad-access-result">
        <p className={onlyAdmins ? 'ad-warning' : undefined} role="status">
          {onlyAdmins && <Icon name="warning" />}
          {explanation}
        </p>
        {children}
      </div>
    </div>
  )
}

export default AccessFields
