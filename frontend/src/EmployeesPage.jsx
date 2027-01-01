import { useState } from 'react'
import './AdminPages.css'
import { getDepartments, getUsers, updateUser } from './api.js'
import DepartmentSelect from './DepartmentSelect.jsx'
import './DocumentsPage.css'
import Icon from './Icon.jsx'
import './LettersPage.css'
import PageState from './PageState.jsx'
import { useTexts } from './preferences.jsx'
import SaveButtons from './SaveButtons.jsx'
import SearchField from './SearchField.jsx'
import { useUnsaved } from './unsavedChanges.js'
import { useAdminList } from './useAdminList.js'
import { useDepartmentName } from './useDepartmentName.js'

async function getAll() {
  const [users, departments] = await Promise.all([getUsers(), getDepartments()])
  return { users, departments }
}

// The department of a user, as a value of DepartmentSelect.
const departmentOf = (user) => String(user.department?.id ?? '')

// Only an administrator and a manager have a badge. An administrator can have any
// role, so is_admin comes first.
function badgeOf(user) {
  if (user.is_admin === true) return 'ad-badge is-admin'
  return user.role === 'manager' ? 'ad-badge' : undefined
}

const errorTexts = {
  403: 'adminsOnly',
  404: 'employeeGone',
  422: 'departmentGone',
}

// Only for an admin: who is in which department. The backend has no full names.
// onSaved gets the user as the backend now has it, and a sentence about the change.
function EmployeesPage({ onSaved, onMustLogIn }) {
  const texts = useTexts()
  const departmentName = useDepartmentName()
  const { data, setData, hasFailed, reload } = useAdminList(getAll, onMustLogIn)
  const [words, setWords] = useState('')
  // User id -> { value, working, error }, only for the rows that changed.
  // value is the picked department, error is the name of a text.
  const [changes, setChanges] = useState({})
  const users = data?.users ?? []
  useUnsaved(Object.keys(changes).length > 0 ? 'unsaved' : null)

  // A changed row stays in the list, so nobody forgets to save it.
  const wanted = words.trim().toLowerCase()
  const matches = users.filter((user) =>
    user.username.toLowerCase().includes(wanted),
  )
  const shown = users.filter(
    (user) => changes[user.id] || matches.includes(user),
  )

  const change = (id, more) =>
    setChanges((current) => ({ ...current, [id]: { ...current[id], ...more } }))

  // The row is as the backend has it.
  function finish(id) {
    setChanges((current) => {
      const others = { ...current }
      delete others[id]
      return others
    })
  }

  function pick(user, value) {
    if (value === departmentOf(user)) finish(user.id)
    else change(user.id, { value, error: null })
  }

  async function save(user) {
    const { value } = changes[user.id]
    change(user.id, { working: true, error: null })
    try {
      const saved = await updateUser(user.id, value === '' ? null : Number(value))
      setData((current) => ({
        ...current,
        users: current.users.map((one) => (one.id === saved.id ? saved : one)),
      }))
      finish(user.id)
      onSaved(
        saved,
        saved.department
          ? texts.nowIn(saved.username, departmentName(saved.department))
          : texts.nowInNone(saved.username),
      )
    } catch (error) {
      if (error.mustLogIn) {
        onMustLogIn()
        return
      }
      change(user.id, {
        working: false,
        error: errorTexts[error.status] ?? 'somethingWrong',
      })
      if (error.status === 422) reload() // the newest departments
    }
  }

  return (
    <main className="page dp-page lt-page ad-page">
      <h1>{texts.employees}</h1>
      <p className="page-help">{texts.employeesHelp}</p>

      <section
        className="dp-panel dp-workspace ad-card ad-employees"
        aria-label={texts.employees}
      >
        <header className="ad-head">
          {/* All accounts, also while searching */}
          <p className="ad-total">
            {data && (
              <>
                <strong>{users.length}</strong> {texts.totalAccounts}
              </>
            )}
          </p>
          <SearchField
            label={texts.searchEmployees}
            words={words}
            onWords={setWords}
          />
        </header>

        {!data && (
          <div className="ad-state">
            <PageState
              error={hasFailed && texts.employeesFailed}
              onRetry={reload}
            />
          </div>
        )}
        {data && shown.length === 0 && (
          <p className="dp-empty" role="status">
            {users.length === 0 ? texts.noEmployees : texts.noEmployeeMatches}
          </p>
        )}
        {shown.length > 0 && (
          <div className="ad-columns" aria-hidden="true">
            <span>{texts.username}</span>
            <span>{texts.role}</span>
            <span>{texts.department}</span>
          </div>
        )}
        {/* For someone who only hears the page */}
        <p className="visually-hidden" role="status">
          {wanted && shown.length > 0 && texts.found(matches.length)}
        </p>
        <ul>
          {shown.map((user) => {
            const { value, working, error } = changes[user.id] ?? {}
            // is_admin can be missing. Then we do not know, and say nothing about it.
            // An admin can open everything, also without a department.
            const isAdmin = user.is_admin === true
            const losesAccess = value === '' && user.is_admin === false
            return (
              <li key={user.id} className="ad-row ad-person">
                <strong>
                  <bdi>{user.username}</bdi>
                </strong>
                <span className="ad-note">
                  <span className="visually-hidden">{texts.role}: </span>
                  <span className={badgeOf(user)}>
                    {isAdmin
                      ? texts.administrator
                      : (texts.roles[user.role] ?? user.role)}
                  </span>
                </span>
                <DepartmentSelect
                  label={
                    <span className="visually-hidden">
                      {texts.department}: {user.username}
                    </span>
                  }
                  value={value ?? departmentOf(user)}
                  onChange={(picked) => pick(user, picked)}
                  departments={data.departments}
                  disabled={working}
                >
                  <option value="">{texts.noDepartment}</option>
                </DepartmentSelect>
                {value !== undefined && !error && (
                  <p
                    className={`ad-before${losesAccess ? ' is-warning' : ''}`}
                    role="status"
                  >
                    {losesAccess && <Icon name="warning" />}
                    <span>
                      {texts.wasIn(
                        user.department
                          ? departmentName(user.department)
                          : texts.noDepartment,
                      )}
                      {losesAccess && ` ${texts.onlyShared}`}
                    </span>
                  </p>
                )}
                {value !== undefined && (
                  <SaveButtons
                    about={user.username}
                    working={working}
                    onSave={() => save(user)}
                    onCancel={() => finish(user.id)}
                  />
                )}
                {error && (
                  <p className="field-error" role="alert">
                    <Icon name="error" />
                    {texts[error]}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    </main>
  )
}

export default EmployeesPage
