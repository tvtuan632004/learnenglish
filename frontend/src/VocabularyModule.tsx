import { useCallback, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, BookOpen } from 'lucide-react'
import {
  getVocabularyHistory, getVocabularyTopics, getVocabularyWord, getVocabularyWords,
  saveVocabularyAttempt, saveVocabularyBookmark, useLoaded, type VocabularyWord,
} from './api'
import { LoadMessage } from './LessonParts'
import { SectionHeading } from './ui'

const statusLabels = { new: 'Chưa học', forgotten: 'Chưa nhớ', due: 'Đến hạn ôn', studied: 'Đã học' }
const recommendations = { new: 'Bạn chưa học từ này', forgotten: 'Lần trước bạn chưa nhớ', due: 'Đến hạn ôn lại', studied: 'Ôn lại từ đã học' }
const wordUrl = (id: string) => `/vocabulary/entry/${id}`
const topicUrl = (id: string) => `/vocabulary/category/${id}`

export function VocabularyModule({ isAdmin, csrf, view }: {
  isAdmin: boolean; csrf: string; view: 'overview' | 'catalog' | 'detail' | 'study' | 'history'
}) {
  const { topicId = '', entryId = '' } = useParams()
  if (!isAdmin) return <SectionHeading eyebrow="VOCABULARY" title="Vocabulary" detail="Nguồn từ vựng đang chờ kiểm duyệt. Bản xem trước dành cho Admin." />
  if (view === 'overview') return <Overview />
  return <>
    <nav className="kb-crumbs grammar-crumb" aria-label="Đường dẫn Vocabulary"><Link to="/vocabulary">Vocabulary</Link></nav>
    {view === 'catalog' && <Catalog key={topicId} topicId={topicId} />}
    {view === 'detail' && <WordDetail key={entryId} id={entryId} csrf={csrf} />}
    {view === 'study' && <StudySetup csrf={csrf} />}
    {view === 'history' && <History />}
  </>
}

function Overview() {
  const [state, retry] = useLoaded(getVocabularyTopics)
  return <>
    <SectionHeading eyebrow="YOUR WORD LIBRARY" title="Vocabulary" detail="Chọn chủ đề, học thẻ từ và ôn lại những từ bạn chưa nhớ." />
    <div className="lesson-pager">
      <Link to="/vocabulary/study" className="outline-button">Học theo đề xuất</Link>
      <Link to="/vocabulary/study?review=1" className="outline-button">Ôn tập</Link>
      <Link to="/vocabulary/library?filter=studied" className="outline-button">Từ của tôi</Link>
      <Link to="/vocabulary/history" className="outline-button">Lịch sử tuần</Link>
    </div>
    <LoadMessage state={state} retry={retry} missing="Không tìm thấy chủ đề." back="/vocabulary" />
    {state.kind === 'ready' && (state.data.length ? <>
      <p className="kb-summary"><span className="review-label">Cần kiểm duyệt</span> {state.data.length} chủ đề</p>
      <div className="grammar-card-grid">{state.data.map(topic => <Link className="grammar-category-card" key={topic.id} to={topicUrl(topic.id)}>
        <BookOpen size={22} aria-hidden="true" /><h2>{topic.vietnamese}</h2><span lang="en">{topic.english}</span>
        <strong>{topic.total} mục từ <ArrowRight size={16} /></strong>
        <small>{topic.studied} đã học · {topic.review} cần ôn</small>
      </Link>)}</div>
    </> : <p>Chưa có bộ từ vựng được nhập.</p>)}
  </>
}

function Catalog({ topicId }: { topicId: string }) {
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState(params.get('q') ?? '')
  const [selection, setSelection] = useState<VocabularyWord[]>([])
  const load = useCallback(() => {
    const query = new URLSearchParams(params)
    if (topicId) query.set('topic', topicId)
    return getVocabularyWords(query)
  }, [params, topicId])
  const [state, retry] = useLoaded(load)
  const [categories] = useLoaded(getVocabularyTopics)
  const category = categories.kind === 'ready' ? categories.data.find(topic => topic.id === topicId) : undefined
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    next.set(key, value)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }
  return <>
    <SectionHeading eyebrow={category?.english ?? 'VOCABULARY'} title={category?.vietnamese ?? 'Thư viện từ vựng'} />
    <form className="grammar-search" onSubmit={event => { event.preventDefault(); update('q', draft) }}>
      <label htmlFor="vocabulary-search">Tìm từ hoặc nghĩa</label>
      <input id="vocabulary-search" type="search" value={draft} onChange={event => setDraft(event.target.value)} />
      <button className="outline-button">Tìm kiếm</button>
    </form>
    <div className="vocab-filters">
      <label>Trạng thái <select value={params.get('filter') ?? 'all'} onChange={event => update('filter', event.target.value)}>
        <option value="all">Tất cả</option><option value="new">Chưa học</option><option value="studied">Đã học</option>
        <option value="review">Cần ôn</option><option value="bookmarked">Đã đánh dấu</option>
      </select></label>
      <label>Sắp xếp <select value={params.get('order') ?? 'alphabetical'} onChange={event => update('order', event.target.value)}>
        <option value="alphabetical">A–Z</option><option value="recommended">Theo đề xuất</option><option value="recent">Học gần đây</option>
      </select></label>
      {selection.length > 0 && <Link className="outline-button" to="/vocabulary/study" state={{ selection }}>Học {selection.length} từ đã chọn</Link>}
    </div>
    <LoadMessage state={state} retry={retry} missing="Không tìm thấy danh mục." back="/vocabulary" />
    {state.kind === 'ready' && <>
      <p role="status" className="kb-summary">{state.data.total} kết quả</p>
      <div className="grammar-card-grid">{state.data.items.map(word => <div className="grammar-category-card vocab-word-card" key={word.id}>
        <Link to={wordUrl(word.id)}><h2 lang="en">{word.english}</h2><p>{word.vietnamese}</p></Link>
        <label><input type="checkbox" checked={selection.some(item => item.id === word.id)} onChange={event => {
          setSelection(event.target.checked ? [...selection, word] : selection.filter(item => item.id !== word.id))
        }} /> Chọn học <span className="sr-only">{word.english}</span></label>
        <small>{statusLabels[word.learning_status]}</small>
      </div>)}</div>
      <div className="lesson-pager">
        <button className="outline-button" disabled={state.data.page === 1} onClick={() => update('page', String(state.data.page - 1))}>Trang trước</button>
        <span>Trang {state.data.page} / {Math.max(1, Math.ceil(state.data.total / 24))}</span>
        <button className="outline-button" disabled={state.data.page * 24 >= state.data.total} onClick={() => update('page', String(state.data.page + 1))}>Trang sau</button>
      </div>
    </>}
  </>
}

function WordDetail({ id, csrf }: { id: string; csrf: string }) {
  const load = useCallback(() => getVocabularyWord(id), [id])
  const [state, retry] = useLoaded(load)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  if (state.kind !== 'ready') return <LoadMessage state={state} retry={retry} missing="Không tìm thấy từ." back="/vocabulary" />
  const word = state.data
  async function toggle() {
    setBusy(true)
    setError(false)
    try { await saveVocabularyBookmark(id, !word.bookmarked, csrf); retry() }
    catch { setError(true) }
    finally { setBusy(false) }
  }
  return <article>
    <div className="kb-crumbs">{word.topics.map(topic => <Link key={topic.id} to={topicUrl(topic.id)}>{topic.vietnamese}</Link>)}</div>
    <SectionHeading eyebrow="TỪ VỰNG · CẦN KIỂM DUYỆT" title={word.english} />
    <p className="pronunciation">{word.ipa}</p>
    <div className="definition"><p lang="vi">{word.vietnamese}</p></div>
    <p>{statusLabels[word.learning_status]} · {word.attempts} lượt tự kiểm tra · {word.mistakes} lần chưa nhớ</p>
    <p className="quiet-note">Nguồn: {word.topics.map(topic => `${topic.source}, dòng ${topic.source_line}`).join(' · ')}</p>
    <button className="outline-button" disabled={busy} onClick={toggle}>{word.bookmarked ? 'Bỏ đánh dấu' : 'Đánh dấu từ'} </button>
    {error && <p role="alert">Chưa lưu được đánh dấu.</p>}
  </article>
}

function StudySetup({ csrf }: { csrf: string }) {
  const location = useLocation()
  const custom = (location.state?.selection ?? []) as VocabularyWord[]
  const [params] = useSearchParams()
  const initialFilter = params.get('review') === '1' ? 'review' : 'all'
  const [mode, setMode] = useState(initialFilter)
  const [topic, setTopic] = useState('')
  const [size, setSize] = useState(10)
  const [useCustom, setUseCustom] = useState(custom.length > 0)
  const [rotation, setRotation] = useState(1)
  const [session, setSession] = useState<VocabularyWord[] | null>(null)
  const [categories] = useLoaded(getVocabularyTopics)
  const load = useCallback(() => getVocabularyWords(new URLSearchParams({
    ...(topic ? { topic } : {}), filter: mode, order: 'recommended', limit: String(size), page: String(rotation),
  })), [topic, mode, size, rotation])
  const [state, retry] = useLoaded(load)
  if (session) return <Flashcards words={session} csrf={csrf} />
  const selected = useCustom ? custom : state.kind === 'ready' ? state.data.items : []
  return <>
    <SectionHeading eyebrow="VOCABULARY" title="Chuẩn bị phiên học" />
    <div className="vocab-filters">
      <label>Số từ <input type="number" min={1} max={200} value={size} onChange={event => { setSize(Math.min(200, Math.max(1, Number(event.target.value)))); setRotation(1) }} /></label>
      <label>Chủ đề <select value={topic} onChange={event => { setUseCustom(false); setTopic(event.target.value); setRotation(1) }}>
        <option value="">Mọi chủ đề</option>{categories.kind === 'ready' && categories.data.map(item => <option key={item.id} value={item.id}>{item.vietnamese}</option>)}
      </select></label>
      <label>Nguồn từ <select value={useCustom ? 'custom' : mode} onChange={event => {
        setUseCustom(event.target.value === 'custom'); if (event.target.value !== 'custom') setMode(event.target.value); setRotation(1)
      }}>
        <option value="all">Đề xuất · từ mới và từ ôn</option><option value="new">Chỉ từ mới</option><option value="review">Từ cần ôn</option>
        <option value="studied">Tất cả từ đã học</option>{custom.length > 0 && <option value="custom">Danh sách đã chọn</option>}
      </select></label>
    </div>
    <LoadMessage state={state} retry={retry} missing="Không tải được đề xuất." back="/vocabulary" />
    <ul className="kb-list">{selected.slice(0, size).map(word => <li className="kb-row" key={word.id}>
      <Link className="kb-title" to={wordUrl(word.id)}>{word.english}</Link><small>{recommendations[word.learning_status]}</small>
    </li>)}</ul>
    {!selected.length && state.kind === 'ready' && <p>Chưa có từ phù hợp.</p>}
    <div className="lesson-pager">
      {!useCustom && state.kind === 'ready' && state.data.total > size &&
        <button className="outline-button" onClick={() => setRotation(rotation * size < state.data.total ? rotation + 1 : 1)}>Đổi gợi ý</button>}
      <button className="primary-button" disabled={!selected.length} onClick={() => setSession(selected.slice(0, size))}>Bắt đầu học</button>
    </div>
  </>
}

function Flashcards({ words, csrf }: { words: VocabularyWord[]; csrf: string }) {
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const word = words[index]
  const next = () => { setIndex(index + 1); setRevealed(false); setError(false) }
  const record = async (recalled: boolean) => {
    setBusy(true)
    setError(false)
    try { await saveVocabularyAttempt(word.id, recalled, csrf); next() }
    catch { setError(true) }
    finally { setBusy(false) }
  }
  if (!word) return <><SectionHeading eyebrow="VOCABULARY" title="Đã hết thẻ trong phiên" /><Link className="outline-button" to="/vocabulary/history">Xem lịch sử học</Link></>
  return <>
    <SectionHeading eyebrow={`THẺ ${index + 1} / ${words.length}`} title={word.english} />
    <p className="pronunciation">{word.ipa}</p>
    {revealed ? <><div className="definition"><p lang="vi">{word.vietnamese}</p></div>
      <button className="outline-button" disabled={busy} onClick={() => record(false)}>Chưa nhớ</button>{' '}
      <button className="primary-button" disabled={busy} onClick={() => record(true)}>Đã nhớ</button>
    </> : <button className="primary-button" onClick={() => setRevealed(true)}>Xem nghĩa</button>}
    <div><button className="back-link" disabled={busy} onClick={next}>Bỏ qua từ này</button></div>
    {error && <p role="alert">Không lưu được lượt học. Thử lại.</p>}
  </>
}

function History() {
  const [state, retry] = useLoaded(getVocabularyHistory)
  return <><SectionHeading eyebrow="VOCABULARY" title="Lịch sử tuần" detail="Số từ riêng biệt và số lượt tự kiểm tra theo tuần UTC." />
    <LoadMessage state={state} retry={retry} missing="Không tải được lịch sử." back="/vocabulary" />
    {state.kind === 'ready' && (state.data.length ? <ul className="kb-list">{state.data.map(row => <li className="kb-row" key={row.week}>
      <strong>{row.week}</strong><span>{row.words} từ · {row.attempts} lượt · {row.mistakes} lần chưa nhớ</span>
    </li>)}</ul> : <p>Chưa có lượt học nào.</p>)}
    <Link className="outline-button" to="/vocabulary/library?filter=review">Từ cần ôn</Link>
  </>
}
