import { useState, useEffect } from 'react'
import { calendarApi } from '../utils/api'
import { Link } from 'react-router-dom'
import { useSocketEvent } from '../hooks/useSocket'

export default function CalendarWidget({ maxEvents = 10, compact = false }) {
  const [status, setStatus] = useState(null)
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // 🔌 Live: calendar connected from another tab / OAuth callback
  useSocketEvent('calendar:connected', () => {
    setStatus({ connected: true })
    loadCalendarData()
  })

  // 🔌 Live: fresh events pushed after fetch
  useSocketEvent('calendar:events', ({ events: newEvents }) => {
    setEvents(newEvents || [])
    setLoading(false)
  })

  useEffect(() => {
    loadCalendarData()
  }, [])

  async function loadCalendarData() {
    setLoading(true)
    setError(null)

    try {
      const statusResp = await calendarApi.status()
      setStatus(statusResp.data)

      if (statusResp.data.connected) {
        const eventsResp = await calendarApi.getEvents(7)
        setEvents(eventsResp.data.events || [])
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleConnect() {
    try {
      const resp = await calendarApi.getAuthUrl()
      window.open(resp.data.url, '_blank', 'width=600,height=700')

      // Poll for connection
      const pollInterval = setInterval(async () => {
        try {
          const statusResp = await calendarApi.status()
          if (statusResp.data.connected) {
            clearInterval(pollInterval)
            loadCalendarData()
          }
        } catch {}
      }, 2000)

      // Stop polling after 5 minutes
      setTimeout(() => clearInterval(pollInterval), 5 * 60 * 1000)
    } catch (err) {
      setError(err.message)
    }
  }

  if (loading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
        <div className="flex items-center gap-2 mb-4">
          <CalendarIcon />
          <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            Calendar
          </h3>
        </div>
        <div className="space-y-2">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-12 bg-gray-100 dark:bg-gray-700 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  if (!status?.connected) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
        <div className="flex items-center gap-2 mb-4">
          <CalendarIcon />
          <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            Calendar
          </h3>
        </div>
        <div className="text-center py-4">
          <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-3">
            <CalendarIcon className="w-6 h-6 text-gray-400" />
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
            Connect Google Calendar to see your upcoming events
          </p>
          <Link
            to="/settings"
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-sm rounded-lg font-medium"
          >
            Connect Calendar
          </Link>
        </div>
        {error && (
          <p className="text-xs text-red-500 mt-2 text-center">{error}</p>
        )}
      </div>
    )
  }

  // Group events by date
  const groupedEvents = events.slice(0, maxEvents).reduce((groups, event) => {
    const dateStr = event.start?.split('T')[0] || event.start
    if (!groups[dateStr]) groups[dateStr] = []
    groups[dateStr].push(event)
    return groups
  }, {})

  const today = new Date().toISOString().split('T')[0]
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0]

  function formatDateLabel(dateStr) {
    if (dateStr === today) return 'Today'
    if (dateStr === tomorrow) return 'Tomorrow'
    return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  }

  function formatTime(dateTimeStr) {
    if (!dateTimeStr || !dateTimeStr.includes('T')) return 'All day'
    return new Date(dateTimeStr).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <CalendarIcon className="w-5 h-5 text-primary-500" />
          <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            Upcoming Events
          </h3>
        </div>
        <button
          onClick={loadCalendarData}
          className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 rounded"
          title="Refresh"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>
      </div>

      {events.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
          No upcoming events in the next 7 days
        </p>
      ) : (
        <div className="space-y-4">
          {Object.entries(groupedEvents).map(([dateStr, dayEvents]) => (
            <div key={dateStr}>
              <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-2">
                <span>{formatDateLabel(dateStr)}</span>
                {dateStr === today && (
                  <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                )}
              </div>
              <div className="space-y-1.5">
                {dayEvents.map(event => (
                  <div key={event.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-gray-50 dark:bg-gray-700/50 hover:bg-gray-100 dark:hover:bg-gray-700">
                    <div className="w-1 h-8 bg-primary-500 rounded-full shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                        {event.title}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {event.isAllDay ? 'All day' : formatTime(event.start)}
                        {!event.isAllDay && event.end && ` – ${formatTime(event.end)}`}
                      </p>
                    </div>
                    {event.htmlLink && !compact && (
                      <a
                        href={event.htmlLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-gray-400 hover:text-primary-500 shrink-0"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="text-xs text-red-500 mt-3">{error}</p>
      )}
    </div>
  )
}

function CalendarIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  )
}
