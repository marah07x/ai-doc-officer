import { useCallback, useState } from 'react'
import { logout } from './api.js'
import LoginPage from './LoginPage.jsx'
import Workspace from './Workspace.jsx'

function App() {
  const [user, setUser] = useState(null) // what login() returns, or null

  // Runs for the Sign out button, and when the backend returns 401.
  // Everything about the user lives inside Workspace, so hiding it erases all.
  // (useCallback keeps this the same function each time App is drawn.)
  const handleLogout = useCallback(() => {
    logout()
    setUser(null)
    window.location.hash = ''
  }, [])

  if (!user) return <LoginPage onLogin={setUser} />
  return (
    <Workspace
      user={user}
      onDepartment={(department) =>
        setUser((current) => ({ ...current, department }))
      }
      onLogout={handleLogout}
    />
  )
}

export default App
