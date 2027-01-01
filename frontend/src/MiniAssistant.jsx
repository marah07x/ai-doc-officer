import { eyeShape } from './robotFace.js'
import './MiniAssistant.css'

// The small robot head: next to the greeting, where an answer will appear, and
// under the newest answer. It is only decoration.
// mood: 'thinking' while waiting for more than 3 seconds (it reads behind a small page and sometimes
// looks over it at you), 'hello' for the greeting (one blink and one look down at
// the question box), or 'still'. These movements are in the CSS.
// writeAnswer.js moves it when the answer arrives: it puts the page away, smiles,
// and is still again.
function MiniAssistant({ mood }) {
  return (
    <svg
      className={`mini-assistant ${mood}`}
      viewBox="0 0 28 20"
      aria-hidden="true"
    >
      <g className="head">
        <rect className="ear" x="0" y="7" width="3" height="6" rx="1.5" />
        <rect className="ear" x="25" y="7" width="3" height="6" rx="1.5" />
        <rect className="skull" x="1.7" y="0.5" width="24.6" height="19" rx="7" />
        <rect className="face" x="5" y="4.2" width="18" height="11.6" rx="5" />
        <g className="eyes">
          <path d={eyeShape(10.4)} />
          <path d={eyeShape(17.6)} />
        </g>
      </g>
      {mood === 'thinking' && (
        <g className="page">
          <g className="paper">
            <g className="folder">
              <path className="sheet" d="M14 11H20.9A1.6 1.6 0 0 1 22.5 12.6V21.4A1.6 1.6 0 0 1 20.9 23H14" />
              <path className="lines" d="M14.5 14.2h5M14.5 16.8h5M14.5 19.4h.5" />
              {/* The half that closes */}
              <g className="flap">
                <path className="sheet" d="M14 11H7.1A1.6 1.6 0 0 0 5.5 12.6V21.4A1.6 1.6 0 0 0 7.1 23H14" />
                <path className="lines front" d="M8.5 14.2H14.5M8.5 16.8H14.5M8.5 19.4H14.5" />
                <path className="lines back" d="M8.3 14.6h3" />
              </g>
              <path className="crease" opacity="0" d="M14 11v12" />
            </g>
          </g>
        </g>
      )}
    </svg>
  )
}

export default MiniAssistant
