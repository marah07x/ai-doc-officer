import Icon from './Icon.jsx'
import { localDate, localTime } from './localDate.js'
import { useTexts } from './preferences.jsx'

const icons = { approved: 'check', overridden: 'folder', rejected: 'close' }

// Who asked for a folder and who decided, and when. Only what the backend says.
function RequestTimeline({ request }) {
  const texts = useTexts()
  const { requestedBy, requestedAt, decision } = request
  return (
    <section className="ap-section">
      <h3>{texts.timeline}</h3>
      <ol className="ap-timeline">
        <Step
          icon="document"
          text={texts.timelineRequested}
          by={requestedBy}
          at={requestedAt}
        />
        {decision ? (
          <Step
            icon={icons[decision.status]}
            text={texts.timelineDecided[decision.status]}
            by={decision.by}
            at={decision.at}
          />
        ) : (
          <li>
            <Icon name="clock" />
            <span>{texts.awaitingApproval}</span>
          </li>
        )}
      </ol>
    </section>
  )
}

// "Approved by mona, 2026-12-30 14:05". by and at can be missing.
function Step({ icon, text, by, at }) {
  const texts = useTexts()
  return (
    <li>
      <Icon name={icon} />
      <span>
        {by ? (
          <>
            {text.by} <bdi>{by}</bdi>
          </>
        ) : (
          text.alone
        )}
        {at && (
          <>
            {texts.comma}{' '}
            <bdi dir="ltr" className="one-line">
              {localDate(at)} {localTime(at)}
            </bdi>
          </>
        )}
      </span>
    </li>
  )
}

export default RequestTimeline
