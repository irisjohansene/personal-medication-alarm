import { useState } from 'react'
import { read, loadLogs, loadMedications } from './storage'
import type { DoseLog, Medication } from './types'

type Stock = { quantity: number; units: number; countedAt: string }
type Doctor = { id: string; name: string; clinic: string; contact: string; specialty: string }
type Visit = { id: string; doctorId: string; at: string }
type Care = { stock: Record<string, Stock>; doctors: Doctor[]; visits: Visit[]; prescribers: Record<string, string> }

export function CareMonitor({ memberId, medications, logs }: {
  memberId: string
  medications: Medication[]
  logs: DoseLog[]
}) {
  const key = 'daily-dose-care:' + memberId
  const [care, setCare] = useState(() => read<Care>(key, { stock: {}, doctors: [], visits: [], prescribers: {} }))
  const [notice, setNotice] = useState('')

  function save(next: Care) {
    try {
      localStorage.setItem(key, JSON.stringify(next))
      setCare(next)
      window.dispatchEvent(new Event('daily-dose-care-changed'))
      setNotice('Saved on this device.')
    } catch {
      setNotice('Unable to save. Check available browser storage.')
    }
  }

  return <section className="section-block monitor" id="care" aria-labelledby="care-heading">
    <h2 id="care-heading">Refills and doctor visits</h2>
    <nav className="care-navigation" aria-label="Care sections"><a href="#refill-heading">Refills</a><a href="#doctor-heading">Doctors</a><a href="#visit-heading">Checkups</a></nav>
    <p role="status">{notice}</p>
    <section aria-labelledby="refill-heading">
      <h3 id="refill-heading">Medicine supply</h3>
      {medications.length === 0 && <p>Add a medication to start tracking its supply.</p>}
      {medications.map((medicine) => {
        const stock = care.stock[medicine.id]
        const used = stock ? new Set(logs.filter((log) =>
          log.medicationId === medicine.id && log.status === 'taken' && log.recordedAt > stock.countedAt
        ).map((log) => log.id)).size * stock.units : 0
        const remaining = stock ? Math.max(0, stock.quantity - used) : 0
        const dailyUnits = stock ? medicine.times.length * stock.units : 0
        const days = dailyUnits ? Math.floor(remaining / dailyUnits) : null
        return <details key={medicine.id}>
          <summary>{medicine.name}{stock && <span> · {Number(remaining.toFixed(3))} units left</span>}</summary>
          {stock && <p>{Number(remaining.toFixed(3))} units left{days !== null && ' · about ' + days + ' full days'}{days !== null && days <= 1 && ' · Refill due'}</p>}
          <form className="monitor-form" onSubmit={(event) => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            const quantity = Number(data.get('quantity'))
            const units = Number(data.get('units'))
            if (!Number.isFinite(quantity) || !Number.isFinite(units) || quantity < 0 || units <= 0) return
            save({ ...care, stock: { ...care.stock, [medicine.id]: { quantity, units, countedAt: new Date().toISOString() } } })
          }}>
            <label>Total units on hand<input name="quantity" type="number" min="0" step="any" required /></label>
            <label>Units per dose<input name="units" type="number" min="0.001" step="any" defaultValue={stock?.units ?? 1} required /></label>
            <button>{stock ? 'Record refill or count' : 'Start tracking'}</button>
          </form>
          <label>Prescribing doctor<select value={care.prescribers[medicine.id] ?? ''} onChange={(event) =>
            save({ ...care, prescribers: { ...care.prescribers, [medicine.id]: event.target.value } })
          }>
            <option value="">No doctor linked</option>
            {care.doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}
          </select></label>
        </details>
      })}
    </section>
    <section aria-labelledby="doctor-heading">
      <h3 id="doctor-heading">Doctors</h3>
      <form className="monitor-form" onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const data = new FormData(form)
        const name = String(data.get('name')).trim()
        if (!name) return
        save({ ...care, doctors: [...care.doctors, {
          id: crypto.randomUUID(), name, specialty: String(data.get('specialty')).trim(),
          clinic: String(data.get('clinic')).trim(), contact: String(data.get('contact')).trim(),
        }] })
        form.reset()
      }}>
        <label>Doctor name<input name="name" required maxLength={120} /></label>
        <label>Specialty<input name="specialty" maxLength={120} /></label>
        <label>Clinic<input name="clinic" maxLength={120} /></label>
        <label>Contact<input name="contact" maxLength={120} /></label>
        <button>Add doctor</button>
      </form>
      {care.doctors.map((doctor) => <p key={doctor.id}>
        {[doctor.name, doctor.specialty, doctor.clinic, doctor.contact].filter(Boolean).join(' · ')}
      </p>)}
    </section>
    <section aria-labelledby="visit-heading">
      <h3 id="visit-heading">Checkups</h3>
      {care.doctors.length > 0 ? <form className="monitor-form" onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const data = new FormData(form)
        const date = new Date(String(data.get('when')))
        if (!Number.isFinite(date.getTime())) return
        save({ ...care, visits: [...care.visits, { id: crypto.randomUUID(), doctorId: String(data.get('doctor')), at: date.toISOString() }] })
        form.reset()
      }}>
        <label>Doctor<select name="doctor" required>{care.doctors.map((doctor) =>
          <option key={doctor.id} value={doctor.id}>{doctor.name}</option>
        )}</select></label>
        <label>Date and time<input type="datetime-local" name="when" required /></label>
        <button>Add checkup</button>
      </form> : <p>Add a doctor to schedule a checkup.</p>}
      {[...care.visits].sort((a, b) => a.at.localeCompare(b.at)).map((visit) => <article key={visit.id}>
        <p>{care.doctors.find((doctor) => doctor.id === visit.doctorId)?.name} · {new Date(visit.at).toLocaleString()}</p>
        <button onClick={() => save({ ...care, visits: care.visits.filter((item) => item.id !== visit.id) })}>Remove checkup</button>
      </article>)}
    </section>
  </section>
}
export function makeAlertJobs(members: string[]) {
  const now = Date.now()
  return members.flatMap((member) => {
    const care = read<Care | null>('daily-dose-care:' + member, null)
    if (!care) return []
    const logs = loadLogs(member)
    const refills = loadMedications(member).flatMap((medicine) => {
      const stock = care.stock[medicine.id]
      if (!stock || !medicine.times.length) return []
      const count = new Set(logs.filter((log) => log.medicationId === medicine.id && log.status === 'taken'
        && log.recordedAt > stock.countedAt).map((log) => log.id)).size
      const remainingDoses = Math.max(0, Math.floor(stock.quantity / stock.units - count))
      const cursor = new Date(Math.max(now, new Date(medicine.startDate + 'T00:00:00').getTime()))
      const end = new Date(medicine.endDate + 'T23:59:59').getTime()
      let remaining = remainingDoses
      for (let day = 0; day < 366 && cursor.getTime() <= end; day++, cursor.setDate(cursor.getDate() + 1)) {
        for (const time of [...new Set(medicine.times)].sort()) {
          const [hours, minutes] = time.split(':').map(Number)
          const occurrence = new Date(cursor)
          occurrence.setHours(hours, minutes, 0, 0)
          if (occurrence.getTime() <= now || occurrence.getTime() > end) continue
          if (remaining-- === 0) {
            occurrence.setDate(occurrence.getDate() - 1)
            return [{ id: medicine.id + ':' + Date.parse(stock.countedAt), due: Math.max(now + 60000, occurrence.getTime()), kind: 'refill' }]
          }
        }
      }
      return []
    })
    const visits = care.visits.filter((visit) => Date.parse(visit.at) > now).map((visit) => {
      const prior = new Date(visit.at)
      prior.setDate(prior.getDate() - 1)
      return { id: visit.id, due: Math.max(now + 60000, prior.getTime()), kind: 'visit' }
    })
    return [...refills, ...visits]
  })
}



