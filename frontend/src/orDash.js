// True for a missing value. The backend can send null or the text "None".
// The number 0 is a real value.
export function isMissing(value) {
  return value == null || value === '' || value === 'None'
}

// Shows "-" for a missing value.
export function orDash(value) {
  return isMissing(value) ? '-' : value
}
