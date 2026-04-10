import { useState } from 'react'
import { Link } from 'react-router-dom'
import AudioRecorder from '../components/AudioRecorder'
import SchedulePanel from '../components/SchedulePanel'
import { diaryApi } from '../utils/api'

export default function RecordPage() {
  const [transcript, setTranscript] = useState('')
  const [summary, setSummary] = useState(null)
  const [scheduleSuggestions, setScheduleSuggestions] = useState([])
  const [savedEntry, setSavedEntry] = useState(null)
  const [savedToday, setSavedToday] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const today = new Date().toISOString().split('T')[0]

  function handleTranscriptReady(text, entry) {
    setTranscript(text)
    if (entry) setSavedEntry(entry)
  }

  function handleSummaryReady(summaryData, entry) {
    setSummary(summaryData)
    setScheduleSuggestions(summaryData.scheduleSuggestions || [])
    if (entry) setSavedEntry(entry)
    setSavedToday(true)
  }

  async function handleSaveToDiary() {
    if (!transcript && !summary) return
    setIsSaving(true)
    try {
      const resp = await diaryApi.save({
        date: today,
        title: summary?.title,
        raw_transcript: transcript,
        summary: summary?.summary,
        schedule_suggestions: scheduleSuggestions
      })
      setSavedEntry(resp.data.entry)
      setSavedToday(true)
    } catch (err) {
      console.error('Error saving to diary:', err)
    } finally {
      setIsSaving(false)
    }
  }

  function handleReset() {
    setTranscript('')
    setSummary(null)
    setScheduleSuggestions([])
    setSavedToday(false)
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-1">Record Note</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Recorder */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 mb-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4 flex items-center gap-2">
          <svg className="w-5 h-5 text-primary-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
          </svg>
          Audio Recording
        </h2>
        <AudioRecorder
          date={today}
          onTranscriptReady={handleTranscriptReady}
          onSummaryReady={handleSummaryReady}
        />
      </div>

      {/* Results section */}
      {(transcript || summary) && (
        <div className="space-y-6">
          {/* AI Summary */}
          {summary && (
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                  <span className="text-xl">✨</span>
                  AI Summary
                </h2>
                {savedToday && (
                  <span className="flex items-center gap-1.5 text-xs text-green-600 dark:text-green-400">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Saved to diary
                  </span>
                )}
              </div>

              {summary.title && (
                <h3 className="font-bold text-gray-800 dark:text-gray-200 mb-3 text-xl">{summary.title}</h3>
              )}

              <div className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                {summary.summary}
              </div>
            </div>
          )}

          {/* Schedule suggestions */}
          {scheduleSuggestions.length > 0 && (
            <SchedulePanel suggestions={scheduleSuggestions} />
          )}

          {/* Raw transcript */}
          {transcript && (
            <details className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
              <summary className="p-6 cursor-pointer font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/50 list-none flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Raw Transcript
                </span>
                <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </summary>
              <div className="px-6 pb-6 pt-2">
                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed whitespace-pre-wrap">
                  {transcript}
                </p>
              </div>
            </details>
          )}

          {/* Action buttons */}
          <div className="flex flex-wrap gap-3">
            {!savedToday && (
              <button
                onClick={handleSaveToDiary}
                disabled={isSaving}
                className="flex items-center gap-2 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-medium disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Saving...
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                    </svg>
                    Save to Diary
                  </>
                )}
              </button>
            )}

            {savedToday && savedEntry && (
              <Link
                to={`/diary/${today}`}
                className="flex items-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl font-medium"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
                View in Diary
              </Link>
            )}

            <button
              onClick={handleReset}
              className="flex items-center gap-2 px-5 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl font-medium hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Record Again
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
