# TwinMind Live Copilot

A real-time AI meeting copilot: mic → transcript → live suggestions → chat.

## Live Demo

> Deploy URL goes here after `vercel deploy`

## Setup

```bash
npm install
npm run dev
```

Open the app, click **Settings**, paste your [Groq API key](https://console.groq.com), and click **Start**.

## Stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | React + Vite | Fast HMR, minimal config |
| Transcription | Whisper Large V3 (Groq) | Best OSS speech model, low latency on Groq |
| AI | `meta-llama/llama-4-maverick-17b-128e-instruct` (Groq) | Fast, capable, 128k context |
| Styling | Plain CSS modules | No build complexity, full control |
| Audio | `MediaRecorder` Web API | Built-in, works in all modern browsers |

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                         App.jsx                         │
│  transcript state ── suggestionBatches ── chatMessages  │
└──────┬──────────────────────┬──────────────────┬────────┘
       │                      │                  │
TranscriptPanel    SuggestionsPanel          ChatPanel
       │                      │                  │
useAudioRecorder   generateSuggestions()   streamChatMessage()
       │           (every 30s or manual)   (on send / suggestion click)
transcribeAudio()
(per audio chunk)
```

**Audio flow**: MediaRecorder collects 1-second data blobs, accumulating into a buffer. Every 30 seconds the buffer is flushed as a WebM blob → Whisper → appended to transcript state.

**Suggestion flow**: After each transcript update (or on manual refresh), the last ~1500 chars (recent context) plus up to 3000 chars of full session are sent to the LLM. It returns a JSON array of 3 suggestions with typed categories.

**Chat flow**: Full streaming via SSE. Each request includes the full chat history plus the most recent transcript context.

## Prompt Strategy

### Suggestion System Prompt
The core insight: **vary the suggestion type by what the conversation actually needs**, not by a fixed template.

The prompt instructs the model to reason about:
- Was a question asked that wasn't answered? → `answer`
- Was a technical claim made that deserves scrutiny? → `fact_check`
- Is the conversation circular or stalled? → `question_to_ask` to redirect
- Was jargon used without definition? → `clarification`
- Is an action clearly forming? → `action_item`

**Key design decision**: The `preview` field must be useful *without clicking*. It's a single-sentence insight, not a menu label. This forces the model toward substance and away from vague teasers like "Learn more about X."

**Context window split**: I use two windows:
- Recent 1500 chars: where the model should focus (recency matters most in meetings)
- Full 3000 chars: background so the model understands who's talking and what the meeting is about

### Detail / Chat Prompt
On click, I pass the suggestion's `detail_prompt` field (generated alongside the suggestion) as the explicit expansion request. This is intentional: the model writing the suggestion also writes the best expansion question for it, avoiding the mismatch between what the user clicked and what the LLM expands on.

### Temperature Choices
- Suggestions: `0.4` — creative enough to vary types, low enough to stay grounded
- Chat: `0.5` — more latitude for explanations and analysis

## Tradeoffs

**30-second chunks vs continuous**: Whisper needs a blob, not a stream. 30s is the sweet spot between latency and chunk size — too short and context is lost, too long and the user waits. Manual refresh lets users pull immediately when they need it.

**No backend**: Everything runs client-side. This means API keys are in localStorage (not ideal for production, fine for this assignment). The upside: zero infrastructure, instant deploys, no CORS complexity.

**Single-file export**: JSON export includes every suggestion batch and chat message with timestamps, making it straightforward to replay a session and evaluate suggestion quality.

**Model choice**: `llama-4-maverick-17b` is significantly faster on Groq than larger models while retaining strong instruction-following for structured JSON output. First-token latency for suggestions is typically under 1 second.

## Settings Exposed

All of these are editable in the Settings modal:
- `suggestionContextWindow` — recent chars fed to suggestion prompt (default: 1500)
- `suggestionFullContextWindow` — full session chars for background context (default: 3000)
- `detailContextWindow` — chars for chat/detail answers (default: 4000)
- `autoRefreshInterval` — ms between auto-refresh checks (default: 30000)
- `suggestionSystemPrompt` — full system prompt for live suggestions
- `chatSystemPrompt` — full system prompt for chat and detail answers

## Export Format

```json
{
  "exported_at": "ISO timestamp",
  "transcript": { "full_text": "...", "word_count": 0 },
  "suggestion_batches": [
    {
      "batch_number": 1,
      "generated_at": "ISO timestamp",
      "suggestions": [
        { "type": "answer", "title": "...", "preview": "..." }
      ]
    }
  ],
  "chat_history": [
    { "role": "user", "content": "...", "timestamp": "...", "from_suggestion": null }
  ]
}
```
