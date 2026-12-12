import { Fragment, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Check, RotateCcw, X } from 'lucide-react'
import type { Loaded, PracticeResult } from './api'

export type PracticeItem = { id: string; type: string; prompt: string; options?: { key: string; text: string }[] }

/** Renders the manuscript's *emphasis* and `pattern` markers without accepting HTML. */
export function Inline({ text }: { text: string }) {
  return <>{text.split(/(`[^`]+`|\*[^*]+\*)/g).map((part, index) => part.startsWith('`') && part.endsWith('`') && part.length > 1
    ? <code key={index}>{part.slice(1, -1)}</code>
    : part.startsWith('*') && part.endsWith('*') && part.length > 1 ? <em key={index}>{part.slice(1, -1)}</em> : <Fragment key={index}>{part}</Fragment>)}</>
}

export function LoadMessage({ state, retry, missing, back = '/grammar' }: { state: Loaded<unknown>; retry: () => void; missing: string; back?: string }) {
  if (state.kind === 'loading') return <div className="message-panel" role="status"><span className="loading-dot" />Đang tải nội dung từ cơ sở dữ liệu…</div>
  if (state.kind === 'error' && state.status === 404) return <div className="message-panel" role="alert"><div><strong>{missing}</strong><p>Mục này không có trong thư viện.</p></div><Link className="text-button" to={back}>Về thư viện</Link></div>
  if (state.kind === 'error') return <div className="message-panel" role="alert"><div><strong>Không tải được bài học.</strong><p>Kiểm tra backend đã chạy và đã import dữ liệu, rồi thử lại.</p></div><button className="text-button" onClick={retry}><RotateCcw size={16} /> Retry</button></div>
  return null
}

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section id={id} className="lesson-section" aria-labelledby={`${id}-title`}><h2 id={`${id}-title`}>{title}</h2>{children}</section>
}

export function PracticeQuestion({ name, question, number, check, guided = false, onAnswerChange }: { name: string; question: PracticeItem; number: number; check: (answer: string) => Promise<PracticeResult>; guided?: boolean; onAnswerChange?: () => void }) {
  const [answer, setAnswer] = useState('')
  const [result, setResult] = useState<PracticeResult | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const changeAnswer = (value: string) => {
    setAnswer(value)
    setResult(null)
    onAnswerChange?.()
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!answer.trim()) return
    setBusy(true); setFailed(false)
    try { setResult(await check(answer)) } catch { setFailed(true) } finally { setBusy(false) }
  }
  const options = question.options ?? []
  const optionText = (key: string) => options.find(option => option.key === key)?.text
  const label = { 'multiple choice': 'Trắc nghiệm', 'fill blank': 'Điền vào chỗ trống', 'error correction': 'Sửa lỗi sai', tense_identification: 'Nhận diện thì' }[question.type] ?? question.type
  return <form className="practice-card" onSubmit={submit} aria-label={`Câu ${number}`}>
    <small>CÂU {number} · {label.toUpperCase()}</small>
    <p className="practice-prompt"><Inline text={question.prompt} /></p>
    {options.length > 0
      ? <div className="practice-options" role="radiogroup" aria-label={`Lựa chọn câu ${number}`}>{options.map(option => <label key={option.key} className={answer === option.key ? 'selected' : ''}>
        <input type="radio" name={name} value={option.key} checked={answer === option.key} disabled={busy} onChange={() => changeAnswer(option.key)} />
        <span>{option.key}.</span> {option.text}
      </label>)}</div>
      : <input className="practice-input" value={answer} readOnly={busy} onChange={event => changeAnswer(event.target.value)} aria-label={`Câu trả lời câu ${number}`} placeholder={{ 'error correction': 'Viết lại câu đúng…', tense_identification: 'Nhập tên thì bằng tiếng Anh…' }[question.type] ?? 'Nhập từ cần điền…'} maxLength={500} />}
    <button className={guided && result ? 'outline-button' : 'primary-button'} type="submit" disabled={busy || !answer.trim()}>{busy ? 'Đang kiểm tra…' : 'Kiểm tra'}</button>
    {failed && <p className="practice-error" role="alert">Không kiểm tra được câu trả lời. Thử lại sau.</p>}
    {result && <div className={`practice-feedback ${result.matches_sample_answer ? 'good' : 'retry'}`} role="status">
      <strong>{result.matches_sample_answer ? <><Check size={16} /> Khớp đáp án mẫu</> : <><X size={16} /> Chưa khớp đáp án mẫu</>}</strong>
      <p>Đáp án mẫu: {result.sample_answers.map(sample => optionText(sample) ? `${sample}. ${optionText(sample)}` : sample).join(' / ')}</p>
      <p><Inline text={result.explanation_vi} /></p>
    </div>}
  </form>
}
