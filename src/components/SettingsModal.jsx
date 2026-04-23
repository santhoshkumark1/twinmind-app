import { useState } from 'react'
import { X, Eye, EyeOff, RotateCcw } from 'lucide-react'
import { DEFAULT_SETTINGS } from '../lib/settings'
import './SettingsModal.css'

export function SettingsModal({ settings, apiKey, onSave, onClose }) {
  const [localSettings, setLocalSettings] = useState({ ...settings })
  const [localApiKey, setLocalApiKey] = useState(apiKey)
  const [showKey, setShowKey] = useState(false)

  const update = (key, value) => {
    setLocalSettings((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = () => {
    onSave(localSettings, localApiKey)
    onClose()
  }

  const handleReset = () => {
    setLocalSettings({ ...DEFAULT_SETTINGS })
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <span className="modal-title">Settings</span>
          <button className="modal-close" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <section className="settings-section">
            <h3 className="section-title">API Key</h3>
            <div className="api-key-row">
              <input
                type={showKey ? 'text' : 'password'}
                className="settings-input"
                placeholder="gsk_…"
                value={localApiKey}
                onChange={(e) => setLocalApiKey(e.target.value)}
              />
              <button className="icon-btn" onClick={() => setShowKey(!showKey)}>
                {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            <p className="field-hint">Get your key from <a href="https://console.groq.com" target="_blank" rel="noreferrer">console.groq.com</a></p>
          </section>

          <section className="settings-section">
            <h3 className="section-title">Context Windows</h3>

            <label className="settings-label">
              Suggestion context (recent chars)
              <input
                type="number"
                className="settings-input settings-number"
                value={localSettings.suggestionContextWindow}
                onChange={(e) => update('suggestionContextWindow', Number(e.target.value))}
              />
            </label>

            <label className="settings-label">
              Suggestion full-session context (chars)
              <input
                type="number"
                className="settings-input settings-number"
                value={localSettings.suggestionFullContextWindow}
                onChange={(e) => update('suggestionFullContextWindow', Number(e.target.value))}
              />
            </label>

            <label className="settings-label">
              Chat & detail context (chars)
              <input
                type="number"
                className="settings-input settings-number"
                value={localSettings.detailContextWindow}
                onChange={(e) => update('detailContextWindow', Number(e.target.value))}
              />
            </label>

            <label className="settings-label">
              Auto-refresh interval (ms)
              <input
                type="number"
                className="settings-input settings-number"
                value={localSettings.autoRefreshInterval}
                onChange={(e) => update('autoRefreshInterval', Number(e.target.value))}
              />
            </label>
          </section>

          <section className="settings-section">
            <h3 className="section-title">Prompts</h3>

            <label className="settings-label">
              Live Suggestions System Prompt
              <textarea
                className="settings-textarea"
                value={localSettings.suggestionSystemPrompt}
                onChange={(e) => update('suggestionSystemPrompt', e.target.value)}
                rows={8}
              />
            </label>

            <label className="settings-label">
              Chat System Prompt
              <textarea
                className="settings-textarea"
                value={localSettings.chatSystemPrompt}
                onChange={(e) => update('chatSystemPrompt', e.target.value)}
                rows={6}
              />
            </label>
          </section>
        </div>

        <div className="modal-footer">
          <button className="reset-btn" onClick={handleReset}>
            <RotateCcw size={12} />
            Reset defaults
          </button>
          <button className="save-btn" onClick={handleSave}>
            Save settings
          </button>
        </div>
      </div>
    </div>
  )
}
