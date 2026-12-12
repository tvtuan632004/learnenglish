import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Check, Play, RefreshCw, X } from 'lucide-react'
import {
  answerVocab, completeVocabSession, createVocabSession, getVocabRecommendations, getVocabSession, getVocabTopics, useLoaded,
  type VocabAnswer, type VocabExercise, type VocabFeedback, type VocabItem, type VocabRecommendation, type VocabSession,
} from './api'
import { LoadMessage } from './LessonParts'
import { SectionHeading } from './ui'
import { ListenButton, VocabCrumbs, WordRows } from './VocabParts'
import { exerciseLabels, kindLabels, sessionUrl, speak, useEnglishVoice, wordUrl } from './vocab'

type Mode = 'practice' | 'assessment'
const kinds = ['recommended', 'topic', 'mixed', 'new', 'review', 'daily', 'weekly'] as const
const allExercises: VocabExercise[] = ['flashcard', 'en_vi', 'vi_en', 'typing', 'recognition', 'matching', 'listening']
const practiceOnly = new Set<VocabExercise>(['flashcard', 'listening'])
const defaults: Record<Mode, VocabExercise[]> = { practice: ['flashcard', 'en_vi', 'typing'], assessment: ['en_vi', 'vi_en', 'typing'] }

// --- setup --------------------------------------------------------------------------------------

export function VocabStudyPage({ csrf }: { csrf: string }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const entries = params.get('entries') ?? ''
  const [kind, setKind] = useState(entries ? 'custom' : params.get('kind') ?? 'recommended')
  const [topics, setTopics] = useState<string[]>((params.get('topics') ?? '').split(',').filter(Boolean))
  const [size, setSize] = useState(Math.min(200, Math.max(1, Number(params.get('size')) || 10)))
  const [ratio, setRatio] = useState(50)
  const status = params.get('status') ?? 'all'
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'assessment' ? 'assessment' : 'practice')
  const [exercises, setExercises] = useState<VocabExercise[]>(defaults[mode])
  const [seed, setSeed] = useState('')
  const [words, setWords] = useState<VocabRecommendation[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [load, setLoad] = useState<'loading' | 'ready' | 'error'>('loading')
  const [available, setAvailable] = useState(0)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const voice = useEnglishVoice()
  const [topicList] = useLoaded(getVocabTopics)
  const needsTopic = kind === 'topic' && topics.length === 0

  const query = useMemo(() => new URLSearchParams({
    kind, size: String(size), new_ratio: String(ratio / 100), seed,
    ...(topics.length && kind !== 'custom' ? { topics: topics.join(',') } : {}),
    ...(kind === 'custom' ? { entries } : {}), ...(kind === 'review' && status !== 'all' ? { status } : {}),
  }), [kind, size, ratio, seed, topics, entries, status])
  useEffect(() => {
    if (needsTopic) return
    let active = true
    setLoad('loading')
    getVocabRecommendations(query).then(data => {
      if (!active) return
      setWords(data.items); setAvailable(data.available); setRemoved([]); setLoad('ready')
    }).catch(() => { if (active) setLoad('error') })
    return () => { active = false }
  }, [query, needsTopic])

  const allowed = (exercise: VocabExercise) => !(mode === 'assessment' && practiceOnly.has(exercise)) && !(exercise === 'listening' && !voice)
  const chosen = exercises.filter(allowed)
  const changeMode = (next: Mode) => { setMode(next); setExercises(defaults[next]) }
  const replace = async (index: number) => {
    const exclude = [...words.map(word => word.id), ...removed].join(',')
    const next = new URLSearchParams(query)
    next.set('size', '1'); next.set('exclude', exclude)
    try {
      const data = await getVocabRecommendations(next)
      if (data.items[0]) { setRemoved([...removed, words[index].id]); setWords(words.map((word, position) => position === index ? data.items[0] : word)) }
    } catch { setFailed(true) }
  }
  const start = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true); setFailed(false)
    try {
      const session = await createVocabSession({ kind, mode, entry_ids: words.map(word => word.id), exercises: chosen }, csrf)
      navigate(sessionUrl(session.id))
    } catch { setFailed(true); setBusy(false) }
  }
  return <form onSubmit={start}>
    <VocabCrumbs items={[{ label: 'Chuẩn bị phiên học' }]} />
    <SectionHeading eyebrow="FLEXIBLE LEARNING" title="Chuẩn bị phiên học" detail="Chọn cách học, số từ và dạng bài. Có thể bỏ hoặc đổi bất kỳ từ nào trước khi bắt đầu." />
    <fieldset className="vocab-fieldset"><legend>Cách chọn từ</legend><div className="vocab-choice-row">
      {entries && <label className={kind === 'custom' ? 'selected' : ''}><input type="radio" name="kind" checked={kind === 'custom'} onChange={() => setKind('custom')} /> {kindLabels.custom}</label>}
      {kinds.map(value => <label key={value} className={kind === value ? 'selected' : ''}>
        <input type="radio" name="kind" checked={kind === value} onChange={() => { setKind(value); if (value === 'daily' || value === 'weekly') changeMode('assessment') }} /> {kindLabels[value]}
      </label>)}
    </div></fieldset>
    {kind !== 'custom' && kind !== 'daily' && kind !== 'weekly' && topicList.kind === 'ready' && <fieldset className="vocab-fieldset">
      <legend>Chủ đề {kind === 'topic' ? '(chọn ít nhất một)' : '(tùy chọn, ưu tiên khi đề xuất)'}</legend>
      <div className="vocab-topic-checks">{topicList.data.map(topic => <label key={topic.id}>
        <input type="checkbox" checked={topics.includes(topic.id)} onChange={event => setTopics(event.target.checked ? [...topics, topic.id] : topics.filter(id => id !== topic.id))} /> {topic.english}
      </label>)}</div>
    </fieldset>}
    <div className="vocab-toolbar">
      {kind !== 'custom' && <label>Số từ <input type="number" min={1} max={200} value={size} onChange={event => setSize(Math.min(200, Math.max(1, Number(event.target.value) || 1)))} /></label>}
      {kind === 'mixed' && <label>Tỷ lệ từ mới: {ratio}% <input type="range" min={0} max={100} step={10} value={ratio} onChange={event => setRatio(Number(event.target.value))} /></label>}
    </div>
    <fieldset className="vocab-fieldset"><legend>Hình thức</legend><div className="vocab-choice-row">
      <label className={mode === 'practice' ? 'selected' : ''}><input type="radio" name="mode" checked={mode === 'practice'} onChange={() => changeMode('practice')} /> Luyện tập · phản hồi ngay, được thử lại</label>
      <label className={mode === 'assessment' ? 'selected' : ''}><input type="radio" name="mode" checked={mode === 'assessment'} onChange={() => changeMode('assessment')} /> Kiểm tra · chỉ xem đáp án sau khi nộp</label>
    </div></fieldset>
    <fieldset className="vocab-fieldset"><legend>Dạng bài</legend><div className="vocab-topic-checks">
      {allExercises.map(exercise => <label key={exercise} className={allowed(exercise) ? '' : 'disabled'}>
        <input type="checkbox" disabled={!allowed(exercise)} checked={allowed(exercise) && exercises.includes(exercise)} onChange={event => setExercises(event.target.checked ? [...exercises, exercise] : exercises.filter(item => item !== exercise))} />
        {' '}{exerciseLabels[exercise]}{exercise === 'listening' && !voice ? ' (trình duyệt không có giọng đọc tiếng Anh)' : mode === 'assessment' && practiceOnly.has(exercise) ? ' (chỉ dùng khi luyện tập)' : ''}
      </label>)}
      <label className="disabled"><input type="checkbox" disabled /> Điền vào chỗ trống (cần câu ví dụ đã kiểm định — chưa có trong dữ liệu)</label>
    </div></fieldset>
    <h2 className="vocab-subheading">Danh sách từ ({words.length}{kind !== 'custom' ? ` / ${available} phù hợp` : ''})</h2>
    {needsTopic && <p role="status">Chọn ít nhất một chủ đề để xem đề xuất.</p>}
    {!needsTopic && load === 'loading' && <div className="message-panel" role="status"><span className="loading-dot" />Đang chọn từ…</div>}
    {!needsTopic && load === 'error' && <div className="message-panel" role="alert">Không tải được danh sách từ.</div>}
    {!needsTopic && load === 'ready' && (words.length ? <WordRows words={words} actions={(word, index) => <span className="vocab-row-actions">
      {kind !== 'custom' && <button type="button" className="text-button" onClick={() => replace(index)} aria-label={`Đổi ${word.english} bằng từ khác`}>Đổi</button>}
      <button type="button" className="text-button" onClick={() => { setRemoved([...removed, word.id]); setWords(words.filter(item => item.id !== word.id)) }} aria-label={`Bỏ ${word.english}`}>Bỏ</button>
    </span>} /> : <p>Chưa có từ phù hợp với lựa chọn này.</p>)}
    <div className="vocab-actions">
      <button className="primary-button" disabled={busy || !words.length || !chosen.length}>{busy ? 'Đang tạo phiên…' : `Bắt đầu ${mode === 'assessment' ? 'kiểm tra' : 'học'} ${words.length} từ`}</button>
      {kind !== 'custom' && <button type="button" className="text-button" onClick={() => setSeed(String(Date.now()))}><RefreshCw size={15} /> Làm mới đề xuất</button>}
    </div>
    {!chosen.length && <p className="practice-error">Chọn ít nhất một dạng bài phù hợp.</p>}
    {failed && <p className="practice-error" role="alert">Không tạo được phiên học. Thử lại.</p>}
  </form>
}

// --- session ------------------------------------------------------------------------------------

export function VocabSessionPage({ csrf }: { csrf: string }) {
  const { sessionId = '' } = useParams()
  const load = useCallback(() => getVocabSession(sessionId), [sessionId])
  const [state, retry] = useLoaded(load)
  if (state.kind !== 'ready') return <LoadMessage state={state} retry={retry} missing="Không tìm thấy phiên học." back="/vocabulary" />
  return <SessionPlayer key={state.data.id} initial={state.data} csrf={csrf} />
}

function SessionPlayer({ initial, csrf }: { initial: VocabSession; csrf: string }) {
  const [session, setSession] = useState(initial)
  const open = initial.items.findIndex(item => !item.result && !item.response)
  const [index, setIndex] = useState(open === -1 ? Math.max(0, initial.items.length - 1) : open)
  const [feedback, setFeedback] = useState<VocabFeedback | null>(null)
  const [retries, setRetries] = useState(0)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  if (session.completed_at) return <SessionSummary session={session} csrf={csrf} />
  const item = session.items[index]
  const last = index === session.items.length - 1
  const assessment = session.mode === 'assessment'
  const answered = session.items.filter(entry => entry.result || entry.response).length
  const go = (next: number) => { setFeedback(null); setIndex(Math.min(next, session.items.length - 1)) }
  const submit = async (answer: VocabAnswer | null) => {
    setBusy(true); setFailed(false)
    try {
      const result = await answerVocab(session.id, index, answer, csrf)
      const items = [...session.items]
      if (answer && assessment) items[index] = { ...item, response: answer }
      if (answer && !assessment) {
        const graded = { correct: Boolean(result.correct), entries: result.entries ?? [], expected: result.expected ?? [] }
        items[index] = { ...item, result: item.result ? { ...item.result, tries: (item.result.tries ?? 1) + 1 } : { ...graded, tries: 1 } }
        if (item.type !== 'flashcard') setFeedback(graded)
      }
      setSession({ ...session, items, position: Math.max(session.position, index + 1) })
      if (!answer || assessment || item.type === 'flashcard') { if (!last) go(index + 1) }
    } catch { setFailed(true) } finally { setBusy(false) }
  }
  const finish = async () => {
    if (assessment && answered < session.items.length && !window.confirm(`Còn ${session.items.length - answered} câu chưa trả lời. Nộp bài?`)) return
    setBusy(true); setFailed(false)
    try { setSession(await completeVocabSession(session.id, csrf)) } catch { setFailed(true) } finally { setBusy(false) }
  }
  return <>
    <VocabCrumbs items={[{ label: `${kindLabels[session.kind] ?? session.kind} · ${assessment ? 'Kiểm tra' : 'Luyện tập'}` }]} />
    <div className="vocab-session-head">
      <p className="eyebrow">CÂU {index + 1} / {session.items.length} · {exerciseLabels[item.type].toUpperCase()}</p>
      <progress max={session.items.length} value={answered} aria-label={`Đã trả lời ${answered}/${session.items.length} câu`} />
    </div>
    {assessment && <nav className="vocab-question-nav" aria-label="Chọn câu">{session.items.map((entry, position) => <button type="button" key={position}
      className={`${position === index ? 'current' : ''} ${entry.response ? 'answered' : ''}`} onClick={() => go(position)} aria-label={`Câu ${position + 1}${entry.response ? ', đã trả lời' : ''}`}>{position + 1}</button>)}</nav>}
    <Question key={`${index}-${retries}`} item={item} assessment={assessment} busy={busy} locked={Boolean(feedback)} onSubmit={submit} />
    {feedback && <Feedback feedback={feedback} item={item} />}
    {failed && <p className="practice-error" role="alert">Không lưu được. Kiểm tra kết nối rồi thử lại.</p>}
    <div className="vocab-actions">
      {feedback && !feedback.correct && <button type="button" className="outline-button" onClick={() => { setFeedback(null); setRetries(retries + 1) }}>Thử lại</button>}
      {feedback && !last && <button type="button" className="primary-button" onClick={() => go(index + 1)}>Câu tiếp</button>}
      {!feedback && !item.result && !item.response && !last && <button type="button" className="text-button" disabled={busy} onClick={() => submit(null)}>Bỏ qua</button>}
      {!feedback && (item.result || item.response) && !last && <button type="button" className="text-button" onClick={() => go(index + 1)}>Câu tiếp</button>}
      {(last || assessment) && <button type="button" className={last ? 'primary-button' : 'outline-button'} disabled={busy} onClick={finish}>{assessment ? 'Nộp bài' : 'Hoàn thành phiên'}</button>}
    </div>
    <p className="quiet-text">Tiến độ được lưu sau mỗi câu; tải lại trang vẫn tiếp tục được.</p>
  </>
}

function Question({ item, assessment, busy, locked, onSubmit }: { item: VocabItem; assessment: boolean; busy: boolean; locked: boolean; onSubmit: (answer: VocabAnswer) => void }) {
  const [option, setOption] = useState(item.response?.option ?? '')
  const [text, setText] = useState(item.response?.text ?? '')
  const [pairs, setPairs] = useState<Record<string, string>>(item.response?.pairs ?? {})
  const [flipped, setFlipped] = useState(false)
  const [hint, setHint] = useState(false)
  const voice = useEnglishVoice()
  const disabled = busy || locked
  const label = assessment ? 'Lưu câu trả lời' : 'Kiểm tra'
  if (item.type === 'flashcard') return <div className="vocab-flashcard">
    <h1 lang="en">{item.prompt}</h1><p className="pronunciation">{item.ipa} <ListenButton text={item.prompt ?? ''} /></p>
    {flipped ? <>
      <p className="vocab-meaning">{item.back}</p>
      <div className="vocab-actions"><button type="button" className="outline-button" disabled={disabled} onClick={() => onSubmit({ recalled: false })}>Chưa nhớ</button>
        <button type="button" className="primary-button" disabled={disabled} onClick={() => onSubmit({ recalled: true })}>Đã nhớ</button></div>
    </> : <button type="button" className="primary-button" onClick={() => setFlipped(true)}>Lật thẻ · xem nghĩa</button>}
  </div>
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (item.type === 'typing') onSubmit({ text })
    else if (item.type === 'matching') onSubmit({ pairs })
    else onSubmit({ option })
  }
  const ready = item.type === 'typing' ? text.trim().length > 0 : item.type === 'matching' ? (item.left ?? []).every(entry => pairs[entry.id]) : Boolean(option)
  return <form className="practice-card vocab-question" onSubmit={submit}>
    {item.type === 'en_vi' && <><p className="practice-prompt">Chọn nghĩa tiếng Việt đúng:</p><h2 lang="en">{item.prompt}</h2><p className="pronunciation">{item.ipa} <ListenButton text={item.prompt ?? ''} /></p></>}
    {item.type === 'vi_en' && <><p className="practice-prompt">Chọn từ tiếng Anh có nghĩa:</p><h2>{item.prompt}</h2></>}
    {item.type === 'recognition' && <><p className="practice-prompt">Từ nào có phiên âm này?</p><h2 className="vocab-ipa-prompt">{item.prompt}</h2></>}
    {item.type === 'listening' && <><p className="practice-prompt">Nghe rồi chọn từ bạn nghe được:</p>
      <button type="button" className="outline-button" disabled={!voice} onClick={() => voice && speak(item.speak ?? '', voice)}><Play size={16} /> Phát âm thanh</button></>}
    {item.type === 'typing' && <><p className="practice-prompt">Gõ từ hoặc cụm từ tiếng Anh có nghĩa:</p><h2>{item.prompt}</h2>
      <input className="practice-input" value={text} disabled={disabled} onChange={event => setText(event.target.value)} aria-label="Từ tiếng Anh" autoComplete="off" spellCheck={false} maxLength={200} />
      {!hint ? <button type="button" className="text-button" onClick={() => setHint(true)}>Gợi ý</button> : <p className="quiet-text">Bắt đầu bằng “{item.first_letter}”.</p>}</>}
    {item.type === 'matching' && <><p className="practice-prompt">Nối mỗi từ với nghĩa đúng:</p><div className="vocab-matching">{(item.left ?? []).map(entry => <label key={entry.id}>
      <span lang="en">{entry.text}</span>
      <select value={pairs[entry.id] ?? ''} disabled={disabled} onChange={event => setPairs({ ...pairs, [entry.id]: event.target.value })}>
        <option value="">Chọn nghĩa…</option>{(item.options ?? []).map(choice => <option key={choice.id} value={choice.id}>{choice.text}</option>)}
      </select>
    </label>)}</div></>}
    {['en_vi', 'vi_en', 'recognition', 'listening'].includes(item.type) && <div className="practice-options vocab-options" role="radiogroup" aria-label="Lựa chọn">
      {(item.options ?? []).map(choice => <label key={choice.id} className={option === choice.id ? 'selected' : ''}>
        <input type="radio" name="vocab-option" value={choice.id} checked={option === choice.id} disabled={disabled} onChange={() => setOption(choice.id)} />
        <span lang={item.type === 'en_vi' ? 'vi' : 'en'}>{choice.text}</span>
      </label>)}
    </div>}
    {!locked && <button className="primary-button" disabled={disabled || !ready}>{busy ? 'Đang lưu…' : label}</button>}
  </form>
}

function Feedback({ feedback, item }: { feedback: VocabFeedback; item: VocabItem }) {
  return <div className={`practice-feedback ${feedback.correct ? 'good' : 'retry'}`} role="status">
    <strong>{feedback.correct ? <><Check size={16} /> Chính xác</> : <><X size={16} /> Chưa đúng</>}</strong>
    {feedback.expected.map(word => <p key={word.id}>
      {item.type === 'matching' && (feedback.entries.find(entry => entry.id === word.id)?.correct ? '✓ ' : '✗ ')}
      <Link to={wordUrl(word.id)} lang="en">{word.english}</Link> {word.ipa} — {word.vietnamese}
    </p>)}
  </div>
}

function answerText(item: VocabItem, answer: string): string {
  if (item.type === 'flashcard') return answer === 'recalled' ? 'Đã nhớ' : 'Chưa nhớ'
  if (item.type === 'typing') return answer || '—'
  return item.options?.find(option => option.id === answer)?.text ?? '—'
}

function SessionSummary({ session, csrf }: { session: VocabSession; csrf: string }) {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const summary = session.summary
  const wrongIds = [...new Set(summary?.wrong.map(word => word.id) ?? [])]
  const retry = async () => {
    setBusy(true); setFailed(false)
    try { navigate(sessionUrl((await createVocabSession({ kind: 'retry', mode: 'practice', entry_ids: wrongIds, exercises: ['flashcard', 'en_vi', 'typing'] }, csrf)).id)) }
    catch { setFailed(true); setBusy(false) }
  }
  const asWords = (summary?.wrong ?? []).map(word => ({ ...word, status: 'needs_review', stage: 0, attempts: null, correct: null, incorrect: null, last_correct: 0 as const,
    first_studied_at: null, last_studied_at: null, last_reviewed_at: null, next_review_at: null, bookmarked: false, topic_ids: [], learning_status: 'learning' as const,
    due: true, part_of_speech: null, difficulty: null }))
  return <>
    <VocabCrumbs items={[{ label: 'Kết quả phiên học' }]} />
    <SectionHeading eyebrow={`${kindLabels[session.kind] ?? session.kind} · ${session.mode === 'assessment' ? 'KIỂM TRA' : 'LUYỆN TẬP'}`.toUpperCase()}
      title={`${summary?.correct ?? 0} / ${summary?.total ?? 0} từ đúng`} detail={summary?.skipped.length ? `${summary.skipped.length} từ chưa trả lời (không tính là sai).` : 'Kết quả đã được lưu vào lịch sử học.'} />
    <div className="vocab-actions">
      {wrongIds.length > 0 && <button type="button" className="primary-button" disabled={busy} onClick={retry}>Ôn lại {wrongIds.length} từ sai</button>}
      <Link className="outline-button" to="/vocabulary/study">Phiên học mới</Link>
      <Link className="text-button" to="/vocabulary">Về Vocabulary</Link>
    </div>
    {failed && <p className="practice-error" role="alert">Không tạo được phiên ôn.</p>}
    {asWords.length > 0 && <><h2 className="vocab-subheading">Từ trả lời sai</h2><WordRows words={asWords} /></>}
    {session.mode === 'assessment' && <><h2 className="vocab-subheading">Chi tiết từng câu</h2><ol className="vocab-review-list">{session.items.map((item, position) => <li key={position}>
      <small>{exerciseLabels[item.type]}</small>
      {item.result ? item.result.entries.map(entry => {
        const expected = item.result?.expected.find(word => word.id === entry.id)
        return <p key={entry.id} className={entry.correct ? 'good' : 'retry'}>{entry.correct ? '✓' : '✗'} <strong lang="en">{expected?.english}</strong> — {expected?.vietnamese}
          {!entry.correct && <span> · Bạn trả lời: {answerText(item, entry.answer)}</span>}</p>
      }) : <p>Chưa trả lời.</p>}
    </li>)}</ol></>}
  </>
}
