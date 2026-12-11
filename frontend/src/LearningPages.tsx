import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, BookOpen, CircleHelp, Feather, Layers3, Lightbulb } from 'lucide-react'
import { getLessons, splitTitle, useLoaded, type DemoContent } from './api'
import { DemoLabel, EmptyContent, SectionHeading, type LoadState } from './ui'

export function HomePage({ state, demo, retry }: { state: LoadState; demo: DemoContent | null; retry: () => void }) {
  return <><div className="home-hero"><div><p className="eyebrow">A SPACE TO THINK & GROW</p><h1>A quieter place<br />to <i>learn English.</i></h1><p>Build your understanding, one thoughtful lesson at a time.</p><Link to="/grammar" className="primary-button">Explore grammar <ArrowRight size={17} /></Link></div><div className="hero-art" aria-hidden="true"><div className="art-circle"><span>Words become<br /><i>windows.</i></span></div><span className="art-flower">✳</span><span className="art-line" /></div></div>
    <div className="home-grid"><section className="home-main"><div className="row-heading"><div><p className="eyebrow">PICK UP WHERE YOU ARE</p><h2>Your learning desk</h2></div><DemoLabel /></div><EmptyContent state={state} retry={retry} />{demo && <div className="lesson-list"><FirstLessonRow /><Link to="/vocabulary" className="lesson-row"><span className="lesson-icon sage"><Layers3 size={21} /></span><span><small>VOCABULARY · WEEKLY CYCLE</small><strong>Words for the week</strong><em>{demo.vocabulary.length} illustrative words to explore</em></span><ArrowRight size={18} /></Link></div>}</section><aside className="home-aside"><div className="quote-block"><span>“</span><p>Language is a habit of noticing.</p><small>A NOTE FOR TODAY</small></div><div className="aside-rule" /><p className="eyebrow">YOUR PACE</p><p className="aside-copy">There is no rush here. Explore what interests you, and come back when you’re ready.</p><Link to="/my-learning" className="inline-link">Visit My Learning <ArrowRight size={15} /></Link></aside></div>
    <div className="explore-strip"><div><p className="eyebrow">A LITTLE INSPIRATION</p><h2>Make room for a new idea.</h2></div><Link to="/tips" className="outline-button">Browse Tips & Tricks <ArrowRight size={16} /></Link></div>
  </>
}

export function VocabularyPage({ demo, state, retry }: { demo: DemoContent | null; state: LoadState; retry: () => void }) {
  return <><SectionHeading eyebrow="WORDS, WITH CONTEXT" title="This week’s words." detail="A small sample of the weekly cycle. Real schedules and review rules await approval." /><div className="week-banner"><div><small>WEEKLY CYCLE · PREVIEW</small><h2>Notice. Understand. Use.</h2><p>Meet each word, then bring it into your own sentence.</p></div><span aria-hidden="true">✳</span></div><div className="content-heading"><span>Words to explore</span><DemoLabel /></div><EmptyContent state={state} retry={retry} />{demo && <div className="word-grid">{demo.vocabulary.map((item, index) => <Link to={`/vocabulary/word?word=${encodeURIComponent(item.word)}`} className="word-card" key={item.word}><small>0{index + 1} / {item.partOfSpeech}</small><strong>{item.word}</strong><p>{item.meaning}</p><span>Explore word <ArrowRight size={15} /></span></Link>)}</div>}</>
}

export function WordPage({ demo, state, retry }: { demo: DemoContent | null; state: LoadState; retry: () => void }) {
  const [search] = useSearchParams()
  const word = demo?.vocabulary.find(item => item.word === search.get('word')) || demo?.vocabulary[0]
  return <><Link to="/vocabulary" className="back-link">← Back to Vocabulary</Link><div className="word-detail"><div><DemoLabel /><p className="eyebrow">WORD DETAIL · SAMPLE</p><h1>{word?.word || 'Word detail'}</h1><p className="pronunciation">{word?.partOfSpeech || 'Vocabulary preview'}</p><EmptyContent state={state} retry={retry} />{word && <div className="definition"><small>MEANING</small><p>{word.meaning}.</p></div>}</div><aside><span className="detail-symbol">“</span><p>Every new word is another way to see the world.</p></aside></div><div className="quiet-note"><CircleHelp size={18} /><p>Examples, audio and review actions will follow the approved content and learning policies.</p></div></>
}

export function TipsPage({ demo, state, retry }: { demo: DemoContent | null; state: LoadState; retry: () => void }) {
  return <><SectionHeading eyebrow="SMALL IDEAS, LASTING HABITS" title="Tips & Tricks." detail="A place for practical ways to make learning feel more natural." /><EmptyContent state={state} retry={retry} />{demo && <div className="tip-feature"><div><DemoLabel /><p className="eyebrow">FEATURED IDEA</p><h2>{demo.tip.title}</h2><p>{demo.tip.text}</p></div><span aria-hidden="true">✳</span></div>}<div className="quiet-note"><Lightbulb size={18} /><p>More reviewed guidance will be added with the knowledge package.</p></div></>
}

export function MyLearning() { return <><SectionHeading eyebrow="YOUR JOURNEY" title="My Learning." detail="Your personal learning history will live here when the learning modules are ready." /><div className="empty-feature"><span><Feather size={25} /></span><h2>A space for your progress.</h2><p>There are no saved lessons or learning records yet. Progress and review views will follow approved content and assessment rules.</p><Link to="/grammar" className="outline-button">Explore the demo library <ArrowRight size={16} /></Link></div></> }

export function ContentPage() { return <><SectionHeading eyebrow="WORKSPACE TOOLS" title="Content Management." detail="A future home for reviewed learning materials." /><div className="empty-feature"><span><BookOpen size={25} /></span><h2>Ready for the knowledge base.</h2><p>Import and editing tools will be shaped around the approved content schema. No official material has been added yet.</p><DemoLabel /></div></> }

function FirstLessonRow() {
  const [state] = useLoaded(getLessons)
  const first = state.kind === 'ready' ? state.data[0] : undefined
  return <Link to={first ? `/grammar/${first.id}` : '/grammar'} className="lesson-row"><span className="lesson-icon"><BookOpen size={21} /></span><span><small>GRAMMAR · {first ? first.level_hint.toUpperCase() : 'LIBRARY'}</small><strong>{first ? splitTitle(first.title).english : 'Grammar library'}</strong><em>{first ? `Bắt đầu tại đây · ${splitTitle(first.title).vietnamese}` : 'Mở thư viện ngữ pháp'}</em></span><ArrowRight size={18} /></Link>
}
