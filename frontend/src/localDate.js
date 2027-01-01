// "2026-12-28T09:30:00Z" -> "2026-12-28", in the time zone of the user.
export function localDate(isoDate) {
  const date = new Date(isoDate)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

// "2026-12-28T09:30:00Z" -> "12:30", in the time zone of the user.
export function localTime(isoDate) {
  const date = new Date(isoDate)
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}
