import { useRef, useState } from 'react'
import { login, passwordRecovery } from './api.js'
import BrandPanel from './BrandPanel.jsx'
import Icon from './Icon.jsx'
import Logo from './Logo.jsx'
import './LoginPage.css'
import PasswordRecovery from './PasswordRecovery.jsx'
import { useTexts } from './preferences.jsx'
import Switches from './Switches.jsx'
import TextField from './TextField.jsx'

// A link from a recovery email looks like #/reset/CODE.
function resetCode() {
  return window.location.hash.match(/^#\/reset\/(.+)$/)?.[1] ?? ''
}

// The login screen. onLogin is called with the user after a successful login.
function LoginPage({ onLogin }) {
  const [recovering, setRecovering] = useState(
    passwordRecovery !== null && resetCode() !== '',
  )

  function closeRecovery() {
    window.location.hash = ''
    setRecovering(false)
  }

  return (
    <div className="login">
      <BrandPanel />
      <div className="login-side">
        <header className="login-top">
          <Logo />
          <Switches />
        </header>
        <main className="login-main">
          {recovering ? (
            <PasswordRecovery
              recovery={passwordRecovery}
              code={resetCode()}
              onBack={closeRecovery}
            />
          ) : (
            <LoginForm
              onLogin={onLogin}
              onForgot={passwordRecovery && (() => setRecovering(true))}
            />
          )}
        </main>
      </div>
    </div>
  )
}

// The name of the text for a failed login.
function loginError(error) {
  if (error.wrongLogin) return 'wrongLogin'
  if (error.status === 429) return 'tooManyLogins'
  return 'somethingWrong'
}

function LoginForm({ onLogin, onForgot }) {
  const texts = useTexts()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  // The names of texts, so an error follows the language too.
  const [errors, setErrors] = useState({}) // { username, password, form }
  const form = useRef(null)

  async function handleSubmit(event) {
    event.preventDefault() // stops the browser from reloading the page
    if (loading) return
    if (!username || !password) {
      setErrors({
        username: username ? undefined : 'usernameMissing',
        password: password ? undefined : 'passwordMissing',
      })
      form.current.elements[username ? 'password' : 'username'].focus()
      return
    }

    setLoading(true)
    setErrors({})
    try {
      onLogin(await login(username, password))
    } catch (error) {
      setErrors({ form: loginError(error) })
      setLoading(false)
      if (error.wrongLogin) form.current.elements.username.focus()
    }
  }

  return (
    <>
      <h1>{texts.welcome}</h1>
      <p className="login-help">{texts.welcomeHelp}</p>
      <form ref={form} onSubmit={handleSubmit} noValidate>
        <TextField
          label={texts.username}
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={username}
          onChange={setUsername}
          error={texts[errors.username]}
        />
        <TextField
          label={texts.password}
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          error={texts[errors.password]}
        />
        {onForgot && (
          <button type="button" className="link-button" onClick={onForgot}>
            {texts.forgotPassword}
          </button>
        )}
        {errors.form && (
          <p className="field-error" role="alert">
            <Icon name="error" />
            {texts[errors.form]}
          </p>
        )}
        <button type="submit" className="primary" disabled={loading}>
          {loading ? texts.signingIn : texts.signIn}
        </button>
      </form>
    </>
  )
}

export default LoginPage
