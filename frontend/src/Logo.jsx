import red from './assets/cavt-red.png'
import white from './assets/cavt-white.png'
import { usePreferences } from './preferences.jsx'

// Change this to false to show "CAVT" as text instead of the logo picture.
const SHOW_LOGO_PICTURE = true

// The CAVT logo. It is red on a light background and white on a dark one.
// onBurgundy is for places that are dark in both themes.
function Logo({ onBurgundy = false }) {
  const { theme } = usePreferences()
  if (!SHOW_LOGO_PICTURE) return <strong className="logo-text">CAVT</strong>
  return (
    <img
      className="logo"
      src={onBurgundy || theme === 'dark' ? white : red}
      alt="CAVT"
      width="1359"
      height="414"
    />
  )
}

export default Logo
