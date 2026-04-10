import { useState, useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

export default function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState(null)
  const [showInstall, setShowInstall] = useState(false)
  const [dismissed, setDismissed] = useState(() => localStorage.getItem('pwa-install-dismissed') === 'true')

  // Capture the browser's install prompt
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault()
      setInstallEvent(e)
      if (!dismissed) setShowInstall(true)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [dismissed])

  // SW update prompt
  const {
    needRefresh: [needRefresh],
    updateServiceWorker
  } = useRegisterSW()

  async function handleInstall() {
    if (!installEvent) return
    installEvent.prompt()
    const { outcome } = await installEvent.userChoice
    if (outcome === 'accepted') setShowInstall(false)
  }

  function handleDismiss() {
    setShowInstall(false)
    setDismissed(true)
    localStorage.setItem('pwa-install-dismissed', 'true')
  }

  return (
    <>
      {/* Install banner */}
      {showInstall && !dismissed && (
        <div className="fixed bottom-4 left-4 right-4 z-50 md:left-auto md:right-4 md:w-80">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xl p-4 flex items-start gap-3">
            <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center shrink-0">
              <span className="text-xl">🎙️</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">Install Notetaker Buddy</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Add to home screen for the full app experience</p>
              <div className="flex gap-2 mt-3">
                <button
                  onClick={handleInstall}
                  className="flex-1 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold rounded-lg"
                >
                  Install
                </button>
                <button
                  onClick={handleDismiss}
                  className="flex-1 py-1.5 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 text-xs font-medium rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  Not now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Update available banner */}
      {needRefresh && (
        <div className="fixed bottom-4 left-4 right-4 z-50 md:left-auto md:right-4 md:w-80">
          <div className="bg-blue-600 text-white rounded-2xl shadow-xl p-4 flex items-center gap-3">
            <span className="text-xl shrink-0">🔄</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">Update available</p>
              <p className="text-xs opacity-80 mt-0.5">A new version is ready</p>
            </div>
            <button
              onClick={() => updateServiceWorker(true)}
              className="shrink-0 px-3 py-1.5 bg-white text-blue-600 text-xs font-bold rounded-lg hover:bg-blue-50"
            >
              Reload
            </button>
          </div>
        </div>
      )}
    </>
  )
}
