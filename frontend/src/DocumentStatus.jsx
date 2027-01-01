import { useTexts } from './preferences.jsx'

const colors = {
  needsFiling: 'amber',
  draft: 'amber',
  pending: 'blue',
  issued: 'blue',
  overridden: 'green',
  folderApproved: 'green',
  approved: 'green',
  rejected: 'red',
}

// The status of a document as a colored dot with the word. "Pending" says here
// what it waits for.
// A status we have no word for is shown as the backend sent it.
function DocumentStatus({ status }) {
  const texts = useTexts()
  const word =
    status === 'pending' ? texts.pendingApproval : texts.statuses[status]
  return (
    <span className={`document-status is-${colors[status] ?? 'gray'}`}>
      <span className="visually-hidden">{texts.status}: </span>
      {word ?? status}
    </span>
  )
}

export default DocumentStatus
