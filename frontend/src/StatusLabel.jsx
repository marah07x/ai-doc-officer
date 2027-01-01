import { useTexts } from './preferences.jsx'

const knownStatuses = [
  'approved',
  'issued',
  'draft',
  'superseded',
  'pending',
  'overridden',
  'rejected',
]

// A colored label that always shows the status as a word too.
// A status we have no word for is shown as the backend sent it.
function StatusLabel({ status }) {
  const texts = useTexts()
  const color = knownStatuses.includes(status) ? status : 'other'
  return (
    <span className={`status status-${color}`}>
      <span className="visually-hidden">{texts.status}: </span>
      {texts.statuses[status] ?? status}
    </span>
  )
}

export default StatusLabel
