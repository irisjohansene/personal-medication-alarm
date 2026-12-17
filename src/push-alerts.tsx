import { useState } from 'react'
import { makeAlertJobs } from './CareMonitor'

const server = import.meta.env.VITE_PUSH_API_URL?.replace(/\/$/, '')
const key = 'daily-dose-push-device'
let pending = Promise.resolve()

export function syncAlerts(members: string[], subscribe = false) {
  const run = async () => {
    if (!server || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      throw new Error('Closed-app alerts are unavailable on this installation.')
    }
    const registration = await navigator.serviceWorker.getRegistration()
    if (!registration?.active) throw new Error('Reload the installed app before enabling alerts.')
    let subscription = await registration.pushManager.getSubscription()
    if (!subscription) {
      if (!subscribe) return
      const response = await fetch(server + '/key')
      if (!response.ok) throw new Error('Could not connect to the alert service.')
      const { key: publicKey } = await response.json()
      subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })
    }
    const device = localStorage.getItem(key) ?? crypto.randomUUID()
    localStorage.setItem(key, device)
    const response = await fetch(server + '/schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (localStorage.getItem('daily-dose-push-enrollment') ?? '') },
      body: JSON.stringify({ device, subscription, jobs: makeAlertJobs(members) }),
    })
    if (!response.ok) throw new Error('The alert service could not save your request.')
  }
  const result = pending.then(run)
  pending = result.catch(() => {})
  return result
}

export function PushControls({ members, onEnabled }: { members: string[]; onEnabled: () => void }) {
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  if (!server) return <p>Closed-app alerts await server setup.</p>

  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return <p>This browser cannot enable closed-app alerts here. On iPhone, add Daily Dose to your Home Screen and open it there. On Android, open it in Chrome.</p>
  }

  return <div>
    <button disabled={busy} onClick={async () => {
      setBusy(true)
      try {
        if (!('Notification' in window) || await Notification.requestPermission() !== 'granted') {
          throw new Error('Allow notifications in your device settings first.')
        }
        await syncAlerts(members, true)
        setStatus('Notifications enabled.')
        localStorage.setItem('daily-dose-push-ready', '1')
        onEnabled()
      } catch (error) {
        setStatus(error instanceof Error ? error.message : 'Could not enable alerts.')
      } finally {
        setBusy(false)
      }
    }}>Enable notifications</button>
    <p role="status">{status}</p>
  </div>
}




