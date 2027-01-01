import { useEffect, useState } from 'react'
import MiniAssistant from './MiniAssistant.jsx'
import { useTexts } from './preferences.jsx'

function partOfDay() {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 17) return 'afternoon'
  return 'evening'
}

// The robot, one line like "Good evening, Sami" and a question, on the empty
// Ask page.
function Greeting({ username }) {
  const texts = useTexts()
  const [part, setPart] = useState(partOfDay)

  // The page can stay open for hours, so look at the clock every minute.
  useEffect(() => {
    const timer = setInterval(() => setPart(partOfDay()), 60000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="greeting">
      <MiniAssistant mood="hello" />
      <h1>
        {texts.greetings[part]}
        <bdi>{username.charAt(0).toUpperCase() + username.slice(1)}</bdi>
      </h1>
      <p>{texts.greetingHelp}</p>
    </div>
  )
}

export default Greeting
