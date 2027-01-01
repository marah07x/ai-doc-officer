import { useEffect, useState } from 'react'
import Triangles from './Triangles.jsx'

// The burgundy side of the login page: large triangles that lie on top of each
// other. They fade in once and then stay still. Only the words change.

// Each triangle: its shade (0 is the darkest) and its shape. The last is on top.
const TRIANGLES = [
  [3, 'M-120 -120 L560 -120 L200 470 Z'],
  [4, 'M430 -160 L1120 -60 L700 560 Z'],
  [1, 'M120 60 L800 820 L-420 820 Z'],
  [3, 'M980 140 L900 900 L430 800 Z'],
  [0, 'M300 330 L760 1000 L-240 1000 Z'],
]

function BrandPanel() {
  return (
    <section className="brand-panel">
      <Triangles width={930} height={768} shapes={TRIANGLES} hasBackground />
      <BrandWords />
    </section>
  )
}

// The three big words. They start in Arabic and change to English and back every
// 5 seconds. They don't change for people who asked for less motion.
function BrandWords() {
  const [shown, setShown] = useState('ar')

  useEffect(() => {
    const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const timer = setInterval(() => {
      if (lessMotion.matches) return
      setShown((now) => (now === 'ar' ? 'en' : 'ar'))
    }, 5000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div
      className="brand-words"
      role="img"
      aria-label="اسأل. اعرف. تحقّق. Ask. Know. Verify."
    >
      <p lang="ar" dir="rtl" className={shown === 'ar' ? 'shown' : undefined}>
        <span>اسأل.</span> <span>اعرف.</span> <span>تحقّق.</span>
      </p>
      <p lang="en" dir="ltr" className={shown === 'en' ? 'shown' : undefined}>
        <span>Ask.</span> <span>Know.</span> <span>Verify.</span>
      </p>
    </div>
  )
}

export default BrandPanel
