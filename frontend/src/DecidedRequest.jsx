import DocumentStatus from './DocumentStatus.jsx'
import FolderSection from './FolderSection.jsx'
import Icon from './Icon.jsx'
import MixedText from './MixedText.jsx'
import { useTexts } from './preferences.jsx'
import RequestTimeline from './RequestTimeline.jsx'

// A request in the history. It can only be read.
// It does not say who picked the folder: the backend does not save that.
function DecidedRequest({ request }) {
  const texts = useTexts()
  const { decision } = request
  return (
    <article className="dp-panel ap-details">
      <header className="ap-header">
        <span className="dp-details-icon">
          <Icon name="document" />
        </span>
        <div>
          <h2>
            <bdi>
              <MixedText text={request.document.title} />
            </bdi>
          </h2>
          <DocumentStatus status={decision.status} />
        </div>
      </header>
      <div className="ap-body">
        <FolderSection title={texts.requestedFolder} folder={request.folder} />
        {decision.folder && (
          <FolderSection title={texts.finalFolder} folder={decision.folder} />
        )}
        {decision.reason && (
          <section className="ap-section">
            <h3>{texts.reason}</h3>
            <p>
              <bdi>
                <MixedText text={decision.reason} />
              </bdi>
            </p>
          </section>
        )}
        <p className="ap-simulation">{texts.simulation}</p>
        <RequestTimeline request={request} />
      </div>
    </article>
  )
}

export default DecidedRequest
