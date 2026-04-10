import { useState } from 'react'
import { calendarApi } from '../utils/api'

export default function SchedulePanel({ suggestions, onSuggestionAdded }) {
  const [addingId, setAddingId] = useState(null)
  const [addedIds, setAddedIds] = useState(new Set())
  const [editingSuggestion, setEditingSuggestion] = useState(null)
  const [error, setError] = useState(null)
  const [calendarConnected, setCalendarConnected] = useState(null)

  // Check calendar connection on first render
  useState(() => {
    calendarApi.status().then(r => setCalendarConnected(r.data.connected)).catch(() => setCalendarConnected(false))
  })

  if (!suggestions || suggestions.length === 0) return null

  async function handleAddToCalendar(suggestion, index) {
    setError(null)

    // Check calendar first
    if (calendarConnected === false) {
      setError('Google Calendar is not connected. Go to Settings to connect.')
      return
    }

    const toAdd = editingSuggestion?.index === index ? editingSuggestion : suggestion

    setAddingId(index)
    try {
      await calendarApi.createEvent({
        title: toAdd.title,
        description: toAdd.description,
        date: toAdd.suggestedDate || new Date().toISOString().split('T')[0],
        time: toAdd.suggestedTime,
        duration: toAdd.duration || 60
      })

      setAddedIds(prev => new Set([...prev, index]))
      setEditingSuggestion(null)

      if (onSuggestionAdded) onSuggestionAdded(toAdd)
    } catch (err) {
      setError(err.message || 'Failed to add event to calendar')
    } finally {
      setAddingId(null)
    }
  }

  function startEdit(suggestion, index) {
    setEditingSuggestion({
      index,
      title: suggestion.title || '',
      description: suggestion.description || '',
      suggestedDate: suggestion.suggestedDate || new Date().toISOString().split('T')[0],
      suggestedTime: suggestion.suggestedTime || '09:00',
      duration: suggestion.duration || 60
    })
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
      <div className="flex items-center gap-2 mb-4">
        <svg className="w-5 h-5 text-primary-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
          Schedule Suggestions
        </h3>
        <span className="ml-auto text-xs bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 px-2 py-0.5 rounded-full font-medium">
          {suggestions.length} item{suggestions.length !== 1 ? 's' : ''}
        </span>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {suggestions.map((suggestion, index) => {
          const isAdded = addedIds.has(index)
          const isAdding = addingId === index
          const isEditing = editingSuggestion?.index === index

          return (
            <div
              key={index}
              className={`rounded-lg border p-4 transition-colors ${
                isAdded
                  ? 'border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20'
                  : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/30'
              }`}
            >
              {isEditing ? (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={editingSuggestion.title}
                    onChange={e => setEditingSuggestion(s => ({ ...s, title: e.target.value }))}
                    placeholder="Event title"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                  <textarea
                    value={editingSuggestion.description}
                    onChange={e => setEditingSuggestion(s => ({ ...s, description: e.target.value }))}
                    placeholder="Description (optional)"
                    rows={2}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-xs text-gray-500 mb-1 block">Date</label>
                      <input
                        type="date"
                        value={editingSuggestion.suggestedDate || ''}
                        onChange={e => setEditingSuggestion(s => ({ ...s, suggestedDate: e.target.value }))}
                        className="w-full px-2 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 mb-1 block">Time</label>
                      <input
                        type="time"
                        value={editingSuggestion.suggestedTime || ''}
                        onChange={e => setEditingSuggestion(s => ({ ...s, suggestedTime: e.target.value }))}
                        className="w-full px-2 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 mb-1 block">Duration (min)</label>
                      <input
                        type="number"
                        value={editingSuggestion.duration}
                        onChange={e => setEditingSuggestion(s => ({ ...s, duration: parseInt(e.target.value) || 60 }))}
                        min={5}
                        max={480}
                        step={5}
                        className="w-full px-2 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleAddToCalendar(null, index)}
                      disabled={isAdding}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-primary-600 hover:bg-primary-700 text-white text-sm rounded-lg disabled:opacity-50"
                    >
                      {isAdding ? <SpinnerIcon /> : <CalendarPlusIcon />}
                      Add to Calendar
                    </button>
                    <button
                      onClick={() => setEditingSuggestion(null)}
                      className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-gray-900 dark:text-gray-100 text-sm">
                        {suggestion.title}
                      </span>
                      {isAdded && (
                        <span className="text-xs bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 px-2 py-0.5 rounded-full">
                          Added to calendar
                        </span>
                      )}
                    </div>

                    {suggestion.description && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{suggestion.description}</p>
                    )}

                    <div className="flex items-center gap-3 mt-2 text-xs text-gray-500 dark:text-gray-400 flex-wrap">
                      {suggestion.suggestedDate && (
                        <span className="flex items-center gap-1">
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          {new Date(suggestion.suggestedDate + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      )}
                      {suggestion.suggestedTime && (
                        <span className="flex items-center gap-1">
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          {suggestion.suggestedTime}
                        </span>
                      )}
                      {suggestion.duration && (
                        <span>{suggestion.duration} min</span>
                      )}
                    </div>
                  </div>

                  {!isAdded && (
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        onClick={() => startEdit(suggestion, index)}
                        className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg"
                        title="Edit before adding"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleAddToCalendar(suggestion, index)}
                        disabled={isAdding}
                        className="flex items-center gap-1 px-2.5 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-xs rounded-lg disabled:opacity-50"
                      >
                        {isAdding ? <SpinnerIcon size={12} /> : <CalendarPlusIcon size={12} />}
                        Add
                      </button>
                    </div>
                  )}

                  {isAdded && (
                    <svg className="w-5 h-5 text-green-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function SpinnerIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} className="animate-spin" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  )
}

function CalendarPlusIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  )
}
