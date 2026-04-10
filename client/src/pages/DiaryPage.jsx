import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { diaryApi } from '../utils/api'
import DiaryEntry from '../components/DiaryEntry'

export default function DiaryPage() {
  const { date: paramDate } = useParams()
  const navigate = useNavigate()

  const today = new Date().toISOString().split('T')[0]
  const [selectedDate, setSelectedDate] = useState(paramDate || today)
  const [entry, setEntry] = useState(null)
  const [allEntries, setAllEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCalendar, setShowCalendar] = useState(false)

  useEffect(() => {
    loadEntries()
  }, [])

  useEffect(() => {
    if (paramDate) setSelectedDate(paramDate)
  }, [paramDate])

  useEffect(() => {
    loadEntry(selectedDate)
  }, [selectedDate])

  async function loadEntries() {
    try {
      const resp = await diaryApi.list()
      setAllEntries(resp.data.entries || [])
    } catch (err) {
      console.error('Error loading entries:', err)
    }
  }

  async function loadEntry(date) {
    setLoading(true)
    setEntry(null)
    try {
      const resp = await diaryApi.getByDate(date)
      setEntry(resp.data.entry)
    } catch (err) {
      if (err.status !== 404) {
        console.error('Error loading entry:', err)
      }
    } finally {
      setLoading(false)
    }
  }

  function handleDateChange(date) {
    setSelectedDate(date)
    navigate(`/diary/${date}`, { replace: true })
    setShowCalendar(false)
  }

  async function handleDeleteEntry() {
    if (!entry) return
    if (!window.confirm('Delete this diary entry? This cannot be undone.')) return

    try {
      await diaryApi.delete(entry.id)
      setEntry(null)
      setAllEntries(prev => prev.filter(e => e.id !== entry.id))
    } catch (err) {
      console.error('Error deleting entry:', err)
    }
  }

  function navigateDate(direction) {
    const d = new Date(selectedDate + 'T12:00:00')
    d.setDate(d.getDate() + direction)
    const newDate = d.toISOString().split('T')[0]
    handleDateChange(newDate)
  }

  const hasEntryDates = new Set(allEntries.map(e => e.date))

  const displayDate = new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Sidebar - entry list */}
        <div className="lg:w-64 shrink-0">
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="font-semibold text-gray-900 dark:text-gray-100">Past Entries</h2>
            </div>

            {allEntries.length === 0 ? (
              <div className="p-4 text-sm text-gray-500 dark:text-gray-400 text-center">
                No entries yet.{' '}
                <Link to="/record" className="text-primary-600 dark:text-primary-400 underline">
                  Record something!
                </Link>
              </div>
            ) : (
              <div className="max-h-96 lg:max-h-[600px] overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700">
                {allEntries.map(e => (
                  <button
                    key={e.id}
                    onClick={() => handleDateChange(e.date)}
                    className={`w-full text-left px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors
                      ${selectedDate === e.date ? 'bg-primary-50 dark:bg-primary-900/20 border-l-2 border-primary-500' : ''}`}
                  >
                    <div className="text-xs text-gray-400 dark:text-gray-500 mb-0.5">
                      {new Date(e.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </div>
                    <div className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">
                      {e.title || 'Untitled'}
                    </div>
                    {e.summary && (
                      <div className="text-xs text-gray-400 dark:text-gray-500 truncate mt-0.5">
                        {e.summary.substring(0, 60)}...
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1">
          {/* Date navigation */}
          <div className="flex items-center gap-3 mb-6">
            <button
              onClick={() => navigateDate(-1)}
              className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400"
              aria-label="Previous day"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>

            <div className="relative flex-1">
              <button
                onClick={() => setShowCalendar(s => !s)}
                className="w-full text-left px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 text-gray-900 dark:text-gray-100 font-medium"
              >
                {displayDate}
              </button>

              {showCalendar && (
                <div className="absolute top-full left-0 z-10 mt-1 p-3 bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700">
                  <input
                    type="date"
                    value={selectedDate}
                    max={today}
                    onChange={e => handleDateChange(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={() => handleDateChange(today)}
                      className="text-xs px-3 py-1.5 bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 rounded-lg hover:bg-primary-200"
                    >
                      Today
                    </button>
                    <button
                      onClick={() => setShowCalendar(false)}
                      className="text-xs px-3 py-1.5 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => navigateDate(1)}
              disabled={selectedDate >= today}
              className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Next day"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>

            {selectedDate !== today && (
              <button
                onClick={() => handleDateChange(today)}
                className="text-xs px-3 py-2 bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 rounded-lg hover:bg-primary-200 dark:hover:bg-primary-900/60 font-medium"
              >
                Today
              </button>
            )}
          </div>

          {/* Entry content */}
          {loading ? (
            <div className="space-y-4">
              <div className="h-8 bg-gray-100 dark:bg-gray-700 rounded-xl animate-pulse w-2/3" />
              <div className="h-4 bg-gray-100 dark:bg-gray-700 rounded animate-pulse w-1/3" />
              <div className="h-32 bg-gray-100 dark:bg-gray-700 rounded-xl animate-pulse mt-4" />
            </div>
          ) : entry ? (
            <div>
              <DiaryEntry
                entry={entry}
                onUpdate={updatedEntry => {
                  setEntry(updatedEntry)
                  setAllEntries(prev => prev.map(e => e.id === updatedEntry.id ? { ...e, ...updatedEntry } : e))
                }}
              />
              <div className="mt-6 flex justify-end">
                <button
                  onClick={handleDeleteEntry}
                  className="flex items-center gap-1.5 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  Delete Entry
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-300 dark:border-gray-600">
              <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-2">
                No entry for {displayDate}
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                Record a note to create an entry for this day.
              </p>
              {selectedDate === today && (
                <Link
                  to="/record"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-medium"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                  Record Now
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
