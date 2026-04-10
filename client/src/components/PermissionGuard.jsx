export default function PermissionGuard({ status, onRequestPermission, children }) {
  if (status === 'granted') {
    return children
  }

  if (status === 'denied') {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center">
        <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
          Microphone Access Denied
        </h3>
        <p className="text-gray-600 dark:text-gray-400 mb-4 max-w-sm">
          Microphone permission was denied. To use audio recording, please allow microphone access in your browser settings.
        </p>
        <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-4 text-sm text-gray-600 dark:text-gray-400 text-left max-w-sm">
          <p className="font-medium mb-2">How to enable:</p>
          <ul className="space-y-1 list-disc list-inside">
            <li>Click the lock/info icon in your browser's address bar</li>
            <li>Find "Microphone" permissions</li>
            <li>Change to "Allow"</li>
            <li>Reload the page</li>
          </ul>
        </div>
        <button
          onClick={onRequestPermission}
          className="mt-4 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg font-medium"
        >
          Try Again
        </button>
      </div>
    )
  }

  if (status === 'unsupported') {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center">
        <div className="w-16 h-16 bg-yellow-100 dark:bg-yellow-900/30 rounded-full flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-yellow-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
          Browser Not Supported
        </h3>
        <p className="text-gray-600 dark:text-gray-400 mb-4 max-w-sm">
          Your browser doesn't support audio recording. Please use a modern browser like Chrome, Firefox, or Edge.
        </p>
        {children}
      </div>
    )
  }

  // Unknown / prompt state — show request UI
  return (
    <div className="flex flex-col items-center justify-center p-8 text-center">
      <div className="w-16 h-16 bg-primary-100 dark:bg-primary-900/30 rounded-full flex items-center justify-center mb-4">
        <svg className="w-8 h-8 text-primary-600 dark:text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
        </svg>
      </div>
      <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
        Microphone Permission Required
      </h3>
      <p className="text-gray-600 dark:text-gray-400 mb-6 max-w-sm">
        Notetaker Buddy needs access to your microphone to record audio notes. Your recordings are stored locally.
      </p>
      <button
        onClick={onRequestPermission}
        className="flex items-center gap-2 px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-semibold shadow-lg shadow-primary-600/25"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
        </svg>
        Allow Microphone Access
      </button>
    </div>
  )
}
