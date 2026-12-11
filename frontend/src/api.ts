export type DemoContent = {
  label: string
  grammar: { title: string; category: string; minutes: number }[]
  vocabulary: { word: string; meaning: string; partOfSpeech: string }[]
  tip: { title: string; text: string }
}

export type Health = { status: 'ok' | 'degraded'; database: string; migration: string }
export type Account = { id: number; username: string; role: 'admin' | 'learner' }
export type AuthState = { user: Account; csrf_token: string }
export type StorageStatus = {
  database_path: string; media_path: string; backup_path: string
  database_available: boolean; backup_available: boolean
  automatic_due: boolean; last_automatic: string | null
}
export type BackupItem = { id: string; kind: string; created_at: string; size: number; revision: string }
const base = import.meta.env.VITE_API_BASE_URL || ''

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${base}${path}`, { credentials: 'include', headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`${path} returned ${response.status}`)
  return response.json() as Promise<T>
}

async function postJson<T>(path: string, body: unknown, csrf?: string): Promise<T> {
  const response = await fetch(`${base}${path}`, {
    method: 'POST', credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-Token': csrf } : {}) },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`Request failed (${response.status})`)
  return response.status === 204 ? undefined as T : response.json() as Promise<T>
}

export const getAccount = () => getJson<AuthState>('/api/auth/me')
export const signIn = (username: string, password: string) => postJson<AuthState>('/api/auth/login', { username, password })
export const signOut = (csrf: string) => postJson<void>('/api/auth/logout', {}, csrf)
export const createLearner = (username: string, password: string, csrf: string) => postJson<Account>('/api/admin/users', { username, password }, csrf)
export const getStorage = () => getJson<StorageStatus>('/api/admin/storage')
export const getBackups = () => getJson<{ items: BackupItem[] }>('/api/admin/backups')
export const createManualBackup = (csrf: string) => postJson<BackupItem>('/api/admin/backups', {}, csrf)

export async function loadFoundation(): Promise<{ health: Health; demo: DemoContent }> {
  const [health, demo] = await Promise.all([
    getJson<Health>('/api/health'),
    getJson<DemoContent>('/api/demo'),
  ])
  if (health.status !== 'ok' || demo.label !== 'Demo Content') throw new Error('Local service is not ready')
  return { health, demo }
}
