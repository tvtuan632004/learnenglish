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
// Vocabulary (needs_review catalog from vocab.txt; learning records are per account)
export type VocabStatus = 'new' | 'learning' | 'reviewing' | 'mastered'
export type VocabWord = {
  id: string; english: string; ipa: string; vietnamese: string; status: string
  stage: number | null; attempts: number | null; correct: number | null; incorrect: number | null; last_correct: 0 | 1 | null
  first_studied_at: string | null; last_studied_at: string | null; last_reviewed_at: string | null; next_review_at: string | null
  bookmarked: boolean; topic_ids: string[]; learning_status: VocabStatus; due: boolean
  part_of_speech: string | null; difficulty: string | null
}
export type VocabRecommendation = VocabWord & { reasons: string[] }
export type VocabTopic = { id: string; english: string; vietnamese: string; ordinal: number; total: number; studied: number; review: number; mastered: number }
export type VocabExpected = { id: string; english: string; ipa: string; vietnamese: string }
export type VocabDetail = VocabWord & {
  details: Record<string, unknown>; meanings: string[]
  topics: { id: string; english: string; vietnamese: string; source: string; source_line: number }[]
  other_meanings: VocabWord[]; related: VocabWord[]; grammar: { id: string; title_en: string; title_vi: string }[]
  history: { created_at: string; exercise: string; mode: string; correct: 0 | 1; answer: string }[]
}
export type VocabExercise = 'flashcard' | 'en_vi' | 'vi_en' | 'typing' | 'recognition' | 'matching' | 'listening'
export type VocabOption = { id: string; text: string }
export type VocabAnswer = { option?: string; text?: string; pairs?: Record<string, string>; recalled?: boolean }
export type VocabFeedback = { correct: boolean; entries: { id: string; correct: boolean; answer: string }[]; expected: VocabExpected[] }
export type VocabItem = {
  type: VocabExercise; entries: string[]; prompt?: string; ipa?: string; back?: string; first_letter?: string; speak?: string
  options?: VocabOption[]; left?: VocabOption[]; response?: VocabAnswer; result?: VocabFeedback & { tries?: number }
}
export type VocabSession = {
  id: number; kind: string; mode: 'practice' | 'assessment'; position: number; created_at: string; completed_at: string | null
  answered: number; items: VocabItem[]
  summary: null | { correct: number; total: number; wrong: VocabExpected[]; skipped: string[] }
}
export type VocabSessionSummary = { id: number; kind: string; mode: 'practice' | 'assessment'; created_at: string; completed_at: string | null; correct: number | null; total: number; questions: number; answered: number }
export type VocabWeek = {
  start: string; end: string; goal: number | null; topics: { id: string; english: string; vietnamese: string }[]
  new_words: number; remembered: number; not_remembered: number; attempts: number; words: number; correct: number
  assessments: { id: number; kind: string; correct: number; total: number; completed_at: string }[]
  days: { date: string; attempts: number }[]
}
export type VocabRules = { review_intervals_days: number[]; mastery_stage: number; approved: boolean; note: string }
export type VocabCounts = Record<'total' | 'studied' | 'learning' | 'reviewing' | 'mastered' | 'due' | 'forgotten' | 'mistakes' | 'stale' | 'bookmarked', number>
export type VocabOverview = { counts: VocabCounts; topics: number; open_sessions: VocabSessionSummary[]; week: VocabWeek; rules: VocabRules }
export type VocabPage = { total: number; page: number; limit: number; items: VocabWord[]; facets: { part_of_speech: string[]; difficulty: string[] } }

const vocab = '/api/vocabulary'
export const getVocabOverview = () => getJson<VocabOverview>(`${vocab}/overview`)
export const getVocabTopics = () => getJson<VocabTopic[]>(`${vocab}/topics`)
export const getVocabWords = (query: URLSearchParams) => getJson<VocabPage>(`${vocab}/words?${query}`)
export const getVocabWord = (id: string) => getJson<VocabDetail>(`${vocab}/words/${encodeURIComponent(id)}`)
export const saveVocabBookmark = (id: string, saved: boolean, csrf: string) => postJson<void>(`${vocab}/words/${encodeURIComponent(id)}/bookmark`, { saved }, csrf)
export const getVocabRecommendations = (query: URLSearchParams) => getJson<{ kind: string; available: number; items: VocabRecommendation[] }>(`${vocab}/recommendations?${query}`)
export const createVocabSession = (body: { kind: string; mode: 'practice' | 'assessment'; entry_ids: string[]; exercises: VocabExercise[] }, csrf: string) => postJson<VocabSession>(`${vocab}/sessions`, body, csrf)
export const getVocabSessions = (state: 'open' | 'done') => getJson<VocabSessionSummary[]>(`${vocab}/sessions?state=${state}`)
export const getVocabSession = (id: string) => getJson<VocabSession>(`${vocab}/sessions/${encodeURIComponent(id)}`)
export const answerVocab = (id: number, index: number, answer: VocabAnswer | null, csrf: string) =>
  postJson<Partial<VocabFeedback> & { saved?: boolean; first_try?: boolean; first_try_correct?: boolean }>(`${vocab}/sessions/${id}/answer`, { index, answer }, csrf)
export const completeVocabSession = (id: number, csrf: string) => postJson<VocabSession>(`${vocab}/sessions/${id}/complete`, {}, csrf)
export const getVocabWeek = () => getJson<{ current: VocabWeek & { saved: boolean }; history: VocabWeek[] }>(`${vocab}/week`)
export const saveVocabWeek = (goal: number | null, topicIds: string[], csrf: string) => postJson<{ current: VocabWeek & { saved: boolean }; history: VocabWeek[] }>(`${vocab}/week`, { goal, topic_ids: topicIds }, csrf)
export const getVocabWeekDetail = (start: string) => getJson<VocabWeek & { words: VocabWord[] }>(`${vocab}/weeks/${encodeURIComponent(start)}`)
