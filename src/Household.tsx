import { PushControls, syncAlerts } from './push-alerts'
import { useEffect, useState } from 'react'
import App from './App'
import './household.css'

export default function Household() {
  const [members, setMembers] = useState<{ id: string; name: string }[]>(() => {
    try { return JSON.parse(localStorage.getItem('daily-dose-household') ?? '[]') } catch { return [] }
  })
  const [member, setMember] = useState('')
  const [name, setName] = useState('')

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
      <details className="household-panel"><summary>Alert settings</summary><PushControls members={ids} /></details>
      {syncError && <p role="alert">{syncError}</p>}
    </aside>
    <App key={member} memberId={member} memberName={members.find((person) => person.id === member)?.name} />
  </>
}


