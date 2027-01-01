// How the robot puts its page away and smiles when the answer arrives. Each
// function draws one moment, and all sizes are in the units of MiniAssistant.jsx.
export const PUT_AWAY = 600 // milliseconds: page away, eyes in the middle, smile

// From 0 to 1 while time goes from one moment to another.
export function part(time, from, to) {
  return Math.min(1, Math.max(0, (time - from) / (to - from)))
}

// The same way from 0 to 1, but with a slow start and a slow end.
export function soft(x) {
  // Never above 1, not even by a rounding error.
  return Math.min(1, x * x * x * (x * (x * 6 - 15) + 10))
}

function mix(from, to, x) {
  return from + (to - from) * x
}

// An eye is a line through 32 points. For the smile, each point moves from its
// place in the round eye to its place in a small curved line.
const POINTS = 32
const CAP = 0.14 // the part of the way that goes around an end of the smile
const roundEye = []
const smileEye = []

for (let index = 0; index < POINTS; index++) {
  const angle = Math.PI + (index / POINTS) * 2 * Math.PI
  roundEye.push([1.6 * Math.cos(angle), 2.1 * Math.sin(angle)])

  const isTop = index <= POINTS / 2
  const way = isTop ? index / (POINTS / 2) : 2 - index / (POINTS / 2)
  const along = Math.min(1, Math.max(0, (way - CAP) / (1 - 2 * CAP)))
  const slope = (-2 * (1 - 2 * along) * 2.6) / 3.6
  const length = Math.hypot(1, slope)
  let turn = 0
  if (way < CAP) turn = 1 - way / CAP
  if (way > 1 - CAP) turn = (way - 1 + CAP) / CAP
  const across = 0.75 * Math.cos((turn * Math.PI) / 2) * (isTop ? 1 : -1)
  const ahead = 0.75 * Math.sin((turn * Math.PI) / 2) * (way < 0.5 ? -1 : 1)
  smileEye.push([
    -1.8 + 3.6 * along + (slope * across + ahead) / length,
    0.8 - 5.2 * along * (1 - along) + (-across + slope * ahead) / length,
  ])
}

// The shape of one eye. smile goes from 0 (round) to 1 (smiling).
export function eyeShape(middle, smile = 0) {
  const points = roundEye.map(([x, y], index) => {
    const [smileX, smileY] = smileEye[index]
    const left = middle + mix(x, smileX, smile)
    const top = 10 + mix(y, smileY, smile)
    return `${left.toFixed(3)} ${top.toFixed(3)}`
  })
  return `M${points.join('L')}Z`
}

// How the robot stands at this moment of reading. A fast reply comes before it has
// its page.
export function readPose(robot) {
  const styleOf = (name) => getComputedStyle(robot.querySelector(name))
  const matrixOf = (name) => {
    if (!robot.querySelector(name)) return new DOMMatrix()
    const { transform } = styleOf(name)
    return new DOMMatrix(transform === 'none' ? '' : transform)
  }
  const [x, y] = styleOf('.eyes').translate.split(' ').map(parseFloat)
  const blink = styleOf('.eyes').scale.split(' ').map(parseFloat)
  const page = matrixOf('.paper')
  return {
    x: x || 0,
    y: y || 0,
    open: blink[1] ?? 1,
    head: matrixOf('.head').f,
    page: page.f,
    tilt: (Math.atan2(page.b, page.a) * 180) / Math.PI,
    seen: robot.querySelector('.page') ? Number(styleOf('.page').opacity) : 0,
  }
}

// The page closes like a small folder and fades away to the side. After an
// error (isCalm) it only sinks a little and fades.
export function movePage(robot, pose, time, isCalm) {
  const page = robot.querySelector('.page')
  if (!page) return
  if (time >= PUT_AWAY) {
    page.style.visibility = 'hidden'
    return
  }
  const back = soft(part(time, 0, 260))
  page.querySelector('.paper').style.transform =
    `translateY(${mix(pose.page, 0, back)}px) rotate(${mix(pose.tilt, 0, back)}deg)`
  const folder = page.querySelector('.folder')
  if (isCalm) {
    const gone = soft(part(time, 0, 480))
    folder.setAttribute('transform', `translate(0 ${2.4 * gone})`)
    page.style.opacity = pose.seen * (1 - gone)
    return
  }

  const fold = 1 - 2 * soft(part(time, 0, 340)) // 1 is open, -1 is closed
  const lean = Math.sqrt(1 - fold * fold) * 9 * (fold > 0 ? 1 : -1)
  page
    .querySelector('.flap')
    .setAttribute(
      'transform',
      `translate(14 17) skewY(${lean}) scale(${fold} 1) translate(-14 -17)`,
    )
  page.querySelector('.front').style.display = fold > 0 ? '' : 'none'
  page.querySelector('.back').style.display = fold > 0 ? 'none' : 'inline'
  page
    .querySelector('.crease')
    .setAttribute('opacity', part(1 - fold, 0.1, 0.9))
  const away = soft(part(time, 180, PUT_AWAY))
  folder.setAttribute(
    'transform',
    `translate(${18 + 15 * away} 17) scale(${mix(1, 0.8, away)}) translate(-18 -17)`,
  )
  page.style.opacity = pose.seen * (1 - soft(part(time, 330, PUT_AWAY)))
}

// The eyes come back to the middle and curve into a smile.
export function moveFace(robot, pose, time, smile) {
  const back = soft(part(time, 0, 320))
  const eyes = robot.querySelector('.eyes')
  eyes.style.translate = `${mix(pose.x, 0, back)}px ${mix(pose.y, 0, back)}px`
  eyes.style.scale = `1 ${mix(pose.open, 1, soft(part(time, 0, 160)))}`
  robot.querySelector('.head').style.transform =
    `translateY(${mix(pose.head, 0, back)}px)`
  eyes.children[0].setAttribute('d', eyeShape(10.4, smile))
  eyes.children[1].setAttribute('d', eyeShape(17.6, smile))
}

// Takes away everything that the functions above have set.
export function resetFace(robot) {
  for (const part of robot.querySelectorAll('[style]')) {
    part.removeAttribute('style')
  }
  for (const part of robot.querySelectorAll('.folder, .flap')) {
    part.removeAttribute('transform')
  }
  robot.querySelector('.crease')?.setAttribute('opacity', 0)
  const eyes = robot.querySelector('.eyes')
  eyes.children[0].setAttribute('d', eyeShape(10.4))
  eyes.children[1].setAttribute('d', eyeShape(17.6))
}
