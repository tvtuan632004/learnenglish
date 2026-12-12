import { useEffect, useState } from 'react'
import type { VocabExercise, VocabStatus } from './api'

export const statusLabels: Record<VocabStatus, string> = { new: 'Chưa học', learning: 'Đang học', reviewing: 'Đang ôn', mastered: 'Thành thạo' }

export const exerciseLabels: Record<VocabExercise, string> = {
  flashcard: 'Thẻ ghi nhớ (tự đánh giá)', en_vi: 'Anh → Việt (chọn nghĩa)', vi_en: 'Việt → Anh (chọn từ)',
  typing: 'Gõ từ tiếng Anh', recognition: 'Nhận diện từ qua phiên âm', matching: 'Nối từ với nghĩa', listening: 'Nghe và chọn từ',
}

export const kindLabels: Record<string, string> = {
  recommended: 'Theo đề xuất', topic: 'Theo chủ đề', custom: 'Tự chọn từ', review: 'Ôn tập', mixed: 'Kết hợp từ mới và từ ôn',
  new: 'Chỉ từ mới', daily: 'Kiểm tra trong ngày', weekly: 'Kiểm tra cuối tuần', retry: 'Ôn lại từ sai',
}

export const topicUrl = (id: string) => `/vocabulary/topic/${encodeURIComponent(id)}`
export const wordUrl = (id: string) => `/vocabulary/entry/${encodeURIComponent(id)}`
export const sessionUrl = (id: number) => `/vocabulary/session/${id}`
export const studyUrl = (params: Record<string, string>) => `/vocabulary/study?${new URLSearchParams(params)}`

/** Stored stamps are UTC "YYYY-MM-DD HH:MM:SS"; show them in the learner's local time. */
export function formatStamp(stamp: string | null, withTime = false): string {
  if (!stamp) return '—'
  const date = new Date(`${stamp.replace(' ', 'T')}Z`)
  return withTime ? date.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : date.toLocaleDateString('vi-VN')
}

export function formatDay(isoDate: string, weekday = false): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('vi-VN', weekday ? { weekday: 'short', day: '2-digit', month: '2-digit' } : undefined)
}

/** An English voice from the browser's built-in speech synthesis, if there is one (no paid service). */
export function useEnglishVoice(): SpeechSynthesisVoice | null {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null)
  useEffect(() => {
    if (!('speechSynthesis' in window)) return
    const pick = () => {
      const english = window.speechSynthesis.getVoices().filter(item => item.lang.toLowerCase().startsWith('en'))
      setVoice(english.find(item => item.localService) ?? english[0] ?? null)
    }
    pick()
    window.speechSynthesis.addEventListener('voiceschanged', pick)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', pick)
  }, [])
  return voice
}

export function speak(text: string, voice: SpeechSynthesisVoice) {
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.voice = voice
  utterance.lang = voice.lang
  utterance.rate = 0.9
  window.speechSynthesis.speak(utterance)
}
