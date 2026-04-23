import { useEffect, useRef } from 'react'
import { Mic, MicOff, AlertCircle } from 'lucide-react'
import './TranscriptPanel.css'

const SUGGESTION_TYPE_COLORS = {
  question_to_ask: 'var(--blue)',
  talking_point: 'var(--accent)',
  fact_check: 'var(--yellow)',
  answer: 'var(--accent)',
  clarification: 'var(--purple)',
  action_item: 'var(--red)',
}

export function TranscriptPanel({
  transcript,
  isRecording,
  isTranscribing,
  error,
  onStart,
  onStop,
}) {
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [transcript])

  return (
    <div className="transcript-panel">
      <div className="panel-header">
        <span className="panel-label">TRANSCRIPT</span>
        {isRecording && (
          <span className="recording-indicator">
            <span className="rec-dot" />
            REC
          </span>
        )}
        {isTranscribing && (
          <span className="transcribing-indicator">processing…</span>
        )}
      </div>

      <div className="transcript-body">
        {transcript ? (
          <p className="transcript-text">{transcript}</p>
        ) : (
          <p className="transcript-empty">
            {isRecording
              ? 'Listening… transcript will appear shortly.'
              : 'Press the mic button to start recording.'}
          </p>
        )}
        {isRecording && (
          <span className="cursor-blink">▊</span>
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="error-banner">
          <AlertCircle size={13} />
          {error}
        </div>
      )}

      <div className="mic-controls">
        <button
          className={`mic-button ${isRecording ? 'mic-active' : ''}`}
          onClick={isRecording ? onStop : onStart}
          title={isRecording ? 'Stop recording' : 'Start recording'}
        >
          {isRecording ? (
            <>
              <MicOff size={16} />
              Stop
            </>
          ) : (
            <>
              <Mic size={16} />
              Start
            </>
          )}
        </button>
      </div>
    </div>
  )
}
