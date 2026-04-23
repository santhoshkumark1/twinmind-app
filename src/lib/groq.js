// Groq API client

const GROQ_BASE = 'https://api.groq.com/openai/v1'

export const MODELS = {
  transcription: 'whisper-large-v3',
  suggestions: 'llama-3.3-70b-versatile',
  chat: 'llama-3.3-70b-versatile',
}

// Transcribe audio blob using Whisper
export async function transcribeAudio(audioBlob, apiKey) {
  const formData = new FormData()
  formData.append('file', audioBlob, 'audio.webm')
  formData.append('model', MODELS.transcription)
  formData.append('response_format', 'text')

  const res = await fetch(`${GROQ_BASE}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: formData,
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err?.error?.message || `Transcription failed: ${res.status}`)
  }

  return (await res.text()).trim()
}

// Generate 3 live suggestions from recent transcript context
export async function generateSuggestions(transcript, fullTranscript, settings, apiKey) {
  const contextWindow = settings.suggestionContextWindow || 1500
  const recentText = transcript.slice(-contextWindow)
  const fullContext = fullTranscript.slice(-settings.suggestionFullContextWindow || -3000)

  const systemPrompt = settings.suggestionSystemPrompt

  const userPrompt = `FULL SESSION TRANSCRIPT (for background context):
${fullContext || '(no prior context)'}

RECENT TRANSCRIPT (last ~${contextWindow} chars — focus here):
${recentText}

Generate exactly 3 suggestions as a JSON array. Each suggestion object must have:
- "type": one of "question_to_ask" | "talking_point" | "fact_check" | "answer" | "clarification" | "action_item"
- "preview": 1 concise sentence that is itself immediately useful/actionable (max 120 chars)
- "title": 3-6 word headline
- "detail_prompt": a follow-up question string that would get a useful detailed answer about this suggestion

Return ONLY valid JSON, no markdown, no explanation.
Example: [{"type":"answer","title":"Explain CAP theorem","preview":"CAP theorem: you can only guarantee 2 of consistency, availability, partition tolerance.","detail_prompt":"Give a thorough explanation of the CAP theorem with concrete examples of how it affects database design decisions."}]`

  const res = await fetch(`${GROQ_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODELS.suggestions,
      max_tokens: 1000,
      temperature: 0.4,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err?.error?.message || `Suggestions failed: ${res.status}`)
  }

  const data = await res.json()
  const text = data.choices[0]?.message?.content?.trim() || '[]'

  try {
    const clean = text.replace(/^```json?\s*/i, '').replace(/```\s*$/, '').trim()
    return JSON.parse(clean)
  } catch {
    console.error('Failed to parse suggestions JSON:', text)
    return []
  }
}

// Stream a detailed answer for a clicked suggestion
export async function streamDetailedAnswer(suggestionPreview, detailPrompt, fullTranscript, settings, apiKey, onChunk) {
  const contextWindow = settings.detailContextWindow || 4000
  const transcriptContext = fullTranscript.slice(-contextWindow)

  const systemPrompt = settings.chatSystemPrompt

  const userPrompt = `MEETING TRANSCRIPT CONTEXT:
${transcriptContext || '(no transcript yet)'}

SUGGESTION THAT WAS CLICKED:
"${suggestionPreview}"

USER WANTS DETAILS ON: ${detailPrompt}

Provide a thorough, immediately useful response. Be specific, cite concrete details from the transcript where relevant, and format clearly with short paragraphs or bullet points where helpful.`

  const res = await fetch(`${GROQ_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODELS.chat,
      max_tokens: 1500,
      temperature: 0.5,
      stream: true,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err?.error?.message || `Chat failed: ${res.status}`)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop()

    for (const line of lines) {
      const trimmed = line.replace(/^data: /, '').trim()
      if (!trimmed || trimmed === '[DONE]') continue
      try {
        const json = JSON.parse(trimmed)
        const delta = json.choices?.[0]?.delta?.content
        if (delta) onChunk(delta)
      } catch { /* skip malformed */ }
    }
  }
}

// Stream a chat message response
export async function streamChatMessage(messages, fullTranscript, settings, apiKey, onChunk) {
  const contextWindow = settings.detailContextWindow || 4000
  const transcriptContext = fullTranscript.slice(-contextWindow)

  const systemPrompt = settings.chatSystemPrompt

  const systemWithContext = `${systemPrompt}

CURRENT MEETING TRANSCRIPT:
${transcriptContext || '(no transcript yet — conversation may not have started)'}`

  const res = await fetch(`${GROQ_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODELS.chat,
      max_tokens: 1500,
      temperature: 0.5,
      stream: true,
      messages: [
        { role: 'system', content: systemWithContext },
        ...messages,
      ],
    }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err?.error?.message || `Chat failed: ${res.status}`)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop()

    for (const line of lines) {
      const trimmed = line.replace(/^data: /, '').trim()
      if (!trimmed || trimmed === '[DONE]') continue
      try {
        const json = JSON.parse(trimmed)
        const delta = json.choices?.[0]?.delta?.content
        if (delta) onChunk(delta)
      } catch { /* skip malformed */ }
    }
  }
}
