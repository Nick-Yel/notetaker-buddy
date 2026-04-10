import { useState } from 'react'
import { diaryApi } from '../utils/api'
import SchedulePanel from './SchedulePanel'

export default function DiaryEntry({ entry, onUpdate }) {
  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState(entry.title || '')
  const [editSummary, setEditSummary] = useState(entry.summary || '')
  const [isSaving, setIsSaving] = useState(false)
  const [showFullTranscript, setShowFullTranscript] = useState(false)

  const formattedDate = new Date(entry.date + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })

  async function handleSave() {
    setIsSaving(true)
    try {
      const resp = await diaryApi.update(entry.id, {
        title: editTitle,
        summary: editSummary
      })
      onUpdate(resp.data.entry)
      setIsEditing(false)
    } catch (err) {
      console.error('Error saving entry:', err)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          {isEditing ? (
            <input
              type="text"
              value={editTitle}
              onChange={e => setEditTitle(e.target.value)}
              placeholder="Entry title..."
              className="w-full text-2xl font-bold bg-transparent border-b-2 border-primary-500 focus:outline-none text-gray-900 dark:text-gray-100 pb-1"
            />
          ) : (
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              {entry.title || 'Untitled Entry'}
            </h2>
          )}
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{formattedDate}</p>
        </div>

        <div className="flex gap-2">
          {isEditing ? (
            <>
              <button
                onClick={() => setIsEditing(false)}
                className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="px-3 py-1.5 text-sm bg-primary-600 hover:bg-primary-700 text-white rounded-lg disabled:opacity-50"
              >
                {isSaving ? 'Saving...' : 'Save'}
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                setEditTitle(entry.title || '')
                setEditSummary(entry.summary || '')
                setIsEditing(true)
              }}
              className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 flex items-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Edit
            </button>
          )}
        </div>
      </div>

      {/* Summary */}
      {(entry.summary || isEditing) && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
          <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
            Summary
          </h3>
          {isEditing ? (
            <textarea
              value={editSummary}
              onChange={e => setEditSummary(e.target.value)}
              rows={6}
              placeholder="Enter summary..."
              className="w-full bg-transparent text-gray-700 dark:text-gray-300 text-sm leading-relaxed focus:outline-none resize-none"
            />
          ) : (
            <div className="prose-content text-gray-700 dark:text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">
              {entry.summary}
            </div>
          )}
        </div>
      )}

      {/* Schedule suggestions */}
      {entry.schedule_suggestions && entry.schedule_suggestions.length > 0 && (
        <SchedulePanel
          suggestions={entry.schedule_suggestions}
          onSuggestionAdded={() => {}}
        />
      )}

      {/* Raw transcript */}
      {entry.raw_transcript && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Raw Transcript
            </h3>
            <button
              onClick={() => setShowFullTranscript(s => !s)}
              className="text-xs text-primary-600 dark:text-primary-400 hover:underline"
            >
              {showFullTranscript ? 'Collapse' : 'Expand'}
            </button>
          </div>
          <div className={`text-gray-600 dark:text-gray-400 text-sm leading-relaxed whitespace-pre-wrap overflow-hidden ${showFullTranscript ? '' : 'max-h-32'}`}>
            {entry.raw_transcript}
          </div>
          {!showFullTranscript && entry.raw_transcript.length > 300 && (
            <div className="mt-2 text-center">
              <button
                onClick={() => setShowFullTranscript(true)}
                className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                Show full transcript ({entry.raw_transcript.length} chars)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Recordings list */}
      {entry.recordings && entry.recordings.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
          <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
            Audio Recordings
          </h3>
          <div className="space-y-2">
            {entry.recordings.map(rec => (
              <div key={rec.id} className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                </svg>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300 truncate">{rec.filename}</p>
                  <p className="text-xs text-gray-500">{new Date(rec.created_at).toLocaleTimeString()}</p>
                </div>
                <audio controls src={`/uploads/${rec.filename}`} className="h-8" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
