import { useRef, useState, useCallback } from 'react'

const CHUNK_INTERVAL_MS = 30000 // 30s chunks

export function useAudioRecorder({ onChunk }) {
  const [isRecording, setIsRecording] = useState(false)
  const [error, setError] = useState(null)

  const mediaRecorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const intervalRef = useRef(null)

  const flushChunk = useCallback(async () => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') return
    if (chunksRef.current.length === 0) return

    const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
    chunksRef.current = []
    await onChunk(blob)
  }, [onChunk])

  const start = useCallback(async () => {
    setError(null)

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 16000,
        },
      })

      streamRef.current = stream
      chunksRef.current = []

      const recorder = new MediaRecorder(stream, {
        mimeType: getSupportedMimeType(),
      })

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data)
        }
      }

      recorder.onerror = (e) => {
        setError(`Recording error: ${e.error?.message || 'unknown'}`)
      }

      // Collect data every second so we have granular chunks
      recorder.start(1000)
      mediaRecorderRef.current = recorder
      setIsRecording(true)

      // Every CHUNK_INTERVAL_MS, flush what we have
      intervalRef.current = setInterval(() => {
        flushChunk()
      }, CHUNK_INTERVAL_MS)
    } catch (e) {
      setError(e.message || 'Microphone access denied')
    }
  }, [flushChunk])

  const stop = useCallback(async () => {
    clearInterval(intervalRef.current)

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }

    // Flush remaining audio
    if (chunksRef.current.length > 0) {
      const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
      chunksRef.current = []
      await onChunk(blob)
    }

    mediaRecorderRef.current = null
    setIsRecording(false)
  }, [onChunk])

  // Manual flush for the refresh button
  const flush = useCallback(async () => {
    await flushChunk()
  }, [flushChunk])

  return { isRecording, error, start, stop, flush }
}

function getSupportedMimeType() {
  const types = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ]
  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) return type
  }
  return ''
}
