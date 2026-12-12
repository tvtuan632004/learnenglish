import { useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CircleHelp, Lightbulb } from 'lucide-react'
import { checkPractice, getLesson, getLessons, splitTitle, useLoaded, type LessonSummary } from './api'
import { Inline, LoadMessage, PracticeQuestion, Section } from './LessonParts'
import { KnowledgeLibrary } from './KnowledgePages'
import { DemoLabel, SectionHeading } from './ui'

export function GrammarPage({ isAdmin, demoOnly = false }: { isAdmin: boolean; demoOnly?: boolean }) {
  if (demoOnly) return <><Link to="/grammar" className="back-link">← Về Grammar</Link><DemoGrammarLibrary /></>
  return <><SectionHeading eyebrow="THE LIBRARY · THƯ VIỆN" title="Grammar, made clearer." detail="Chọn một nhóm để khám phá các chủ điểm ngữ pháp." />
    <KnowledgeLibrary area="grammar" isAdmin={isAdmin} />
    {isAdmin ? <Link to="/grammar/demo" className="inline-link">Bài học mẫu <ArrowRight size={16} /></Link> : <DemoGrammarLibrary />}
  </>
}

function DemoGrammarLibrary() {
  const [state, retry] = useLoaded(getLessons)
  return <><div className="content-heading kb-heading"><span>Bài học mẫu đầy đủ</span><DemoLabel /></div>
    <LoadMessage state={state} retry={retry} missing="Không tìm thấy thư viện." />
    {state.kind === 'ready' && (state.data.length === 0
      ? <div className="message-panel"><div><strong>Chưa có bài học.</strong><p>Chạy lệnh import dữ liệu demo để thêm bài vào cơ sở dữ liệu.</p></div></div>
      : <div className="library-list">{state.data.map((lesson, index) => <LibraryRow key={lesson.id} lesson={lesson} index={index} lessons={state.data} />)}</div>)}
    <div className="quiet-note"><CircleHelp size={18} /><p>Bốn bài mẫu là dữ liệu demo đã được Product Owner duyệt để thử nghiệm. Chưa khóa bài vì quy tắc hoàn thành chưa được duyệt.</p></div></>
}

function LibraryRow({ lesson, index, lessons }: { lesson: LessonSummary; index: number; lessons: LessonSummary[] }) {
  const { english, vietnamese } = splitTitle(lesson.title)
  const before = lessons.find(item => item.id === lesson.prerequisite_id)
  return <Link to={`/grammar/${lesson.id}`} className="library-row">
    <span className="list-number">{String(index + 1).padStart(2, '0')}</span>
    <span><small>{lesson.level_hint.toUpperCase()}{before ? ` · HỌC SAU ${splitTitle(before.title).english.toUpperCase()}` : ' · BẮT ĐẦU TẠI ĐÂY'}</small><strong>{english}</strong><em className="library-vi">{vietnamese}</em></span>
    <ArrowRight size={18} />
  </Link>
}

const sections = [
  ['overview', 'Overview · Tổng quan'], ['theory', 'Theory · Lý thuyết'], ['formulas', 'Formulas · Công thức'], ['examples', 'Examples · Ví dụ'],
  ['comparison', 'Comparison · So sánh'], ['mistakes', 'Common mistakes · Lỗi thường gặp'], ['tips', 'Tips · Mẹo'], ['practice', 'Practice · Luyện tập'], ['summary', 'Summary · Tóm tắt'],
] as const

export function GrammarLesson({ csrf }: { csrf: string }) {
  const { lessonId = '' } = useParams()
  const load = useCallback(() => getLesson(lessonId), [lessonId])
  const [state, retry] = useLoaded(load)
  const lesson = state.kind === 'ready' ? state.data : null
  const optional: Record<string, boolean> = lesson ? { formulas: lesson.formulas.length > 0, examples: lesson.examples.length > 0, comparison: Boolean(lesson.comparison), mistakes: Boolean(lesson.mistakes), tips: lesson.tips.length > 0, practice: lesson.questions.length > 0 } : {}
  const present = lesson ? sections.filter(([key]) => optional[key] ?? true) : []
  return <><Link to="/grammar" className="back-link">← Back to Grammar</Link>
    <LoadMessage state={state} retry={retry} missing="Không tìm thấy bài học." />
    {lesson && <div className="article-layout"><article className="article lesson-article">
      <div className="article-meta"><DemoLabel /><span>GRAMMAR · {lesson.level_hint.toUpperCase()}</span></div>
      <h1>{splitTitle(lesson.title).english}</h1>
      <p className="lesson-vi-title">{splitTitle(lesson.title).vietnamese}</p>
      <p className="article-lead"><Inline text={lesson.objective} /></p>
      {lesson.prerequisite && <p className="lesson-prereq">Nên học trước: <Link to={`/grammar/${lesson.prerequisite.id}`}>{lesson.prerequisite.title}</Link></p>}
      <div className="article-rule" />
      <Section id="overview" title="Overview · Tổng quan"><p><Inline text={lesson.overview} /></p></Section>
      <Section id="theory" title="Theory · Lý thuyết"><p><Inline text={lesson.theory} /></p></Section>
      {lesson.formulas.length > 0 && <Section id="formulas" title="Formulas · Công thức"><div className="formula-list">{lesson.formulas.map((formula, index) => <div className={`formula-row ${formula.label ? "" : "no-label"}`} key={index}>
        {formula.label && <small>{formula.label}</small>}{formula.pattern && <code className="formula-pattern">{formula.pattern}</code>}{formula.note_vi && <p><Inline text={formula.note_vi} /></p>}
      </div>)}</div></Section>}
      {lesson.examples.length > 0 && <Section id="examples" title="Examples · Ví dụ">{lesson.examples.map(example => <div className="example-block" key={example.id}>
        <small>{example.id} · {example.pattern} · {example.context}</small>
        <p lang="en">{example.english}</p>
        <p className="example-vi" lang="vi">{example.vietnamese}</p>
        <p className="example-analysis"><Inline text={example.analysis_vi} /></p>
        {example.vocabulary.length > 0 && <ul className="example-words">{example.vocabulary.map(word => <li key={word.id}><strong lang="en">{word.lemma}</strong> <span className="ipa">{word.ipa}</span> <span>{word.part_of_speech} · {word.meaning_vi}</span></li>)}</ul>}
      </div>)}</Section>}
      {lesson.comparison && <Section id="comparison" title="Comparison · So sánh"><p><Inline text={lesson.comparison} /></p></Section>}
      {lesson.mistakes && <Section id="mistakes" title="Common mistakes · Lỗi thường gặp"><p className="mistake-note"><Inline text={lesson.mistakes} /></p></Section>}
      {lesson.tips.length > 0 && <Section id="tips" title="Tips · Mẹo">{lesson.tips.map(tip => <div className="tip-note" key={tip.id}><Lightbulb size={18} /><div><strong>{tip.title}</strong><p><Inline text={tip.body} /></p></div></div>)}</Section>}
      {lesson.questions.length > 0 && <Section id="practice" title="Practice · Luyện tập">
        <p className="practice-intro">Tự kiểm tra từng câu. Đáp án mẫu và lời giải chỉ hiện sau khi bạn trả lời. Chế độ demo: không chấm điểm, không lưu lịch sử.</p>
        {lesson.questions.map((question, index) => <PracticeQuestion key={`${lesson.id}-${question.id}`} name={`${lesson.id}-${question.id}`} question={question} number={index + 1} check={answer => checkPractice(lesson.id, question.id, answer, csrf)} />)}
      </Section>}
      <Section id="summary" title="Summary · Tóm tắt"><p><Inline text={lesson.summary} /></p></Section>
      <div className="lesson-pager">
        {lesson.prerequisite ? <Link to={`/grammar/${lesson.prerequisite.id}`} className="outline-button"><ArrowLeft size={16} /> {splitTitle(lesson.prerequisite.title).english}</Link> : <span />}
        {lesson.next ? <Link to={`/grammar/${lesson.next.id}`} className="primary-button">Bài tiếp: {splitTitle(lesson.next.title).english} <ArrowRight size={16} /></Link> : <Link to="/grammar" className="outline-button">Về thư viện</Link>}
      </div>
    </article>
    <aside className="article-side"><p className="eyebrow">IN THIS LESSON</p>{present.map(([key, label]) => <a key={key} href={`#${key}`}>{label}</a>)}<div className="aside-rule" /><p>Nội dung demo đọc từ SQLite. Ngưỡng đạt và mở khóa bài sẽ áp dụng khi được duyệt.</p></aside>
    </div>}
  </>
}

