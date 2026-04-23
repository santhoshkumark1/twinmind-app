export function exportSession(transcript, suggestionBatches, chatMessages) {
  const timestamp = new Date().toISOString()

  const data = {
    exported_at: timestamp,
    transcript: {
      full_text: transcript,
      word_count: transcript.split(/\s+/).filter(Boolean).length,
    },
    suggestion_batches: suggestionBatches.map((batch, i) => ({
      batch_number: suggestionBatches.length - i,
      generated_at: batch.timestamp,
      suggestions: batch.suggestions.map((s) => ({
        type: s.type,
        title: s.title,
        preview: s.preview,
      })),
    })),
    chat_history: chatMessages.map((m) => ({
      role: m.role,
      content: m.content,
      timestamp: m.timestamp,
      from_suggestion: m.fromSuggestion || null,
    })),
  }

  const json = JSON.stringify(data, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)

  const a = document.createElement('a')
  a.href = url
  a.download = `twinmind-session-${timestamp.slice(0, 19).replace(/:/g, '-')}.json`
  a.click()
  URL.revokeObjectURL(url)
}
