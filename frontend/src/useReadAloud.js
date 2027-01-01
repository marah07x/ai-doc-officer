import { useCallback, useEffect, useRef, useState } from 'react'
import {
  findSentences,
  loadVoices,
  pickVoice,
  prepareVoices,
} from './readAloud.js'

// Not every browser can read aloud.
export const canRead = 'speechSynthesis' in window

const missingTexts = { ar: 'noArabicVoice', en: 'noEnglishVoice' }

// Marks the sentence that is read now. This does not change the page itself, so
// nothing can move. An old browser reads without it.
function highlight(ranges) {
  if (!window.CSS?.highlights) return
  if (ranges.length > 0) CSS.highlights.set('reading', new Highlight(...ranges))
  else CSS.highlights.delete('reading')
}

// The color comes softly. With reduced motion it is there at once.
function fadeIn(element) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  element.animate([{ '--reading': 'transparent' }, {}], {
    duration: 250,
    easing: 'ease-out',
  })
}

// Reads one answer at a time. reading is null or { index, isOn, notes }:
// the number of the message, if it speaks now, and the names of our small texts.
export function useReadAloud() {
  const [reading, setReading] = useState(null)
  const current = useRef(null) // changes with every start and stop

  const silence = useCallback(() => {
    if (!canRead || !current.current) return
    clearInterval(current.current.timer)
    current.current = null
    speechSynthesis.cancel()
    highlight([])
  }, [])

  const stop = useCallback(() => {
    silence()
    setReading(null)
  }, [silence])

  // The browser keeps talking after a page closes, so we stop it ourselves.
  useEffect(() => {
    if (!canRead) return
    prepareVoices()
    window.addEventListener('pagehide', silence)
    return () => {
      window.removeEventListener('pagehide', silence)
      silence()
    }
  }, [silence])

  // Escape only stops the reading, wherever the focus is. A window that is open
  // closes too.
  const isOn = reading?.isOn ?? false
  useEffect(() => {
    if (!isOn) return
    function handleEscape(event) {
      if (event.key !== 'Escape') return
      stop()
      if (document.querySelector('dialog[open]')) return
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('keydown', handleEscape, true)
    return () => window.removeEventListener('keydown', handleEscape, true)
  }, [isOn, stop])

  async function start(index, reply) {
    silence()
    const run = { timer: null }
    const isCurrent = () => current.current === run
    current.current = run
    setReading({ index, isOn: true, notes: [] })

    const sentences = findSentences(reply)
    const parts = sentences.flatMap((sentence) => sentence.parts)
    const voices = await loadVoices(parts.map(({ language }) => language))
    if (!isCurrent()) return
    const voiceOf = {
      ar: pickVoice(voices, 'ar'),
      en: pickVoice(voices, 'en'),
    }
    const missing = new Set()
    const steps = []
    for (const { language, parts, ranges } of sentences) {
      if (!voiceOf[language]) {
        missing.add(missingTexts[language])
        continue
      }
      for (const part of parts) {
        const voice = voiceOf[part.language]
        if (voice) steps.push({ text: part.text, voice, ranges })
        else missing.add(missingTexts[part.language])
      }
    }
    const isOnline = steps.some(({ voice }) => !voice.localService)

    function finish(...notes) {
      silence()
      const all = [...missing, ...notes]
      setReading(all.length > 0 ? { index, isOn: false, notes: all } : null)
    }

    // An online voice can fail while it connects, so each part gets a second try.
    function speak(place, isSecondTry = false) {
      if (!isCurrent()) return
      clearInterval(run.timer)
      if (place === steps.length) {
        finish()
        return
      }
      const { text, voice, ranges } = steps[place]
      if (!isSecondTry && ranges !== steps[place - 1]?.ranges) {
        highlight(ranges)
        fadeIn(reply)
      }
      const utterance = new SpeechSynthesisUtterance(text)
      run.utterance = utterance // or the browser can lose it and never end
      utterance.voice = voice
      utterance.lang = voice.lang
      const isMine = () => isCurrent() && run.utterance === utterance
      utterance.onend = () => isMine() && speak(place + 1)
      utterance.onerror = () => {
        if (!isMine()) return
        if (isSecondTry) finish('readingFailed')
        else speak(place, true)
      }
      speechSynthesis.speak(utterance)

      // Some browsers forget to say that a sentence has ended.
      let quiet = 0
      run.timer = setInterval(() => {
        const isBusy = speechSynthesis.speaking || speechSynthesis.pending
        quiet = isBusy ? 0 : quiet + 1
        if (quiet === 3) utterance.onend()
      }, 500)
    }

    if (steps.length === 0) {
      finish()
      return
    }
    setReading({
      index,
      isOn: true,
      notes: [...missing, ...(isOnline ? ['onlineVoice'] : [])],
    })
    speak(0)
  }

  return { reading, start, stop }
}
