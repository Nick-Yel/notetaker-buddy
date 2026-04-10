import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { calendarApi, aiApi } from '../utils/api'

export default function SettingsPage() {
  const [searchParams] = useSearchParams()
  const [calendarStatus, setCalendarStatus] = useState(null)
  const [aiStatus, setAiStatus] = useState(null)
  const [calendarLoading, setCalendarLoading] = useState(false)
  const [notification, setNotification] = useState(null)

  useEffect(() => {
    loadStatuses()

    // Handle OAuth callback params
    const calendarConnected = searchParams.get('calendar_connected')
    const calendarError = searchParams.get('calendar_error')

    if (calendarConnected === 'true') {
      showNotification('Google Calendar connected successfully!', 'success')
    }
    if (calendarError) {
      showNotification(`Calendar error: ${decodeURIComponent(calendarError)}`, 'error')
    }
  }, [])

  function showNotification(message, type = 'info') {
    setNotification({ message, type })
    setTimeout(() => setNotification(null), 5000)
  }

  async function loadStatuses() {
    try {
      const [calResp, aiResp] = await Promise.allSettled([
        calendarApi.status(),
        aiApi.status()
      ])

      if (calResp.status === 'fulfilled') setCalendarStatus(calResp.value.data)
      if (aiResp.status === 'fulfilled') setAiStatus(aiResp.value.data)
    } catch (err) {
      console.error('Error loading statuses:', err)
    }
  }

  async function handleConnectCalendar() {
    setCalendarLoading(true)
    try {
      const resp = await calendarApi.getAuthUrl()
      const popup = window.open(resp.data.url, 'google-auth', 'width=600,height=700,scrollbars=yes')

      // Poll for connection
      const pollInterval = setInterval(async () => {
        try {
          if (popup?.closed) {
            clearInterval(pollInterval)
            setCalendarLoading(false)
            await loadStatuses()
            return
          }

          const statusResp = await calendarApi.status()
          if (statusResp.data.connected) {
            clearInterval(pollInterval)
            setCalendarStatus(statusResp.data)
            setCalendarLoading(false)
            showNotification('Google Calendar connected!', 'success')
          }
        } catch {}
      }, 1500)

      setTimeout(() => {
        clearInterval(pollInterval)
        setCalendarLoading(false)
      }, 5 * 60 * 1000)
    } catch (err) {
      setCalendarLoading(false)
      showNotification('Failed to get authorization URL: ' + err.message, 'error')
    }
  }

  async function handleDisconnectCalendar() {
    if (!window.confirm('Disconnect Google Calendar?')) return
    try {
      await calendarApi.disconnect()
      setCalendarStatus({ connected: false })
      showNotification('Calendar disconnected', 'info')
    } catch (err) {
      showNotification('Error disconnecting: ' + err.message, 'error')
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-6">Settings</h1>

      {/* Notification banner */}
      {notification && (
        <div className={`mb-6 p-4 rounded-xl border flex items-start gap-3 ${
          notification.type === 'success' ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-300'
          : notification.type === 'error' ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
          : 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
        }`}>
          <span>{notification.message}</span>
          <button onClick={() => setNotification(null)} className="ml-auto shrink-0 opacity-60 hover:opacity-100">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      <div className="space-y-6">
        {/* AI / Claude Section */}
        <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 bg-orange-100 dark:bg-orange-900/30 rounded-xl flex items-center justify-center shrink-0">
              <span className="text-xl">🤖</span>
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Claude AI</h2>
                <StatusBadge
                  connected={aiStatus?.configured}
                  connectedLabel="Configured"
                  disconnectedLabel="Not configured"
                />
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 mb-4">
                Used for transcription summarization and schedule extraction.
                Model: <code className="text-xs bg-gray-100 dark:bg-gray-700 px-1.5 py-0.5 rounded">claude-opus-4-6</code>
              </p>

              {aiStatus?.configured ? (
                <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  ANTHROPIC_API_KEY is set in the server environment
                </div>
              ) : (
                <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 text-sm">
                  <p className="font-medium text-amber-700 dark:text-amber-300 mb-2">Setup required</p>
                  <p className="text-amber-600 dark:text-amber-400 mb-2">
                    Add your Anthropic API key to the server's <code className="font-mono">.env</code> file:
                  </p>
                  <code className="block bg-amber-100 dark:bg-amber-900/40 px-3 py-2 rounded text-xs font-mono text-amber-800 dark:text-amber-200">
                    ANTHROPIC_API_KEY=sk-ant-...
                  </code>
                  <a
                    href="https://console.anthropic.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 mt-2 text-xs text-amber-700 dark:text-amber-300 underline hover:no-underline"
                  >
                    Get an API key at console.anthropic.com
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Google Calendar Section */}
        <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center shrink-0">
              <span className="text-xl">📅</span>
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Google Calendar</h2>
                <StatusBadge
                  connected={calendarStatus?.connected}
                  connectedLabel="Connected"
                  disconnectedLabel="Not connected"
                />
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 mb-4">
                View upcoming events and add AI-suggested schedule items directly to your calendar.
              </p>

              {calendarStatus?.connected ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Calendar is connected and authorized
                    {calendarStatus.expired && ' (token expired — reconnect to refresh)'}
                  </div>
                  <button
                    onClick={handleDisconnectCalendar}
                    className="flex items-center gap-2 px-4 py-2 text-sm border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6v1h12v-1a6 6 0 00-6-6zM21 12h-6" />
                    </svg>
                    Disconnect Calendar
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {calendarStatus?.googleConfigured === false && (
                    <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 text-sm">
                      <p className="font-medium text-amber-700 dark:text-amber-300 mb-2">Server configuration needed</p>
                      <p className="text-amber-600 dark:text-amber-400 mb-2">Add to your server <code className="font-mono">.env</code>:</p>
                      <pre className="bg-amber-100 dark:bg-amber-900/40 px-3 py-2 rounded text-xs font-mono text-amber-800 dark:text-amber-200 overflow-x-auto">{`GOOGLE_CLIENT_ID=your_client_id
GOOGLE_CLIENT_SECRET=your_secret
GOOGLE_REDIRECT_URI=http://localhost:3002/api/calendar/callback`}</pre>
                      <a
                        href="https://console.cloud.google.com/apis/credentials"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 mt-2 text-xs text-amber-700 dark:text-amber-300 underline hover:no-underline"
                      >
                        Create credentials at Google Cloud Console
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </a>
                    </div>
                  )}
                  <button
                    onClick={handleConnectCalendar}
                    disabled={calendarLoading}
                    className="flex items-center gap-2 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 text-white rounded-xl font-medium text-sm disabled:cursor-not-allowed"
                  >
                    {calendarLoading ? (
                      <>
                        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Waiting for authorization...
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M20 3H4v18h16V3zm-2 16H6V5h12v14zm-6-2H8v-2h4v2zm4 0h-2v-2h2v2zm0-4H8v-2h8v2zm0-4H8V7h8v2z"/>
                        </svg>
                        Connect Google Calendar
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Speech Recognition Section */}
        <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-xl flex items-center justify-center shrink-0">
              <span className="text-xl">🎤</span>
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">Speech Recognition</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
                Uses the browser's built-in Web Speech API for live transcription.
              </p>
              <BrowserSupportInfo />
            </div>
          </div>
        </section>

        {/* About section */}
        <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 bg-gray-100 dark:bg-gray-700 rounded-xl flex items-center justify-center shrink-0 text-xl">
              ℹ️
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">About Notetaker Buddy</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
                A full-stack app for capturing audio notes, generating AI summaries, and managing your schedule.
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs text-gray-500 dark:text-gray-400">
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-primary-500 rounded-full" />
                  Frontend: React + Vite
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-primary-500 rounded-full" />
                  Backend: Node.js + Express
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-primary-500 rounded-full" />
                  Database: SQLite
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-primary-500 rounded-full" />
                  AI: Claude claude-opus-4-6
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

function StatusBadge({ connected, connectedLabel, disconnectedLabel }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium ${
      connected
        ? 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300'
        : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
    }`}>
      <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-green-500' : 'bg-gray-400'}`} />
      {connected ? connectedLabel : disconnectedLabel}
    </span>
  )
}

function BrowserSupportInfo() {
  const hasSpeech = !!(window.SpeechRecognition || window.webkitSpeechRecognition)
  const hasMedia = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)

  return (
    <div className="space-y-2">
      <SupportRow label="Microphone access (MediaDevices)" supported={hasMedia} />
      <SupportRow label="Speech recognition (Web Speech API)" supported={hasSpeech} />
      {!hasSpeech && (
        <p className="text-xs text-amber-600 dark:text-amber-400 mt-2">
          Speech recognition not available. You can type notes manually as a fallback.
          For best support, use Chrome or Edge.
        </p>
      )}
    </div>
  )
}

function SupportRow({ label, supported }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      {supported ? (
        <svg className="w-4 h-4 text-green-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg className="w-4 h-4 text-red-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      )}
      <span className={supported ? 'text-gray-700 dark:text-gray-300' : 'text-gray-500 dark:text-gray-500'}>
        {label}
      </span>
    </div>
  )
}
