import Icon from './Icon.jsx'
import { useDirection, useTexts } from './preferences.jsx'

// Shows one yellow message for each warning code. A new code that we have no
// text for gets a general message: people never see the code.
function Warnings({ codes }) {
  const texts = useTexts()
  const direction = useDirection()
  // Two codes can have the same text. Show that text once.
  const messages = [...new Set(codes.map((code) => texts.warnings[code] ?? texts.otherWarning))]
  return messages.map((message) => (
    <p key={message} className="warning" dir={direction}>
      <Icon name="warning" />
      <bdi>{message}</bdi>
    </p>
  ))
}

export default Warnings
