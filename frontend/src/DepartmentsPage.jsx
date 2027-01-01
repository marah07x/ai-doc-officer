import { useEffect, useRef, useState } from 'react'
import './AdminPages.css'
import {
  createDepartment,
  deleteDepartment,
  getDepartments,
  updateDepartment,
} from './api.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import DepartmentForm from './DepartmentForm.jsx'
import './DocumentsPage.css'
import Icon from './Icon.jsx'
import './LettersPage.css'
import PageState from './PageState.jsx'
import { useTexts } from './preferences.jsx'
import { useUnsaved } from './unsavedChanges.js'
import { useAdminList } from './useAdminList.js'

// The same order as in the backend.
const inOrder = (list) =>
  list.toSorted((a, b) => a.name_en.localeCompare(b.name_en, 'en'))

// Deleting cannot work with these. With another error, the user can try again.
const finalErrors = {
  403: 'adminsOnly',
  404: 'departmentMissing',
  409: 'departmentInUse',
}

// Only for an admin: the departments and their names.
// onRenamed gets the department as the backend now has it.
// leaveFirst(action): does the action, or first asks when something is not saved.
function DepartmentsPage({ onSaved, onRenamed, leaveFirst, onMustLogIn }) {
  const texts = useTexts()
  const {
    data: departments,
    setData: setDepartments,
    hasFailed,
    reload,
  } = useAdminList(getDepartments, onMustLogIn)
  // The one open form, or null: { id, name_en, name_ar }. id 'new' adds one.
  const [form, setForm] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const card = useRef(null)
  const nextFocus = useRef(null) // a selector, for after the page has changed

  const edited = departments?.find((one) => one.id === form?.id)
  const isChanged =
    form !== null &&
    (form.name_en !== (edited?.name_en ?? '') ||
      form.name_ar !== (edited?.name_ar ?? ''))
  useUnsaved(isChanged ? 'unsaved' : null)

  // The button that was pressed is gone when a form closes.
  useEffect(() => {
    if (!nextFocus.current) return
    card.current.querySelector(nextFocus.current)?.focus()
    nextFocus.current = null
  }, [form, departments])

  function openForm(id, name_en = '', name_ar = '') {
    leaveFirst(() => setForm({ id, name_en, name_ar: name_ar ?? '' }))
  }

  // A late reply must not close another form that was opened in the meantime.
  function closeForm(id) {
    nextFocus.current =
      id === 'new' ? '.ad-add' : `[data-id="${id}"] .ad-rename`
    setForm((current) => (current?.id === id ? null : current))
  }

  async function add(names) {
    const added = await createDepartment(names)
    setDepartments((current) => inOrder([...current, added]))
    closeForm('new')
    onSaved('departmentAdded')
  }

  async function rename(id, names) {
    const changed = await updateDepartment(id, names)
    setDepartments((current) =>
      inOrder(current.map((one) => (one.id === id ? changed : one))),
    )
    closeForm(id)
    onRenamed(changed)
    onSaved('accessSaved')
  }

  function forget(id) {
    nextFocus.current = '.ad-add'
    setDepartments((current) => current.filter((one) => one.id !== id))
    setForm((current) => (current?.id === id ? null : current))
  }

  async function remove() {
    try {
      await deleteDepartment(toDelete.id)
    } catch (error) {
      if (error.status === 404) forget(toDelete.id)
      throw error
    }
    forget(toDelete.id)
    setToDelete(null)
    onSaved('departmentDeleted')
  }

  const formFor = (department) => (
    <DepartmentForm
      key={form.id}
      department={department}
      names={form}
      onNames={setForm}
      onSend={(names) => (department ? rename(department.id, names) : add(names))}
      onCancel={() => closeForm(form.id)}
      onMustLogIn={onMustLogIn}
    />
  )

  return (
    <main className="page dp-page lt-page ad-page">
      <h1>{texts.departments}</h1>
      <p className="page-help">{texts.departmentsHelp}</p>

      <section
        ref={card}
        className="dp-panel dp-workspace ad-card"
        aria-labelledby="ad-departments"
      >
        <header className="ad-head">
          <h2 id="ad-departments">
            {texts.departments}{' '}
            {departments && (
              <span className="dp-count">{departments.length}</span>
            )}
          </h2>
          {departments && form?.id !== 'new' && (
            <button
              type="button"
              className="ad-add"
              onClick={() => openForm('new')}
            >
              <Icon name="plus" />
              {texts.addDepartment}
            </button>
          )}
        </header>

        {form?.id === 'new' && formFor(null)}
        {!departments && (
          <div className="ad-state">
            <PageState
              error={hasFailed && texts.departmentsFailed}
              onRetry={reload}
            />
          </div>
        )}
        {departments?.length === 0 && (
          <p className="dp-empty" role="status">
            {texts.noDepartmentsYet}
          </p>
        )}
        <ul>
          {departments?.map((department) => {
            const { id, name_en, name_ar } = department
            if (form?.id === id) return <li key={id}>{formFor(department)}</li>
            return (
              <li key={id} data-id={id} className="ad-row ad-department">
                <div>
                  <strong>
                    <bdi lang="en">{name_en}</bdi>
                  </strong>
                  {name_ar && (
                    <p className="ad-note">
                      <bdi lang="ar">{name_ar}</bdi>
                    </p>
                  )}
                </div>
                <div className="ad-actions">
                  <button
                    type="button"
                    className="quiet-button ad-rename"
                    aria-label={`${texts.rename}: ${name_en}`}
                    onClick={() => openForm(id, name_en, name_ar)}
                  >
                    {texts.rename}
                  </button>
                  <button
                    type="button"
                    className="quiet-button ad-delete"
                    aria-label={`${texts.delete}: ${name_en}`}
                    onClick={() => setToDelete(department)}
                  >
                    {texts.delete}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      {toDelete && (
        <ConfirmDialog
          title={texts.deleteDepartmentQuestion}
          help={texts.deleteDepartmentHelp}
          confirmLabel={texts.delete}
          isDanger
          finalErrors={finalErrors}
          onConfirm={remove}
          onClose={() => setToDelete(null)}
          onMustLogIn={onMustLogIn}
        >
          <bdi lang="en">{toDelete.name_en}</bdi>
          {toDelete.name_ar && (
            <>
              {' · '}
              <bdi lang="ar">{toDelete.name_ar}</bdi>
            </>
          )}
        </ConfirmDialog>
      )}
    </main>
  )
}

export default DepartmentsPage
