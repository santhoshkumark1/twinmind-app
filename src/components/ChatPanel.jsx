import { useEffect, useRef, useState } from 'react'
import { Send, Bot, User, Sparkles } from 'lucide-react'
import { getTypeConfig } from '../lib/typeConfig'
import './ChatPanel.css'

export function ChatPanel({ messages, isStreaming, onSend, onInputChange, inputValue }) {
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isStreaming])

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (inputValue.trim() && !isStreaming) {
        onSend(inputValue.trim())
      }
    }
  }

  return (
    <div className="chat-panel">
      <div className="panel-header">
        <span className="panel-label">CHAT</span>
        {isStreaming && <span className="streaming-indicator">responding…</span>}
      </div>

      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="chat-empty">
            <Sparkles size={20} style={{ color: 'var(--accent)', opacity: 0.5 }} />
            <p>Click any suggestion for details, or ask a question directly.</p>
          </div>
        )}

        {messages.map((msg, i) => (
          <ChatMessage key={i} message={msg} />
        ))}

        {isStreaming && messages[messages.length - 1]?.role !== 'assistant' && (
          <div className="chat-message assistant-message">
            <div className="msg-avatar assistant-avatar">
              <Bot size={12} />
            </div>
            <div className="msg-content streaming">
              <span className="typing-dots">
                <span /><span /><span />
              </span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <div className="chat-input-area">
        <textarea
          ref={inputRef}
          className="chat-input"
          placeholder="Ask anything about the conversation…"
          value={inputValue}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={2}
          disabled={isStreaming}
        />
        <button
          className="send-btn"
          onClick={() => inputValue.trim() && !isStreaming && onSend(inputValue.trim())}
          disabled={!inputValue.trim() || isStreaming}
        >
          <Send size={14} />
        </button>
      </div>
    </div>
  )
}

function ChatMessage({ message }) {
  const isUser = message.role === 'user'
  const cfg = message.fromSuggestion ? getTypeConfig(message.fromSuggestion.type) : null

  return (
    <div className={`chat-message ${isUser ? 'user-message' : 'assistant-message'}`}>
      <div className={`msg-avatar ${isUser ? 'user-avatar' : 'assistant-avatar'}`}>
        {isUser ? <User size={12} /> : <Bot size={12} />}
      </div>
      <div className="msg-body">
        {message.fromSuggestion && cfg && (
          <div className="msg-suggestion-ref" style={{ color: cfg.color }}>
            <span className="suggestion-ref-badge" style={{ background: cfg.bg, borderColor: cfg.border }}>
              {cfg.label}: {message.fromSuggestion.title}
            </span>
          </div>
        )}
        <div className="msg-content">
          <MessageContent content={message.content} />
        </div>
        <span className="msg-time">{formatTime(message.timestamp)}</span>
      </div>
    </div>
  )
}

function MessageContent({ content }) {
  // Simple markdown-ish rendering: bold, bullets, line breaks
  const lines = content.split('\n')
  return (
    <div className="msg-text">
      {lines.map((line, i) => {
        if (line.startsWith('- ') || line.startsWith('• ')) {
          return <div key={i} className="msg-bullet">• {line.slice(2)}</div>
        }
        if (line.startsWith('**') && line.endsWith('**')) {
          return <div key={i} className="msg-bold">{line.slice(2, -2)}</div>
        }
        return line ? <p key={i}>{renderInlineBold(line)}</p> : <br key={i} />
      })}
    </div>
  )
}

function renderInlineBold(text) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i}>{part}</strong> : part
  )
}

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}
