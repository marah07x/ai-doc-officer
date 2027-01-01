import { useState } from 'react'
import Icon from './Icon.jsx'
import { useTexts } from './preferences.jsx'
import TextField from './TextField.jsx'

// Resetting a forgotten password. Not reachable yet: see passwordRecovery in
// api.js. Each success screen only shows after the backend has answered.
// With a code (from the link in the email) it starts at the new password.
function PasswordRecovery({ recovery, code, onBack }) {
  const texts = useTexts()
  const [step, setStep] = useState(code ? 'reset' : 'request')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [repeated, setRepeated] = useState('')
  const [error, setError] = useState('') // the name of a text
  const [loading, setLoading] = useState(false)

  async function run(action, nextStep) {
    setLoading(true)
    setError('')
    try {
      await action()
      setStep(nextStep)
    } catch (error) {
      const isExpired = step === 'reset' && [400, 404, 410].includes(error.status)
      if (isExpired) setStep('expired')
      else setError('somethingWrong')
    } finally {
      setLoading(false)
    }
  }

  function handleRequest(event) {
    event.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email)) setError('emailMissing')
    else run(() => recovery.request(email), 'sent')
  }

  function handleReset(event) {
    event.preventDefault()
    if (!password) setError('passwordMissing')
    else if (password !== repeated) setError('passwordsDiffer')
    else run(() => recovery.reset(code, password), 'done')
  }

  const backButton = (
    <button type="button" className="link-button" onClick={onBack}>
      {texts.backToSignIn}
    </button>
  )

  if (step === 'request') {
    return (
      <>
        <h1>{texts.forgotPassword}</h1>
        <p className="login-help">{texts.forgotHelp}</p>
        <form onSubmit={handleRequest} noValidate>
          <TextField
            label={texts.email}
            type="email"
            autoComplete="email"
            dir="ltr"
            value={email}
            onChange={setEmail}
            error={texts[error]}
          />
          <button type="submit" className="primary" disabled={loading}>
            {texts.sendInstructions}
          </button>
          {backButton}
        </form>
      </>
    )
  }

  if (step === 'reset') {
    return (
      <>
        <h1>{texts.newPasswordTitle}</h1>
        <form onSubmit={handleReset} noValidate>
          <TextField
            label={texts.newPassword}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
          />
          <TextField
            label={texts.repeatPassword}
            type="password"
            autoComplete="new-password"
            value={repeated}
            onChange={setRepeated}
            error={texts[error]}
          />
          <button type="submit" className="primary" disabled={loading}>
            {texts.savePassword}
          </button>
          {backButton}
        </form>
      </>
    )
  }

  if (step === 'expired') {
    return (
      <div role="status">
        <h1>{texts.newPasswordTitle}</h1>
        <p className="login-help">{texts.linkExpired}</p>
        <button
          type="button"
          className="primary"
          onClick={() => setStep('request')}
        >
          {texts.forgotPassword}
        </button>
        {backButton}
      </div>
    )
  }

  const isDone = step === 'done'
  return (
    <div role="status">
      <span className="success-mark">
        <Icon name="check" />
      </span>
      <h1>{isDone ? texts.passwordSaved : texts.requestSent}</h1>
      <p className="login-help">
        {isDone ? texts.passwordSavedHelp : texts.requestSentHelp}
      </p>
      {error && <p className="field-error">{texts[error]}</p>}
      {!isDone && (
        <button
          type="button"
          disabled={loading}
          onClick={() => run(() => recovery.request(email), 'sent')}
        >
          {texts.sendAgain}
        </button>
      )}
      {backButton}
    </div>
  )
}

export default PasswordRecovery
