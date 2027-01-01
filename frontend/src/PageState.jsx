import Icon from './Icon.jsx'
import { useTexts } from './preferences.jsx'

// What a page shows while it loads, or when loading failed.
function PageState({ error, onRetry }) {
  const texts = useTexts()
  if (!error) {
    return (
      <p className="waiting" role="status">
        {texts.loading}
      </p>
    )
  }
  return (
    <div className="load-error" role="alert">
      <p>
        <Icon name="error" />
        {error}
      </p>
      <button type="button" onClick={onRetry}>
        {texts.tryAgain}
      </button>
    </div>
  )
}

export default PageState
