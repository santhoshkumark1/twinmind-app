import { RefreshCw } from 'lucide-react'
import { getTypeConfig } from '../lib/typeConfig'
import './SuggestionsPanel.css'

export function SuggestionsPanel({
  batches,
  isLoading,
  onRefresh,
  onSuggestionClick,
  isRecording,
}) {
  return (
    <div className="suggestions-panel">
      <div className="panel-header">
        <span className="panel-label">LIVE SUGGESTIONS</span>
        <button
          className={`refresh-btn ${isLoading ? 'refreshing' : ''}`}
          onClick={onRefresh}
          disabled={isLoading}
          title="Refresh suggestions"
        >
          <RefreshCw size={12} />
          {isLoading ? 'Updating…' : 'Refresh'}
        </button>
      </div>

      <div className="suggestions-body">
        {isLoading && batches.length === 0 && (
          <div className="suggestions-loading">
            <div className="loading-dots">
              <span />
              <span />
              <span />
            </div>
            <p>Analyzing conversation…</p>
          </div>
        )}

        {!isLoading && batches.length === 0 && (
          <div className="suggestions-empty">
            <p>
              {isRecording
                ? 'Suggestions will appear after the first transcript chunk (~30s) or use Refresh.'
                : 'Start recording to generate live suggestions.'}
            </p>
          </div>
        )}

        {batches.map((batch, batchIndex) => (
          <div key={batch.id} className={`suggestion-batch ${batchIndex === 0 ? 'batch-latest' : ''}`}>
            <div className="batch-meta">
              <span className="batch-time">{formatTime(batch.timestamp)}</span>
              {batchIndex === 0 && isLoading && (
                <span className="batch-updating">updating…</span>
              )}
            </div>
            <div className="batch-cards">
              {batch.suggestions.map((suggestion, i) => (
                <SuggestionCard
                  key={i}
                  suggestion={suggestion}
                  onClick={() => onSuggestionClick(suggestion)}
                  index={i}
                  isLatest={batchIndex === 0}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function SuggestionCard({ suggestion, onClick, index, isLatest }) {
  const cfg = getTypeConfig(suggestion.type)

  return (
    <button
      className={`suggestion-card ${isLatest ? 'card-latest' : ''}`}
      onClick={onClick}
      style={{
        '--card-color': cfg.color,
        '--card-bg': cfg.bg,
        '--card-border': cfg.border,
        animationDelay: isLatest ? `${index * 80}ms` : '0ms',
      }}
    >
      <div className="card-header">
        <span className="card-type-badge" style={{ color: cfg.color }}>
          {cfg.label}
        </span>
        <span className="card-title">{suggestion.title}</span>
      </div>
      <p className="card-preview">{suggestion.preview}</p>
      <span className="card-cta">Click for details →</span>
    </button>
  )
}

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}
