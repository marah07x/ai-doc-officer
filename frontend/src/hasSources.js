// True when the answer has sources of its own to show.
export function hasSources(reply) {
  return (
    reply.found &&
    reply.citations.length > 0 &&
    !reply.warnings.includes('llm_unavailable')
  )
}
