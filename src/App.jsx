import { useState, useEffect, useCallback, useRef } from 'react'
import { Settings, Download } from 'lucide-react'
import { TranscriptPanel } from './components/TranscriptPanel'
import { SuggestionsPanel } from './components/SuggestionsPanel'
import { ChatPanel } from './components/ChatPanel'
import { SettingsModal } from './components/SettingsModal'
import { useAudioRecorder } from './hooks/useAudioRecorder'
import {
  transcribeAudio,
  generateSuggestions,
  streamDetailedAnswer,
  streamChatMessage,
} from './lib/groq'
import { loadSettings, saveSettings, loadApiKey, saveApiKey } from './lib/settings'
import { exportSession } from './lib/export'
import './App.css'

export default function App() {
  // Core state
  const [transcript, setTranscript] = useState('')
  const [suggestionBatches, setSuggestionBatches] = useState([])
  const [chatMessages, setChatMessages] = useState([])
  const [chatInput, setChatInput] = useState('')

  // UI state
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [isSuggestionsLoading, setIsSuggestionsLoading] = useState(false)
  const [isChatStreaming, setIsChatStreaming] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [transcriptError, setTranscriptError] = useState(null)

  // Config
  const [settings, setSettings] = useState(loadSettings)
  const [apiKey, setApiKey] = useState(loadApiKey)

  // Refs to avoid stale closures
  const transcriptRef = useRef(transcript)
  const settingsRef = useRef(settings)
  const apiKeyRef = useRef(apiKey)
  const autoRefreshTimerRef = useRef(null)
  const hasNewTranscriptRef = useRef(false)

  useEffect(() => { transcriptRef.current = transcript }, [transcript])
  useEffect(() => { settingsRef.current = settings }, [settings])
  useEffect(() => { apiKeyRef.current = apiKey }, [apiKey])

  // Handle a new audio chunk: transcribe → maybe refresh suggestions
  const handleAudioChunk = useCallback(async (audioBlob) => {
    if (!apiKeyRef.current) {
      setTranscriptError('No API key set. Open Settings to add your Groq key.')
      return
    }

    setIsTranscribing(true)
    setTranscriptError(null)

    try {
      const text = await transcribeAudio(audioBlob, apiKeyRef.current)
      if (text) {
        setTranscript((prev) => {
          const separator = prev ? ' ' : ''
          return prev + separator + text
        })
        hasNewTranscriptRef.current = true
      }
    } catch (e) {
      setTranscriptError(e.message)
    } finally {
      setIsTranscribing(false)
    }
  }, [])

  const { isRecording, error: micError, start, stop, flush } = useAudioRecorder({
    onChunk: handleAudioChunk,
  })

  // Generate suggestions from current transcript
  const refreshSuggestions = useCallback(async (forceEvenIfEmpty = false) => {
    const currentTranscript = transcriptRef.current
    if (!currentTranscript && !forceEvenIfEmpty) return
    if (!apiKeyRef.current) return
    if (isSuggestionsLoading) return

    setIsSuggestionsLoading(true)

    try {
      const suggestions = await generateSuggestions(
        currentTranscript,
        currentTranscript,
        settingsRef.current,
        apiKeyRef.current
      )

      if (suggestions.length > 0) {
        setSuggestionBatches((prev) => [
          { id: Date.now(), timestamp: new Date().toISOString(), suggestions },
          ...prev,
        ])
      }
      hasNewTranscriptRef.current = false
    } catch (e) {
      console.error('Suggestions error:', e)
    } finally {
      setIsSuggestionsLoading(false)
    }
  }, [isSuggestionsLoading])

  // Manual refresh: flush audio then generate suggestions
  const handleManualRefresh = useCallback(async () => {
    if (isRecording) {
      await flush()
    }
    // Small delay to let transcription complete
    setTimeout(() => refreshSuggestions(true), 500)
  }, [isRecording, flush, refreshSuggestions])

  // Auto-refresh timer
  useEffect(() => {
    const startTimer = () => {
      autoRefreshTimerRef.current = setInterval(() => {
        if (hasNewTranscriptRef.current) {
          refreshSuggestions()
        }
      }, settings.autoRefreshInterval)
    }

    startTimer()
    return () => clearInterval(autoRefreshTimerRef.current)
  }, [settings.autoRefreshInterval, refreshSuggestions])

  // Handle suggestion card click → stream detailed answer
  const handleSuggestionClick = useCallback(async (suggestion) => {
    if (isChatStreaming) return

    const userMsg = {
      role: 'user',
      content: suggestion.preview,
      timestamp: new Date().toISOString(),
      fromSuggestion: suggestion,
    }

    setChatMessages((prev) => [...prev, userMsg])
    setIsChatStreaming(true)

    const assistantMsg = {
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
    }
    setChatMessages((prev) => [...prev, assistantMsg])

    try {
      await streamDetailedAnswer(
        suggestion.preview,
        suggestion.detail_prompt,
        transcriptRef.current,
        settingsRef.current,
        apiKeyRef.current,
        (chunk) => {
          setChatMessages((prev) => {
            const updated = [...prev]
            updated[updated.length - 1] = {
              ...updated[updated.length - 1],
              content: updated[updated.length - 1].content + chunk,
            }
            return updated
          })
        }
      )
    } catch (e) {
      setChatMessages((prev) => {
        const updated = [...prev]
        updated[updated.length - 1] = {
          ...updated[updated.length - 1],
          content: `Error: ${e.message}`,
        }
        return updated
      })
    } finally {
      setIsChatStreaming(false)
    }
  }, [isChatStreaming])

  // Handle direct chat message
  const handleChatSend = useCallback(async (text) => {
    if (!text.trim() || isChatStreaming) return

    setChatInput('')

    const userMsg = {
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    }
    setChatMessages((prev) => [...prev, userMsg])
    setIsChatStreaming(true)

    const assistantMsg = {
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
    }
    setChatMessages((prev) => [...prev, assistantMsg])

    // Build message history for the API (exclude the streaming placeholder)
    const history = [...chatMessages, userMsg].map((m) => ({
      role: m.role,
      content: m.content,
    }))

    try {
      await streamChatMessage(
        history,
        transcriptRef.current,
        settingsRef.current,
        apiKeyRef.current,
        (chunk) => {
          setChatMessages((prev) => {
            const updated = [...prev]
            updated[updated.length - 1] = {
              ...updated[updated.length - 1],
              content: updated[updated.length - 1].content + chunk,
            }
            return updated
          })
        }
      )
    } catch (e) {
      setChatMessages((prev) => {
        const updated = [...prev]
        updated[updated.length - 1] = {
          ...updated[updated.length - 1],
          content: `Error: ${e.message}`,
        }
        return updated
      })
    } finally {
      setIsChatStreaming(false)
    }
  }, [isChatStreaming, chatMessages])

  // Settings save
  const handleSaveSettings = useCallback((newSettings, newApiKey) => {
    setSettings(newSettings)
    setApiKey(newApiKey)
    saveSettings(newSettings)
    saveApiKey(newApiKey)
  }, [])

  // Export
  const handleExport = useCallback(() => {
    exportSession(transcript, suggestionBatches, chatMessages)
  }, [transcript, suggestionBatches, chatMessages])

  const combinedError = transcriptError || micError

  return (
    <div className="app">
      {/* Top bar */}
      <header className="topbar">
        <div className="topbar-left">
          <span className="logo">TwinMind</span>
          <span className="logo-sub">Live Copilot</span>
        </div>
        <div className="topbar-right">
          {!apiKey && (
            <button className="api-key-warning" onClick={() => setShowSettings(true)}>
              ⚠ Set API key
            </button>
          )}
          <button className="icon-action" onClick={handleExport} title="Export session">
            <Download size={15} />
            Export
          </button>
          <button className="icon-action" onClick={() => setShowSettings(true)} title="Settings">
            <Settings size={15} />
            Settings
          </button>
        </div>
      </header>

      {/* Three-column layout */}
      <main className="columns">
        <div className="column column-transcript">
          <TranscriptPanel
            transcript={transcript}
            isRecording={isRecording}
            isTranscribing={isTranscribing}
            error={combinedError}
            onStart={start}
            onStop={stop}
          />
        </div>

        <div className="column column-suggestions">
          <SuggestionsPanel
            batches={suggestionBatches}
            isLoading={isSuggestionsLoading}
            onRefresh={handleManualRefresh}
            onSuggestionClick={handleSuggestionClick}
            isRecording={isRecording}
          />
        </div>

        <div className="column column-chat">
          <ChatPanel
            messages={chatMessages}
            isStreaming={isChatStreaming}
            onSend={handleChatSend}
            onInputChange={setChatInput}
            inputValue={chatInput}
          />
        </div>
      </main>

      {showSettings && (
        <SettingsModal
          settings={settings}
          apiKey={apiKey}
          onSave={handleSaveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  )
}
