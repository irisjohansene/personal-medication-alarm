import { useState } from 'react'
import { makeAlertJobs } from './CareMonitor'

const server = import.meta.env.VITE_PUSH_API_URL?.replace(/\/$/, '')
const key = 'daily-dose-push-device'
let pending = Promise.resolve()

export function syncAlerts(members: string[], test = false) {
  const run = async () => {
    if (!server || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      throw new Error('Closed-app alerts are unavailable on this installation.')
    }
    const registration = await navigator.serviceWorker.getRegistration()
    if (!registration?.active) throw new Error('Reload the installed app before enabling alerts.')
    let subscription = await registration.pushManager.getSubscription()
    if (!subscription) {
      if (!test) return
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
      body: JSON.stringify({ device, subscription, jobs: makeAlertJobs(members), test }),
    })
    if (!response.ok) throw new Error('The alert service could not save your request.')
  }
  const result = pending.then(run)
  pending = result.catch(() => {})
  return result
}

export function PushControls({ members }: { members: string[] }) {
  const [status, setStatus] = useState('')
  const [enrollment, setEnrollment] = useState('')
  const [busy, setBusy] = useState(false)
  if (!server) return <p>Closed-app alerts await server setup.</p>

  return <div>
    <label>Alert setup code <input type="password" autoComplete="off" value={enrollment} onChange={(event) => setEnrollment(event.target.value)} /></label>
    <button disabled={busy} onClick={async () => {
      if (enrollment.trim()) localStorage.setItem('daily-dose-push-enrollment', enrollment.trim())
      setBusy(true)
      try {
        if (!('Notification' in window) || await Notification.requestPermission() !== 'granted') {
          throw new Error('Allow notifications in your device settings first.')
        }
        await syncAlerts(members, true)
        await syncAlerts(members)
        setStatus('Test alert accepted. Check your notifications.')
      } catch (error) {
        setStatus(error instanceof Error ? error.message : 'Could not enable alerts.')
      } finally {
        setBusy(false)
      }
    }}>Enable and send test alert</button>
    <p role="status">{status}</p>
  </div>
}

