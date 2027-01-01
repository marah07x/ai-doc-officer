import { findText } from './findText.js'

function notFound() {
  const error = new Error('This conversation does not exist')
  error.status = 404
  return error
}

function summary({ id, title, updated_at }) {
  return { id, title, updated_at }
}

// Keeps conversations in memory, in the shapes of API.md. Only for the fake
// version: the real conversations are saved by the backend.
// "owner" is the token of a user: everyone only gets their own.
// replyFor(owner, reply) gives the reply as this user may see it now, or null.
export function createConversationStore(replyFor) {
  let conversations = []
  let nextId = 1

  function find(owner, id) {
    const conversation = conversations.find(
      (one) => one.id === id && one.owner === owner,
    )
    if (!conversation) throw notFound()
    return conversation
  }

  function newestFirst(owner) {
    return conversations
      .filter((one) => one.owner === owner)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  }

  return {
    // Only for the fake data: adds a whole conversation.
    add(owner, updated_at, messages) {
      conversations.push({
        id: nextId++,
        owner,
        title: messages[0].question,
        updated_at,
        messages,
      })
    },

    // Saves a question with its reply. Returns the reply with conversation_id.
    save(owner, question, reply, id) {
      // An answer that failed is not worth keeping.
      if (reply.warnings.includes('llm_unavailable')) {
        return { ...reply, conversation_id: id ?? null }
      }
      const now = new Date().toISOString()
      let conversation = conversations.find(
        (one) => one.id === id && one.owner === owner,
      )
      if (!conversation) {
        conversation = { id: nextId++, owner, title: question, messages: [] }
        conversations.push(conversation)
      }
      conversation.updated_at = now
      conversation.messages.push({ question, asked_at: now, reply })
      return { ...replyFor(owner, reply), conversation_id: conversation.id }
    },

    list(owner) {
      return newestFirst(owner).map(summary)
    },

    get(owner, id) {
      const conversation = find(owner, id)
      const messages = conversation.messages.map((message) => ({
        ...message,
        reply: replyFor(owner, message.reply),
      }))
      return { ...summary(conversation), messages }
    },

    search(owner, words) {
      const results = []
      for (const conversation of newestFirst(owner)) {
        const texts = conversation.messages.flatMap((message) => [
          message.question,
          replyFor(owner, message.reply)?.answer ?? '',
        ])
        const text = texts.find((one) => findText(one, words))
        if (text) {
          const { start, end } = findText(text, words)
          const from = Math.max(0, start - 40)
          const to = end + 60
          const snippet =
            (from > 0 ? '…' : '') +
            text.slice(from, to) +
            (to < text.length ? '…' : '')
          results.push({ ...summary(conversation), snippet })
        }
      }
      return results
    },

    remove(owner, id) {
      const conversation = find(owner, id)
      conversations = conversations.filter((one) => one !== conversation)
      return { status: 'deleted' }
    },
  }
}
