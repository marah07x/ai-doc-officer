import Icon from './Icon.jsx'
import { useTexts } from './preferences.jsx'

// A search field for a list, with a button that clears it.
function SearchField({ label, words, onWords }) {
  const texts = useTexts()
  return (
    <div className="dp-search">
      <Icon name="search" />
      <input
        type="search"
        dir={words ? 'auto' : undefined} // the placeholder is ours
        aria-label={label}
        placeholder={label}
        value={words}
        onChange={(event) => onWords(event.target.value)}
      />
      {words && (
        <button
          type="button"
          className="icon-button"
          aria-label={texts.clearSearch}
          title={texts.clearSearch}
          onClick={(event) => {
            onWords('')
            event.currentTarget.parentElement.querySelector('input').focus()
          }}
        >
          <Icon name="close" />
        </button>
      )}
    </div>
  )
}

export default SearchField
