import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { diaryApi } from '../utils/api'
import CalendarWidget from '../components/CalendarWidget'
import { useSocketEvent, useDateRoom } from '../hooks/useSocket'

export default function Dashboard() {
  const [todayEntry, setTodayEntry] = useState(null)
  const [recentEntries, setRecentEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [aiProcessing, setAiProcessing] = useState(false)

  const today = new Date().toISOString().split('T')[0]
  const todayDisplay = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })

  // Join date room for targeted real-time updates
  useDateRoom(today)

  // 🔌 Live: diary entry created/updated → refresh today's panel
  useSocketEvent('diary:created', ({ entry }) => {
    if (entry.date === today) setTodayEntry(entry)
    setRecentEntries(prev => {
      const filtered = prev.filter(e => e.id !== entry.id)
      return [entry, ...filtered].slice(0, 5)
    })
  })
  useSocketEvent('diary:updated', ({ entry }) => {
    if (entry.date === today) setTodayEntry(entry)
    setRecentEntries(prev => prev.map(e => e.id === entry.id ? entry : e))
  })
  useSocketEvent('diary:deleted', ({ id }) => {
    setRecentEntries(prev => prev.filter(e => e.id !== id))
    if (todayEntry?.id === id) setTodayEntry(null)
  })

  // 🔌 Live: AI processing indicator
  useSocketEvent('ai:processing', ({ status }) => {
    setAiProcessing(status === 'started')
  })
  useSocketEvent('ai:summary:ready', ({ date: d, ...summary }) => {
    setAiProcessing(false)
    if (d === today) {
      setTodayEntry(prev => prev ? { ...prev, ...summary, schedule_suggestions: summary.scheduleSuggestions || [] } : prev)
    }
  })

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const listResp = await diaryApi.list()
      const entries = listResp.data.entries || []
      setRecentEntries(entries.slice(0, 5))

      const found = entries.find(e => e.date === today)
      if (found) {
        const entryResp = await diaryApi.getByDate(today)
        setTodayEntry(entryResp.data.entry)
      }
    } catch (err) {
      console.error('Error loading dashboard:', err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Hero date + quick actions */}
      <div className="mb-8">
        <p className="text-sm font-medium text-primary-600 dark:text-primary-400 mb-1">Good {getTimeOfDay()}</p>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-6">{todayDisplay}</h1>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/record"
            className="flex items-center gap-2 px-5 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-semibold shadow-lg shadow-primary-600/20 transition-all active:scale-95"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
            Start Recording
          </Link>
          <Link
            to={`/diary/${today}`}
            className="flex items-center gap-2 px-5 py-3 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl font-semibold border border-gray-200 dark:border-gray-700 transition-all"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            Today's Diary
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Today's summary */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                Today's Notes
                {aiProcessing && (
                  <span className="flex items-center gap-1 text-xs font-normal text-blue-500 animate-pulse">
                    <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                    </svg>
                    AI processing…
                  </span>
                )}
              </h2>
              <Link
                to={`/diary/${today}`}
                className="text-xs text-primary-600 dark:text-primary-400 hover:underline"
              >
                View full entry →
              </Link>
            </div>

            {loading ? (
              <div className="space-y-3">
                <div className="h-4 bg-gray-100 dark:bg-gray-700 rounded animate-pulse w-3/4" />
                <div className="h-4 bg-gray-100 dark:bg-gray-700 rounded animate-pulse w-full" />
                <div className="h-4 bg-gray-100 dark:bg-gray-700 rounded animate-pulse w-2/3" />
              </div>
            ) : todayEntry ? (
              <div>
                {todayEntry.title && (
                  <h3 className="font-semibold text-gray-800 dark:text-gray-200 mb-2">{todayEntry.title}</h3>
                )}
                {todayEntry.summary ? (
                  <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed line-clamp-4">
                    {todayEntry.summary}
                  </p>
                ) : todayEntry.raw_transcript ? (
                  <p className="text-sm text-gray-500 dark:text-gray-500 italic">
                    Transcript recorded — no AI summary yet.
                  </p>
                ) : null}

                {todayEntry.schedule_suggestions?.length > 0 && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-primary-600 dark:text-primary-400">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    {todayEntry.schedule_suggestions.length} schedule suggestion{todayEntry.schedule_suggestions.length !== 1 ? 's' : ''} found
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-6">
                <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-3">
                  <svg className="w-6 h-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
                  No notes recorded today yet
                </p>
                <Link
                  to="/record"
                  className="text-sm text-primary-600 dark:text-primary-400 font-medium hover:underline"
                >
                  Record your first note →
                </Link>
              </div>
            )}
          </div>

          {/* Recent entries */}
          {recentEntries.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Recent Entries</h2>
                <Link
                  to="/diary"
                  className="text-xs text-primary-600 dark:text-primary-400 hover:underline"
                >
                  View all →
                </Link>
              </div>
              <div className="space-y-2">
                {recentEntries.map(entry => (
                  <Link
                    key={entry.id}
                    to={`/diary/${entry.date}`}
                    className="flex items-center gap-4 p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50 card-hover group"
                  >
                    <div className="text-center min-w-12">
                      <div className="text-xs text-gray-400 dark:text-gray-500 uppercase">
                        {new Date(entry.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short' })}
                      </div>
                      <div className="text-xl font-bold text-gray-700 dark:text-gray-300">
                        {new Date(entry.date + 'T12:00:00').getDate()}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-800 dark:text-gray-200 text-sm group-hover:text-primary-600 dark:group-hover:text-primary-400 truncate">
                        {entry.title || 'Untitled Entry'}
                      </p>
                      {entry.summary && (
                        <p className="text-xs text-gray-500 dark:text-gray-500 truncate mt-0.5">
                          {entry.summary}
                        </p>
                      )}
                    </div>
                    <svg className="w-4 h-4 text-gray-300 dark:text-gray-600 group-hover:text-primary-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <CalendarWidget maxEvents={6} compact />

          {/* Quick stats */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
            <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4">
              Stats
            </h3>
            <div className="space-y-3">
              <StatRow
                label="Total entries"
                value={recentEntries.length > 4 ? '5+' : String(recentEntries.length)}
                icon="📔"
              />
              <StatRow
                label="Today's status"
                value={todayEntry ? (todayEntry.summary ? 'Summarized' : 'Recorded') : 'Empty'}
                icon={todayEntry?.summary ? '✅' : todayEntry ? '🎙️' : '○'}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function StatRow({ label, value, icon }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-gray-600 dark:text-gray-400 flex items-center gap-2">
        <span>{icon}</span>
        {label}
      </span>
      <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">{value}</span>
    </div>
  )
}

function getTimeOfDay() {
  const h = new Date().getHours()
  if (h < 12) return 'morning'
  if (h < 17) return 'afternoon'
  return 'evening'
}
