import { createContext, useContext, useLayoutEffect, useState } from 'react'
import texts from './texts.js'

const PreferencesContext = createContext(null)

function read(name) {
  try {
    return localStorage.getItem(name)
  } catch {
    return null
  }
}

function save(name, value) {
  try {
    localStorage.setItem(name, value)
  } catch {
    // The browser blocks storage. The choice then only lasts for this visit.
  }
}

// The language and the colors. They are remembered in the browser. They say
// nothing about the user, so they stay after signing out.
export function PreferencesProvider({ children }) {
  const [language, setLanguage] = useState(
    read('language') === 'ar' ? 'ar' : 'en',
  )
  const [theme, setTheme] = useState(read('theme') === 'dark' ? 'dark' : 'light')

  useLayoutEffect(() => {
    const root = document.documentElement
    root.lang = language
    root.dir = language === 'ar' ? 'rtl' : 'ltr'
    document.title = `CAVT ${texts[language].productName}`
    save('language', language)
  }, [language])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    save('theme', theme)
  }, [theme])

  return (
    <PreferencesContext value={{ language, setLanguage, theme, setTheme }}>
      {children}
    </PreferencesContext>
  )
}

export function usePreferences() {
  return useContext(PreferencesContext)
}

// The direction of the picked language. An answer can be in the other language,
// so our own words inside it need their own direction.
export function useDirection() {
  return usePreferences().language === 'ar' ? 'rtl' : 'ltr'
}

// Returns the words in the language that is picked now.
export function useTexts() {
  return texts[usePreferences().language]
}
