import Icon from './Icon.jsx'
import { usePreferences, useTexts } from './preferences.jsx'

// The language and light/dark switches, for the side menu and the login page.
function Switches() {
  const texts = useTexts()
  const { language, setLanguage, theme, setTheme } = usePreferences()

  return (
    <div className="switches">
      <div className="switch" role="group" aria-label={texts.language}>
        <button
          type="button"
          lang="ar"
          aria-pressed={language === 'ar'}
          onClick={() => setLanguage('ar')}
        >
          العربية
        </button>
        <button
          type="button"
          lang="en"
          aria-pressed={language === 'en'}
          onClick={() => setLanguage('en')}
        >
          English
        </button>
      </div>
      <div
        className="switch theme-switch"
        role="group"
        aria-label={texts.appearance}
      >
        {['light', 'dark'].map((name) => (
          <button
            key={name}
            type="button"
            aria-label={texts[name]}
            title={texts[name]}
            aria-pressed={theme === name}
            onClick={() => setTheme(name)}
          >
            <Icon name={name === 'light' ? 'sun' : 'moon'} />
          </button>
        ))}
      </div>
    </div>
  )
}

export default Switches
