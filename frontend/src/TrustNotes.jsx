import { Fragment } from 'react'
import Icon from './Icon.jsx'
import { useDirection, useTexts } from './preferences.jsx'
import './TrustNotes.css'

// The limits of the documents behind an answer, in the order they are shown.
const cautions = {
  draft_source: 'fileClock',
  status_not_stated: 'fileText',
  low_quality_scan: 'fileSearch',
  unverified_figures: 'warning',
}

// All limits together in one box above the answer. Each one is shown once.
// A code we have no text for gets a general sentence: people never see the code.
export function Cautions({ codes }) {
  const texts = useTexts()
  const known = Object.keys(cautions).filter((code) => codes.includes(code))
  const hasOther = codes.some((code) => !Object.hasOwn(cautions, code))
  if (codes.length === 0) return null
  return (
    <TrustBox tone="caution" as="ul">
      {known.map((code) => (
        <TrustRow
          key={code}
          as="li"
          icon={cautions[code]}
          title={texts.trust[code].title}
        >
          <p>{texts.trust[code].help}</p>
        </TrustRow>
      ))}
      {hasOther && (
        <TrustRow as="li" icon="warning">
          <p>{texts.otherWarning}</p>
        </TrustRow>
      )}
    </TrustBox>
  )
}

// The AI did not answer. This is not about the documents.
export function AiUnavailable() {
  const texts = useTexts()
  return (
    <TrustBox tone="service">
      <TrustRow icon="error" title={texts.trust.llm_unavailable.title}>
        <p>{texts.trust.llm_unavailable.help}</p>
      </TrustRow>
    </TrustBox>
  )
}

// The documents have no answer. It never says that hidden documents exist.
export function NotFound({ hasNoDepartment }) {
  const texts = useTexts()
  return (
    <TrustBox tone="neutral">
      <TrustRow icon="notFound" title={texts.notFoundTitle}>
        <p>{texts.notFoundHelp}</p>
        <p>{texts.notFoundTry}</p>
        {hasNoDepartment && <p>{texts.noDepartmentHelp}</p>}
      </TrustRow>
    </TrustBox>
  )
}

// tone: caution, service or neutral
function TrustBox({ tone, as: Tag = 'div', children }) {
  return (
    <Tag className={`trust trust-${tone}`} dir={useDirection()}>
      {children}
    </Tag>
  )
}

function TrustRow({ as: Tag = Fragment, icon, title, children }) {
  return (
    <Tag>
      <Icon name={icon} />
      <div>
        {title && <h2>{title}</h2>}
        {children}
      </div>
    </Tag>
  )
}
