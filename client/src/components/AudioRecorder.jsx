import { useState, useEffect, useRef, useCallback } from 'react'
import { audioApi, aiApi } from '../utils/api'
import PermissionGuard from './PermissionGuard'

const hasSpeechRecognition = !!(window.SpeechRecognition || window.webkitSpeechRecognition)
const hasMediaDevices = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)

export default function AudioRecorder({ onTranscriptReady, onSummaryReady, date }) {
  const [permissionStatus, setPermissionStatus] = useState('unknown')
  const [isRecording, setIsRecording] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [interimTranscript, setInterimTranscript] = useState('')
  const [recordingDuration, setRecordingDuration] = useState(0)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState(null)
  const [manualMode, setManualMode] = useState(!hasSpeechRecognition)
  const [manualText, setManualText] = useState('')

  const recognitionRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)
  const transcriptRef = useRef('')

  // Keep transcriptRef in sync
  useEffect(() => {
    transcriptRef.current = transcript
  }, [transcript])

  // Check microphone permission on mount
  useEffect(() => {
    if (!hasMediaDevices) {
      setPermissionStatus('unsupported')
      return
    }

    navigator.permissions?.query({ name: 'microphone' }).then(result => {
      setPermissionStatus(result.state)
      result.onchange = () => setPermissionStatus(result.state)
    }).catch(() => {
      // permissions API not available, will be determined on first use
      setPermissionStatus('unknown')
    })

    return () => {
      stopEverything()
    }
  }, [])

  function stopEverything() {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch {}
      recognitionRef.current = null
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try { mediaRecorderRef.current.stop() } catch {}
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  const requestPermissionAndStart = useCallback(async () => {
    setError(null)

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      setPermissionStatus('granted')
      await startRecordingWithStream(stream)
    } catch (err) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setPermissionStatus('denied')
      } else {
        setError('Could not access microphone: ' + err.message)
      }
    }
  }, [])

  async function startRecordingWithStream(stream) {
    chunksRef.current = []
    setTranscript('')
    setInterimTranscript('')
    setRecordingDuration(0)
    setError(null)

    // Set up MediaRecorder for audio capture
    let mimeType = 'audio/webm'
    if (!MediaRecorder.isTypeSupported('audio/webm')) {
      mimeType = MediaRecorder.isTypeSupported('audio/ogg') ? 'audio/ogg' : ''
    }

    const options = mimeType ? { mimeType } : {}
    mediaRecorderRef.current = new MediaRecorder(stream, options)

    mediaRecorderRef.current.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data)
    }

    mediaRecorderRef.current.start(1000) // collect data every second

    // Set up SpeechRecognition if available
    if (hasSpeechRecognition && !manualMode) {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition
      const recognition = new SpeechRec()
      recognition.continuous = true
      recognition.interimResults = true
      recognition.lang = 'en-US'
      recognition.maxAlternatives = 1

      recognition.onresult = (event) => {
        let interim = ''
        let final = transcriptRef.current

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i]
          if (result.isFinal) {
            final += (final ? ' ' : '') + result[0].transcript.trim()
          } else {
            interim += result[0].transcript
          }
        }

        setTranscript(final)
        setInterimTranscript(interim)
      }

      recognition.onerror = (event) => {
        if (event.error !== 'no-speech') {
          console.error('Speech recognition error:', event.error)
        }
      }

      recognition.onend = () => {
        // Restart if still recording
        if (isRecording || mediaRecorderRef.current?.state === 'recording') {
          try { recognition.start() } catch {}
        }
      }

      recognition.start()
      recognitionRef.current = recognition
    }

    // Start duration timer
    timerRef.current = setInterval(() => {
      setRecordingDuration(d => d + 1)
    }, 1000)

    setIsRecording(true)
  }

  async function stopRecording() {
    setIsRecording(false)

    // Stop speech recognition
    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch {}
      recognitionRef.current = null
    }

    // Stop timer
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }

    // Stop media recorder and collect audio
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      await new Promise(resolve => {
        mediaRecorderRef.current.onstop = resolve
        mediaRecorderRef.current.stop()
      })
    }

    // Stop stream tracks
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }

    // Get final transcript
    const finalTranscript = transcriptRef.current
    setInterimTranscript('')

    if (finalTranscript.trim()) {
      await saveAndProcess(finalTranscript)
    }
  }

  async function saveAndProcess(text) {
    setIsProcessing(true)
    setError(null)

    try {
      const targetDate = date || new Date().toISOString().split('T')[0]

      // Save transcript
      const transcribeResp = await audioApi.transcribe({ text, date: targetDate })
      const entry = transcribeResp.data.entry

      if (onTranscriptReady) {
        onTranscriptReady(text, entry)
      }

      // Get AI summary
      const summaryResp = await aiApi.summarize({
        transcript: text,
        date: targetDate,
        entryId: entry?.id
      })

      if (onSummaryReady) {
        onSummaryReady(summaryResp.data, entry)
      }
    } catch (err) {
      console.error('Error processing recording:', err)
      setError('Failed to process recording: ' + err.message)
    } finally {
      setIsProcessing(false)
    }
  }

  async function handleManualSubmit() {
    const text = manualText.trim()
    if (!text) return
    setTranscript(text)
    await saveAndProcess(text)
  }

  function formatDuration(seconds) {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  // Show manual text input as fallback
  if (manualMode || permissionStatus === 'unsupported') {
    return (
      <div className="space-y-4">
        {!hasSpeechRecognition && (
          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3 text-sm text-yellow-700 dark:text-yellow-300">
            Speech recognition is not available on this device. You can type your notes manually below.
          </div>
        )}
        <textarea
          value={manualText}
          onChange={e => setManualText(e.target.value)}
          placeholder="Type your notes here..."
          rows={8}
          className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-y"
        />
        <div className="flex gap-3">
          <button
            onClick={handleManualSubmit}
            disabled={!manualText.trim() || isProcessing}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-300 dark:disabled:bg-gray-700 text-white rounded-xl font-semibold disabled:cursor-not-allowed"
          >
            {isProcessing ? (
              <>
                <SpinnerIcon />
                Processing...
              </>
            ) : 'Save & Summarize'}
          </button>
          {hasMediaDevices && (
            <button
              onClick={() => setManualMode(false)}
              className="px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              Use Mic
            </button>
          )}
        </div>
        {error && <ErrorBanner message={error} />}
      </div>
    )
  }

  if (permissionStatus !== 'granted' && !isRecording) {
    return (
      <PermissionGuard status={permissionStatus} onRequestPermission={requestPermissionAndStart}>
        <button
          onClick={() => setManualMode(true)}
          className="mt-3 text-sm text-gray-500 dark:text-gray-400 underline hover:no-underline"
        >
          Type notes manually instead
        </button>
      </PermissionGuard>
    )
  }

  return (
    <div className="space-y-4">
      {/* Recording controls */}
      <div className="flex flex-col items-center gap-4 py-4">
        {isRecording ? (
          <>
            {/* Recording indicator */}
            <div className="relative flex items-center justify-center w-20 h-20">
              <div className="absolute inset-0 bg-red-500/20 rounded-full pulse-ring" />
              <div className="absolute inset-0 bg-red-500/10 rounded-full pulse-ring" style={{ animationDelay: '0.3s' }} />
              <button
                onClick={stopRecording}
                className="relative z-10 w-16 h-16 bg-red-500 hover:bg-red-600 rounded-full flex items-center justify-center shadow-lg shadow-red-500/40 transition-all"
                aria-label="Stop recording"
              >
                <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <rect x="6" y="6" width="12" height="12" rx="1" />
                </svg>
              </button>
            </div>

            {/* Duration */}
            <div className="text-center">
              <div className="text-2xl font-mono font-bold text-red-500">
                {formatDuration(recordingDuration)}
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">Recording...</div>
            </div>

            {/* Waveform animation */}
            <div className="flex items-center gap-1 h-8 text-red-500">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="wave-bar" />
              ))}
            </div>
          </>
        ) : (
          <button
            onClick={requestPermissionAndStart}
            disabled={isProcessing}
            className="w-20 h-20 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 rounded-full flex items-center justify-center shadow-xl shadow-primary-600/30 transition-all active:scale-95 disabled:cursor-not-allowed"
            aria-label="Start recording"
          >
            <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
          </button>
        )}

        {/* Manual mode toggle */}
        {!isRecording && (
          <button
            onClick={() => setManualMode(true)}
            className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
          >
            Type notes instead
          </button>
        )}
      </div>

      {/* Live transcript */}
      {(transcript || interimTranscript) && (
        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 max-h-48 overflow-y-auto">
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Live Transcript</p>
          <p className="text-gray-900 dark:text-gray-100 text-sm leading-relaxed">
            {transcript}
            {interimTranscript && (
              <span className="text-gray-400 dark:text-gray-500 italic"> {interimTranscript}</span>
            )}
          </p>
        </div>
      )}

      {/* Processing state */}
      {isProcessing && (
        <div className="flex items-center gap-3 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800">
          <SpinnerIcon className="text-blue-500" />
          <div>
            <p className="text-sm font-medium text-blue-700 dark:text-blue-300">Processing with AI...</p>
            <p className="text-xs text-blue-600 dark:text-blue-400">Generating summary and schedule suggestions</p>
          </div>
        </div>
      )}

      {error && <ErrorBanner message={error} />}
    </div>
  )
}

function SpinnerIcon({ className = '' }) {
  return (
    <svg className={`w-5 h-5 animate-spin ${className}`} fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  )
}

function ErrorBanner({ message }) {
  return (
    <div className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-300">
      <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
      <span>{message}</span>
    </div>
  )
}
