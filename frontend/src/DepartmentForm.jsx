import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { useTexts } from './preferences.jsx'
import SaveButtons from './SaveButtons.jsx'

const errorTexts = {
  403: 'adminsOnly',
  404: 'departmentMissing',
  409: 'departmentNameTaken',
  422: 'departmentNameWrong',
}

// Adds a department, or changes the names of one.
// names: { name_en, name_ar } as typed, and department: the one to change or null.
// onSend gets only what changed, and sends it to the backend.
function DepartmentForm({
  department,
  names,
  onNames,
  onSend,
  onCancel,
  onMustLogIn,
}) {
  const texts = useTexts()
  const form = useRef(null)
  const [working, setWorking] = useState(false)
  // { field, text }: the name of the wrong field or '', and the name of a text.
  const [error, setError] = useState(null)

  useEffect(() => {
    form.current.querySelector('input').focus()
  }, [])

  function fail(field, text) {
    setError({ field, text })
    form.current.querySelector(`[name="${field || 'name_en'}"]`).focus()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (working) return
    const name_en = names.name_en.trim()
    const name_ar = names.name_ar.trim()
    if (!name_en) return fail('name_en', 'departmentNeedsName')
    // The backend keeps the old Arabic name when it gets an empty one.
    if (department?.name_ar && !name_ar) return fail('name_ar', 'arabicNameStays')

    const changes = {}
    if (name_en !== department?.name_en) changes.name_en = name_en
    if (name_ar && name_ar !== department?.name_ar) changes.name_ar = name_ar
    if (Object.keys(changes).length === 0) return onCancel()

    setWorking(true)
    setError(null)
    try {
      await onSend(changes)
    } catch (error) {
      if (error.mustLogIn) return onMustLogIn()
      setWorking(false)
      const field = error.status === 409 ? 'name_en' : ''
      fail(field, errorTexts[error.status] ?? 'somethingWrong')
    }
  }

  function field(name, label, dir) {
    return (
      <label className="field">
        {label}
        <input
          name={name}
          dir={dir}
          lang={dir === 'rtl' ? 'ar' : 'en'}
          maxLength={100}
          autoComplete="off"
          value={names[name]}
          readOnly={working}
          aria-invalid={error?.field === name || undefined}
          aria-describedby={error ? 'ad-form-error' : undefined}
          onChange={(event) => onNames({ ...names, [name]: event.target.value })}
        />
      </label>
    )
  }

  return (
    <form
      ref={form}
      className="ad-form"
      aria-label={
        department
          ? `${texts.rename}: ${department.name_en}`
          : texts.addDepartment
      }
      onSubmit={handleSubmit}
    >
      {field('name_en', texts.nameEn, 'ltr')}
      {field('name_ar', texts.nameAr, 'rtl')}
      <SaveButtons
        saveLabel={department ? undefined : texts.add}
        working={working}
        onCancel={onCancel}
      />
      {error && (
        <p className="field-error" id="ad-form-error" role="alert">
          <Icon name="error" />
          {texts[error.text]}
        </p>
      )}
    </form>
  )
}

export default DepartmentForm
