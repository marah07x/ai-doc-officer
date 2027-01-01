import { useId, useState } from 'react'
import Icon from './Icon.jsx'
import { useTexts } from './preferences.jsx'

// A labeled field with its own error below it.
// type="password" adds a button that shows or hides the password.
function TextField({ label, type = 'text', value, onChange, error, ...rest }) {
  const texts = useTexts()
  const id = useId()
  const [shown, setShown] = useState(false)
  const isPassword = type === 'password'
  const toggleLabel = shown ? texts.hidePassword : texts.showPassword

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
        <input
          id={id}
          type={isPassword && shown ? 'text' : type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            className="icon-button"
            aria-label={toggleLabel}
            title={toggleLabel}
            onClick={() => setShown(!shown)}
          >
            <Icon name={shown ? 'eyeOff' : 'eye'} />
          </button>
        )}
      </div>
      {error && (
        <p className="field-error" id={`${id}-error`} role="alert">
          <Icon name="error" />
          {error}
        </p>
      )}
    </div>
  )
}

export default TextField
