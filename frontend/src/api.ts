import { useCallback, useEffect, useState } from 'react'

export type DemoContent = {
  label: string
  vocabulary: { word: string; meaning: string; partOfSpeech: string }[]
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

export type LessonSummary = { id: string; title: string; category: string; level_hint: string; prerequisite_id: string | null; objective: string }
export type Formula = { label: string | null; pattern: string | null; note_vi: string | null }
export type Vocabulary = { id: string; lemma: string; ipa: string; part_of_speech: string; meaning_vi: string; usage: string }
export type Example = { id: string; english: string; vietnamese: string; analysis_vi: string; pattern: string; context: string; vocabulary: Vocabulary[] }
export type Question = { id: string; type: string; prompt: string; options: { key: string; text: string }[]; level_version: string }
export type Lesson = LessonSummary & {
  label: string; overview: string; theory: string; formulas: Formula[]; comparison: string | null; mistakes: string | null; summary: string
  prerequisite: { id: string; title: string } | null; next: { id: string; title: string } | null
  examples: Example[]; questions: Question[]; tips: { id: string; title: string; body: string }[]
}
export type TopicSummary = { id: string; title_en: string; title_vi: string; origin: string; has_content: boolean; cefr?: string | null; entry_type?: string; formula_required?: boolean; formulas: number; examples: number; exercises: number; children: number; parent_id: string | null }
export type KnowledgeGroup = { id: string; code: string; title_en: string; title_vi: string; topics: TopicSummary[] }
export type KnowledgeDetail = Omit<TopicSummary, 'formulas' | 'examples'> & {
  status: string; content_vi: string; resolved_from: string | null; aliases: string[]
  category: { id: string; code: string; area: 'grammar' | 'tips'; title_en: string; title_vi: string }
  parent: TopicSummary | null; children: TopicSummary[]; previous: TopicSummary | null; next: TopicSummary | null
  prerequisites: TopicSummary[]
  patterns_vi: string | null; formula_note_vi: string | null
  formulas: { id: string; kind: string; pattern: string; explanation_vi?: string | null }[]
  examples: { id: string; english: string; vietnamese: string; origin: string | null; explanation_vi?: string | null }[]
  questions: { id: string; type: string; prompt: string; origin: string | null }[]
  review_notes: { id: string; note: string; status: string | null }[]
  sources: { id: string; name: string; url: string; scope: string | null; author: string | null; relation: 'source_topic' | 'source_context' }[]
}
export type PracticeResult = { matches_sample_answer: boolean; sample_answers: string[]; explanation_vi: string; note: string }
const base = import.meta.env.VITE_API_BASE_URL || ''

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${base}${path}`, { credentials: 'include', headers: { Accept: 'application/json' } })
  if (!response.ok) throw Object.assign(new Error(`${path} returned ${response.status}`), { status: response.status })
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
export const getKnowledge = (area: 'grammar' | 'tips') => getJson<{ status: string; total: number; groups: KnowledgeGroup[]; learning_path: TopicSummary[] }>(`/api/knowledge?area=${area}`)
export const getTopic = (id: string) => getJson<KnowledgeDetail>(`/api/knowledge/${encodeURIComponent(id)}`)
export const checkTopicPractice = (topicId: string, questionId: string, answer: string, csrf: string) =>
  postJson<PracticeResult>(`/api/knowledge/${encodeURIComponent(topicId)}/questions/${encodeURIComponent(questionId)}/check`, { answer }, csrf)
export const getLessons = () => getJson<{ label: string; items: LessonSummary[] }>('/api/demo/grammar').then(data => data.items)
export const getLesson = (id: string) => getJson<Lesson>(`/api/demo/grammar/${encodeURIComponent(id)}`)
export const checkPractice = (lessonId: string, questionId: string, answer: string, csrf: string) =>
  postJson<PracticeResult>(`/api/demo/grammar/${encodeURIComponent(lessonId)}/questions/${encodeURIComponent(questionId)}/check`, { answer }, csrf)

export async function loadFoundation(): Promise<{ health: Health; demo: DemoContent }> {
  const [health, demo] = await Promise.all([
    getJson<Health>('/api/health'),
    getJson<DemoContent>('/api/demo'),
  ])
  if (health.status !== 'ok' || demo.label !== 'Demo Content') throw new Error('Local service is not ready')
  return { health, demo }
}

export type Loaded<T> = { kind: 'loading' } | { kind: 'error'; status?: number } | { kind: 'ready'; data: T }

export function useLoaded<T>(load: () => Promise<T>): [Loaded<T>, () => void] {
  const [state, setState] = useState<Loaded<T>>({ kind: 'loading' })
  const run = useCallback(() => {
    setState({ kind: 'loading' })
    load().then(data => setState({ kind: 'ready', data })).catch((error: { status?: number }) => setState({ kind: 'error', status: error.status }))
  }, [load])
  useEffect(() => { run() }, [run])
  return [state, run]
}

export const splitTitle = (title: string) => { const [english, vietnamese] = title.split(' / '); return { english, vietnamese } }
export type VocabularyWord = {
  id: string; english: string; ipa: string; vietnamese: string; status: string
  attempts: number; mistakes: number; studied_at: string | null; bookmarked: boolean
  learning_status: 'new' | 'forgotten' | 'due' | 'studied'
}
export type VocabularyTopic = { id: string; english: string; vietnamese: string; total: number; studied: number; review: number }
export const getVocabularyTopics = () => getJson<VocabularyTopic[]>('/api/vocabulary/topics')
export const getVocabularyWords = (query: URLSearchParams) =>
  getJson<{ total: number; page: number; items: VocabularyWord[] }>(`/api/vocabulary/words?${query}`)
export const getVocabularyWord = (id: string) =>
  getJson<VocabularyWord & { topics: (VocabularyTopic & { source: string; source_line: number })[] }>(`/api/vocabulary/words/${encodeURIComponent(id)}`)
export const saveVocabularyAttempt = (id: string, recalled: boolean, csrf: string) =>
  postJson<void>(`/api/vocabulary/words/${encodeURIComponent(id)}/attempt`, { recalled }, csrf)
export const saveVocabularyBookmark = (id: string, saved: boolean, csrf: string) =>
  postJson<void>(`/api/vocabulary/words/${encodeURIComponent(id)}/bookmark`, { saved }, csrf)
export const getVocabularyHistory = () => getJson<{ week: string; attempts: number; words: number; mistakes: number }[]>('/api/vocabulary/history')
