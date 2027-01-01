// How the facts of a source are shown, in the Sources panel and on the cards of
// documents that disagree.

// "unknown" here means that the document does not say it.
export function shownStatus(status) {
  return status === 'unknown' ? 'notStated' : status
}

// "2026-03-01" -> "Mar 1, 2026". Something that is not a date stays as it is.
export function readableDate(date, language) {
  const day = new Date(date)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(day.getTime())) return date
  return new Intl.DateTimeFormat(
    language === 'ar' ? 'ar-JO-u-nu-latn' : 'en-US',
    { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' },
  ).format(day)
}
