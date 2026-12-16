import type { Diagnosis, DoseLog, Medication, Profile, ThemeMode } from './types'

const MEDICATIONS_KEY = 'daily-dose-medications-v1'
const LOGS_KEY = 'daily-dose-logs-v1'
const PROFILE_KEY = 'daily-dose-profile-v1'
const DIAGNOSES_KEY = 'daily-dose-diagnoses-v1'
const THEME_KEY = 'daily-dose-theme-v1'

export function read<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value ? (JSON.parse(value) as T) : fallback
  } catch {
    return fallback
  }
}

export const loadMedications = (member = '') => read<Medication[]>(memberKey(MEDICATIONS_KEY, member), [])
export const loadLogs = (member = '') => read<DoseLog[]>(memberKey(LOGS_KEY, member), [])
export const loadProfile = (member = '') => read<Profile | null>(memberKey(PROFILE_KEY, member), null)
export const loadDiagnoses = (member = '') => read<Diagnosis[]>(memberKey(DIAGNOSES_KEY, member), [])
export const loadTheme = () => read<ThemeMode>(THEME_KEY, 'system')

export function saveMedications(value: Medication[], member = '') {
  localStorage.setItem(memberKey(MEDICATIONS_KEY, member), JSON.stringify(value))
}

export function saveLogs(value: DoseLog[], member = '') {
  localStorage.setItem(memberKey(LOGS_KEY, member), JSON.stringify(value))
}

export function saveProfile(value: Profile, member = '') {
  localStorage.setItem(memberKey(PROFILE_KEY, member), JSON.stringify(value))
}

export function saveDiagnoses(value: Diagnosis[], member = '') {
  localStorage.setItem(memberKey(DIAGNOSES_KEY, member), JSON.stringify(value))
}

export function saveTheme(value: ThemeMode) {
  localStorage.setItem(THEME_KEY, JSON.stringify(value))
}

function memberKey(key: string, member: string) {
  return member ? key + ':' + member : key
}

