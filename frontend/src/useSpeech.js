import { useCallback, useEffect, useRef, useState } from 'react'

// The speech recognition of the browser. Not every browser has it.
const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition

export const canListen = Boolean(Recognition)

// The errors of the browser -> the name of our text.
const errorTexts = {
  'not-allowed': 'micBlocked',
  'service-not-allowed': 'micBlocked',
  'no-speech': 'nothingHeard',
}

// Turns speech into text. onWords gets everything heard since the start, again
// and again while someone speaks. onError gets the name of a text.
export function useSpeech(language, onError) {
  const [isListening, setIsListening] = useState(false)
  const current = useRef(null)

  // Stops at once and ignores the words that are still coming.
  const cancel = useCallback(() => {
    const recognition = current.current
    current.current = null
    recognition?.abort()
    setIsListening(false)
  }, [])

  // Also when the language changes or the page closes.
  useEffect(() => cancel, [cancel, language])

  function start(onWords) {
    cancel()
    const recognition = new Recognition()
    const isCurrent = () => current.current === recognition
    current.current = recognition
    recognition.lang = language === 'ar' ? 'ar-JO' : 'en-US'
    recognition.continuous = true
    recognition.interimResults = true
    recognition.onresult = (event) => {
      if (!isCurrent()) return
      const parts = [...event.results].map((result) => result[0].transcript)
      onWords(parts.map((part) => part.trim()).join(' '))
    }
    recognition.onerror = (event) => {
      if (!isCurrent() || event.error === 'aborted') return
      onError(errorTexts[event.error] ?? 'speechFailed')
    }
    recognition.onend = () => {
      if (!isCurrent()) return
      current.current = null
      setIsListening(false)
    }
    try {
      recognition.start()
      setIsListening(true)
    } catch {
      current.current = null
      onError('speechFailed')
    }
  }

  // Stops listening, but still takes the last words.
  const stop = useCallback(() => {
    current.current?.stop()
    setIsListening(false)
  }, [])

  return { isListening, start, stop, cancel }
}
