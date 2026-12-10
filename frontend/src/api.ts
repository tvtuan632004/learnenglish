export type DemoContent = {
  label: string
  grammar: { title: string; category: string; minutes: number }[]
  vocabulary: { word: string; meaning: string; partOfSpeech: string }[]
  tip: { title: string; text: string }
}

export type Health = { status: 'ok' | 'degraded'; database: string; migration: string }
const base = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${base}${path}`, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`${path} returned ${response.status}`)
  return response.json() as Promise<T>
}

export async function loadFoundation(): Promise<{ health: Health; demo: DemoContent }> {
  const [health, demo] = await Promise.all([
    getJson<Health>('/api/health'),
    getJson<DemoContent>('/api/demo'),
  ])
  if (health.status !== 'ok' || demo.label !== 'Demo Content') throw new Error('Local service is not ready')
  return { health, demo }
}
