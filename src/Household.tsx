import { Capacitor } from '@capacitor/core'
import { PushControls, syncAlerts } from './push-alerts'
import { useEffect, useRef, useState } from 'react'
import App from './App'
import './household.css'

export default function Household() {
  const [members, setMembers] = useState<{ id: string; name: string }[]>(() => {
    try { return JSON.parse(localStorage.getItem('daily-dose-household') ?? '[]') } catch { return [] }
  })
  const [member, setMember] = useState('')
  const [name, setName] = useState('')
  const pushConfigured = Boolean(import.meta.env.VITE_PUSH_API_URL)
  const [alertsReady, setAlertsReady] = useState(() =>
    'Notification' in window && Notification.permission === 'granted' &&
    Boolean(localStorage.getItem('daily-dose-push-ready') || localStorage.getItem('daily-dose-push-device'))
  )
  const [bellOpen, setBellOpen] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const alertDialog = useRef<HTMLDialogElement>(null)
  const required = pushConfigured && !alertsReady && !Capacitor.isNativePlatform()
  const showAlerts = (required && !dismissed) || bellOpen
  useEffect(() => {
    const dialog = alertDialog.current
    if (!dialog) return
    if (showAlerts && !dialog.open) dialog.showModal()
    if (!showAlerts && dialog.open) dialog.close()
  }, [showAlerts])

  const ids = ['', ...members.map((person) => person.id)]
  const [syncError, setSyncError] = useState('')
  useEffect(() => {
    if (!import.meta.env.VITE_PUSH_API_URL || !localStorage.getItem('daily-dose-push-device')) return
    const refresh = () => {
      void syncAlerts(['', ...members.map((person) => person.id)])
        .then(() => setSyncError(''))
        .catch(() => setSyncError('Alert schedules could not sync. Reopen the app online to retry.'))
    }
    refresh()
    window.addEventListener('daily-dose-care-changed', refresh)
    window.addEventListener('online', refresh)
    return () => {
      window.removeEventListener('daily-dose-care-changed', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [members])

  return <>
    <aside className="household-bar" aria-label="Household">
      <label>Viewing <select value={member} onChange={(event) => setMember(event.target.value)}>
        <option value="">My profile</option>
        {members.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
      </select></label>
      <details className="household-panel"><summary>Add family member</summary><form onSubmit={(event) => {
        event.preventDefault()
        if (!name.trim()) return
        const person = { id: crypto.randomUUID(), name: name.trim() }
        const next = [...members, person]
        localStorage.setItem('daily-dose-household', JSON.stringify(next))
        setMembers(next)
        setMember(person.id)
        setName('')
      }}>
        <label>Family member <input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label>
        <button type="submit">Add profile</button>
      </form></details>
      {syncError && <p role="alert">{syncError}</p>}
    </aside>
    <App onAlertBell={pushConfigured && !Capacitor.isNativePlatform() ? () => setBellOpen(true) : undefined} key={member} memberId={member} memberName={members.find((person) => person.id === member)?.name} />
    <dialog ref={alertDialog} className="notification-dialog" aria-labelledby="notification-title"
      onCancel={(event) => {
        event.preventDefault()
        setDismissed(true)
        setBellOpen(false)
      }}>
      <h2 id="notification-title">{required ? 'Enable medication alerts' : 'Medication alerts'}</h2>
      <p>Daily Dose uses notifications to remind you about medicines, refills, and checkups.</p>
      <PushControls members={ids} onEnabled={() => setAlertsReady(true)} />
      <button type="button" onClick={() => { setDismissed(true); setBellOpen(false) }}>{required ? "Not now" : "Done"}</button>
    </dialog>
  </>
}





