import { choices, views } from './ViewChoices';
import './Reading.css';
import { Library, NotebookPen, ChevronLeft, ChevronRight, ExternalLink, Bookmark, BookOpenText, Search } from 'lucide-react';
import { rows, uid, upsertRow } from '../../lib/store';
import type { LifeCareStore } from '../../lib/types';
import { nowInKolkata } from '../../lib/calculations';
const readings=[
  ['Psalm 23','The LORD is my shepherd; I shall not want.','He maketh me to lie down in green pastures: he leadeth me beside the still waters.','He restoreth my soul: he leadeth me in the paths of righteousness for his name’s sake.','Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.','Thou preparest a table before me in the presence of mine enemies: thou anointest my head with oil; my cup runneth over.','Surely goodness and mercy shall follow me all the days of my life: and I will dwell in the house of the LORD for ever.'],
  ['John 1:1–3','In the beginning was the Word, and the Word was with God, and the Word was God.','The same was in the beginning with God.','All things were made by him; and without him was not any thing made that was made.'],
  ['Psalm 121','I will lift up mine eyes unto the hills, from whence cometh my help.','My help cometh from the LORD, which made heaven and earth.','He will not suffer thy foot to be moved: he that keepeth thee will not slumber.','Behold, he that keepeth Israel shall neither slumber nor sleep.','The LORD is thy keeper: the LORD is thy shade upon thy right hand.','The sun shall not smite thee by day, nor the moon by night.','The LORD shall preserve thee from all evil: he shall preserve thy soul.','The LORD shall preserve thy going out and thy coming in from this time forth, and even for evermore.'],
  ['Matthew 5:1–4','And seeing the multitudes, he went up into a mountain: and when he was set, his disciples came unto him:','And he opened his mouth, and taught them, saying,','Blessed are the poor in spirit: for theirs is the kingdom of heaven.','Blessed are they that mourn: for they shall be comforted.']
];
import React, { useState } from 'react';
import { BookOpen, Check, Film, Flame, RotateCw, Trash2 } from 'lucide-react';
import type { CalmLifeState, WatchlistItem } from '../../lib/calmLifeTypes';
import { AnimatedNumber, CalmCard, CalmSectionHeader, ConfettiBurst, ProgressRing } from './CalmPrimitives';

interface Props {
  lifecare:LifeCareStore;
  patch:(fn:(s:LifeCareStore)=>LifeCareStore)=>void;
  calm: CalmLifeState;
  onUpdateCalm: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
  toast: (msg: string) => void;
}

export function CalmLibraryView({ lifecare, patch, calm, onUpdateCalm, toast }: Props) {
  const [shelfFilterRaw, setShelfFilter] = useState<'all' | 'read' | 'reading' | 'want'>('all');
  const shelfFilterOpts=choices(calm,"shelf");
  const shelfFilter=shelfFilterOpts.pick(shelfFilterRaw);
  const [cardIdx, setCardIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [finishBurst, setFinishBurst] = useState(0);
  const [wlTitle, setWlTitle] = useState('');
  const [wlKind, setWlKind] = useState<WatchlistItem['kind']>('Movie');

  const watchlist = calm.watchlist || [];
  const addWatchlist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wlTitle.trim()) return;
    const item: WatchlistItem = { id: `wl-${Date.now()}`, title: wlTitle.trim(), kind: wlKind, watched: false };
    onUpdateCalm((c) => ({ ...c, watchlist: [item, ...(c.watchlist || [])] }));
    setWlTitle('');
    toast(`Added "${item.title}" to watchlist`);
  };

  const currentBook = calm.books.find((b) => b.status === 'reading') || calm.books[0];
  const readCount = calm.books.filter((b) => b.status === 'read').length;
  const bookPct = currentBook ? Math.round((currentBook.currentPage / Math.max(1, currentBook.pages)) * 100) : 0;
  const maxPages = Math.max(30, ...calm.pagesLast14);
  const shelfBooks = calm.books.filter((b) => shelfFilter === 'all' || b.status === shelfFilter);
  const activeCard = calm.flashcards[cardIdx % calm.flashcards.length];

  const addPages = (delta: number) => {
    if (!currentBook) return;
    onUpdateCalm((c) => {
      const nextPages = [...c.pagesLast14];
      nextPages[13] = (nextPages[13] || 0) + delta;
      return {
        ...c,
        pagesLast14: nextPages,
        books: c.books.map((b) => {
          if (b.id !== currentBook.id) return b;
          const next = Math.min(b.pages, b.currentPage + delta);
          return { ...b, currentPage: next, status: next >= b.pages ? 'read' : 'reading' };
        }),
      };
    });
    toast(`+${delta} pages logged`);
  };

  const finishBook = () => {
    if (!currentBook) return;
    setFinishBurst((b) => b + 1);
    onUpdateCalm((c) => ({
      ...c,
      books: c.books.map((b) =>
        b.id === currentBook.id ? { ...b, currentPage: b.pages, status: 'read' } : b
      ),
    }));
    toast(`Finished "${currentBook.title}"!`);
  };

  const handleCardAnswer = (knew: boolean) => {
    setRevealed(false);
    setCardIdx((i) => i + 1);
    if (knew) {
      onUpdateCalm((c) => {
        const w = [...c.flashcardWeek];
        w[6] = true;
        return { ...c, flashcardWeek: w, flashcardStreak: c.flashcardStreak + 1 };
      });
      toast('Nice recall! Streak extended.');
    }
  };

  // Seeded 12-week heatmap intensity
  const journal=rows(lifecare,'bible').slice().sort((a,b)=>b.created.localeCompare(a.created));
  const [tabRaw,setTab]=useState('Bible');
  const tabOpts=choices(calm,"reading");
  const tab=tabOpts.pick(tabRaw);
  const [ref,setRef]=useState(()=>journal[0]?.passage||readings[0][0]);
  const [draft,setDraft]=useState(ref);
  const [note,setNote]=useState('');
  const [filter,setFilter]=useState('');
  const [size,setSize]=useState(20);
  const idx=readings.findIndex(([title])=>title.toLowerCase().replace('–','-')===ref.toLowerCase().replace('–','-'));
  const matches=journal.filter(j=>(j.passage+' '+(j.note||'')).toLowerCase().includes(filter.trim().toLowerCase()));
  function select(title:string){
    if(!title.trim())return;
    setRef(title.trim());setTab('Bible');
  }
  function write(){
    if(!note.trim()) setDraft(ref);
    setTab('Journal');
  }
  return <div className="scripture pb-12">
    <section className="dawn">
      <svg viewBox="0 0 400 220" aria-hidden="true">
        <defs>
          <linearGradient id="paper-light"><stop stopColor="#ffedb9"/><stop offset=".7" stopColor="#fffdf0"/><stop offset="1" stopColor="#deb27c"/></linearGradient>
          <radialGradient id="halo"><stop stopColor="#fff8bb"/><stop offset="1" stopColor="#ffbd69" stopOpacity="0"/></radialGradient>
        </defs>
        <circle cx="222" cy="105" r="153" fill="url(#halo)"/>
        <g className="rays" stroke="#fff6b6" opacity=".55">{Array.from({length:30},(_,i)=><path key={i} d="M222 52V-30" transform={'rotate('+i*12+' 222 105)'}/>)}</g>
        <circle cx="222" cy="105" r="55" fill="#fff4bc"/>
        <path fill="#a06a98" d="M0 186L119 86L200 148L300 108L400 47V220H0"/>
        <path fill="#574784" d="M0 180L77 133L206 181L360 116L400 125V220H0"/>
        <path fill="#302d66" d="M0 186Q150 135 244 188Q344 137 400 148V220H0"/>
        <path stroke="#743d39" strokeWidth="9" d="M222 42V151M194 71H250"/>
        <g className="pages">
        <path d="M83 177L113 125H331L361 177L224 203Z" fill="#4e283d" stroke="#ebad55" strokeWidth="5"/>
        {[0,1].map(i=><g key={i} transform={i?'translate(444 0) scale(-1 1)':''}>
          <path d="M222 194Q171 167 94 175L115 121Q184 110 222 138Z" fill="#d79b63"/>
          <path d="M222 188Q166 159 96 169L119 117Q184 107 222 138Z" fill="url(#paper-light)"/>
          <path d="M222 185Q161 151 101 162L124 112Q182 105 222 138Z" fill="url(#paper-light)"/>
          {[0,1,2,3,4].map(j=><path key={j} d="M133 120Q174 117 209 137" stroke="#b69673" fill="none" transform={'translate('+(-j*1.8)+' '+j*7+')'}/>)}
        </g>)}
        <path fill="#b9354a" d="M245 163L260 158L273 202L261 197L254 207Z"/>
        </g>
      </svg>
      <div><small><BookOpenText/>Reading</small><h1>Holy Bible</h1>
      <button onClick={()=>{setTab('Bible');requestAnimationFrame(()=>document.getElementById('passage')?.scrollIntoView({block:'start'}))}}><BookOpen/>Read</button>
      <button onClick={write}><NotebookPen/>Reflect</button></div>
    </section>
    <nav aria-label="Reading sections">{([['Bible',BookOpen],['Journal',NotebookPen],['Books',Library],['Practice',RotateCw],['Watchlist',Film]] as const).filter(([k])=>tabOpts.has(k)).map(([label,Icon])=><button key={label} aria-pressed={tab===label} onClick={()=>setTab(label)}><Icon/>{label}</button>)}</nav>
    <div className="read-page space-y-4" key={tab}>
    {tab==='Bible' && <>
      <article className="leaf" id="passage">
        <div className="leaf-line"><small><Bookmark/> {ref===journal[0]?.passage?'Last logged':'Selected passage'} {idx>=0?' · KJV':''}</small>
        <button disabled={size<=16} aria-label="Smaller text" onClick={()=>setSize(size-2)}>A−</button><button disabled={size>=30} aria-label="Larger text" onClick={()=>setSize(size+2)}>A+</button></div>
        <div className="leaf-line">
        <button aria-label="Previous selection" onClick={()=>select(readings[idx<=0?readings.length-1:idx-1][0])}><ChevronLeft/></button>
        <h2>{ref}</h2>
        <button aria-label="Next selection" onClick={()=>select(readings[(idx+1)%readings.length][0])}><ChevronRight/></button></div>
        {idx>=0 && <div key={ref} className="verses" style={{fontSize:size}}>{readings[idx].slice(1).map((line,i)=><p key={i}><sup>{i+1}</sup>{line}</p>)}</div>}
        <div className="leaf-line"><button onClick={write}><NotebookPen/>Reflect</button>
        <a href={'https://www.biblegateway.com/passage/?search='+encodeURIComponent(ref.replace('–','-'))+'&version=KJV'} target="_blank" rel="noreferrer">Bible Gateway <ExternalLink/></a></div>
      </article>
      <form className="leaf" onSubmit={e=>{e.preventDefault();select(String(new FormData(e.currentTarget).get('reference')||''));document.getElementById('passage')?.scrollIntoView()}}>
        <h3>Find a passage</h3><p>Four selections are available offline. Open other passages in Bible Gateway.</p>
        <div className="leaf-line"><input name="reference" required placeholder="e.g. Romans 8" aria-label="Bible reference"/><button><Search/>Find</button></div>
        <div className="leaf-line flex-wrap">{readings.map(([title])=><button key={title} onClick={()=>{select(title);document.getElementById('passage')?.scrollIntoView()}} type="button">{title}</button>)}</div>
      </form>
    </>}
    {tab==='Journal' && <>
      <form className="leaf space-y-3" onSubmit={e=>{e.preventDefault();if(!draft.trim())return;
        const entry={id:uid(),created:new Date().toISOString(),date:nowInKolkata().date,passage:draft.trim(),note:note.trim()};
        patch(s=>upsertRow(s,'bible',entry));setRef(entry.passage);setNote('');setFilter('');toast('Reading saved');
      }}>
        <h3>Reading journal</h3>
        <input required aria-label="Passage" value={draft} onChange={e=>setDraft(e.target.value)}/>
        <textarea rows={3} placeholder="What stayed with you? (optional)" aria-label="Reflection" value={note} onChange={e=>setNote(e.target.value)}/>
        <button disabled={!draft.trim()}><Check/>Save reading</button>
      </form>
      <div className="leaf space-y-3"><input aria-label="Search journal" type="search" placeholder="Search passages and reflections" value={filter} onChange={e=>setFilter(e.target.value)}/>
      {!matches.length && <p>{filter?'No matching entries.':'Your saved readings will appear here.'}</p>}
      {matches.map(j=><div className="border-t pt-3" key={j.id}><div className="leaf-line"><button onClick={()=>select(j.passage)}>{j.passage}</button><time>{j.date}</time></div><p className="whitespace-pre-wrap">{j.note}</p></div>)}</div>
    </>}
    {tab==='Books' && <>
      {/* Reading now */}
      {currentBook && (
        <CalmCard className="relative overflow-visible">
          <ConfettiBurst trigger={finishBurst} count={20} radius={72} />
          <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center">
            <div
              className="book-cover-tilt w-24 h-36 rounded-2xl shrink-0 flex flex-col justify-between p-3 text-white"
              style={{ background: `linear-gradient(145deg, ${currentBook.color}, ${currentBook.accent})` }}
            >
              <span className="text-[9px] uppercase font-bold tracking-wider opacity-85">{currentBook.author}</span>
              <span className="font-serif-editorial text-sm font-medium leading-tight">{currentBook.title}</span>
            </div>
            <div className="flex-1 min-w-0 w-full">
              <div className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">Reading now</div>
              <h2 className="font-serif-editorial text-2xl sm:text-3xl font-medium text-slate-900 dark:text-white mt-0.5">
                {currentBook.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{currentBook.author}</p>

              <div className="mt-4 flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                  Page <strong><AnimatedNumber value={currentBook.currentPage} /></strong> of {currentBook.pages}
                </span>
                <span className="font-mono-num font-bold text-blue-600 dark:text-blue-400">
                  <AnimatedNumber value={bookPct} format={(n) => `${Math.round(n)}%`} />
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-blue-600 progress-shimmer transition-all duration-500 ease-out"
                  style={{ width: `${bookPct}%` }}
                />
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => addPages(10)}
                  className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  +10 pages
                </button>
                <button
                  type="button"
                  onClick={finishBook}
                  className="px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> I finished it
                </button>
              </div>
            </div>
          </div>
        </CalmCard>
      )}

      {/* Reading goal + 14-day pages bar chart */}
      <CalmCard>
        <div className="flex flex-col sm:flex-row sm:items-center gap-6 mb-5">
          <ProgressRing value={readCount} max={calm.readingGoal} size={80} stroke={7} color="#10b981">
            <div className="text-center">
              <div className="font-mono-num text-xl font-bold">{readCount}</div>
              <div className="text-[9px] text-slate-400">of {calm.readingGoal}</div>
            </div>
          </ProgressRing>
          <div>
            <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">Reading goal</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {calm.pagesLast14.reduce((s, n) => s + n, 0)} pages in the last 14 days
            </p>
          </div>
        </div>
        <div className="grid grid-cols-14 gap-1.5 items-end h-24">
          {calm.pagesLast14.map((p, i) => (
            <div
              key={i}
              className="w-full rounded-t-md bg-sky-500/80 dark:bg-sky-500/70 animate-bar-rise transition-transform duration-200 hover:scale-x-125 hover:brightness-110"
              style={{
                height: `${Math.max(8, (p / maxPages) * 100)}%`,
                opacity: p === 0 ? 0.18 : 0.9,
                animationDelay: `${i * 32}ms`,
              }}
              title={`${p} pages`}
            />
          ))}
        </div>
      </CalmCard>

      {/* Your shelf (colorful vertical book spines) */}
      <CalmCard>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-violet-500" />
            Your shelf
          </h2>
          <div className="flex gap-1.5">
            {(['all', 'read', 'reading', 'want'] as const).filter(shelfFilterOpts.has).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setShelfFilter(f)}
                className={`px-3 py-1 rounded-full text-xs font-semibold capitalize cursor-pointer ${
                  shelfFilter === f
                    ? 'bg-slate-900 dark:bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-end gap-2 overflow-x-auto no-scrollbar pb-2 pt-2 border-b-8 border-slate-200 dark:border-slate-700 rounded-b-lg">
          {shelfBooks.map((b, i) => (
            <div
              key={b.id}
              className="relative w-12 sm:w-14 shrink-0 rounded-t-lg text-white flex items-center justify-center p-2 shadow-md hover:-translate-y-3 hover:shadow-xl transition-all duration-300 cursor-pointer overflow-hidden"
              style={{
                height: `${132 + (i % 3) * 18}px`,
                background: `linear-gradient(180deg, ${b.color}, ${b.accent})`,
              }}
              title={`${b.title} — ${b.author}`}
            >
              <span className="absolute inset-y-0 left-1 w-1 bg-white/20 rounded-full pointer-events-none" />
              <span className="absolute inset-x-0 top-2.5 h-0.5 bg-white/30 pointer-events-none" />
              <span className="absolute inset-x-0 bottom-2.5 h-0.5 bg-white/30 pointer-events-none" />
              <span
                className="text-[11px] font-bold whitespace-nowrap drop-shadow-xs"
                style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
              >
                {b.title.slice(0, 18)}
              </span>
            </div>
          ))}
        </div>
      </CalmCard>

        <CalmCard>
          <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white mb-1">
            Next up
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Queued books waiting on your shelf.
          </p>
          <div className="space-y-3">
            {calm.books
              .filter((b) => b.status === 'want')
              .slice(0, 4)
              .map((b) => (
                <div
                  key={b.id}
                  className="flex items-center gap-3 rounded-2xl p-2.5 bg-slate-50 dark:bg-slate-800/60"
                >
                  <span
                    className="w-8 h-11 rounded-md shrink-0 shadow-xs"
                    style={{ background: `linear-gradient(145deg, ${b.color}, ${b.accent})` }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{b.title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {b.author} · {b.pages} pages
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateCalm((c) => ({
                        ...c,
                        books: c.books.map((bk) =>
                          bk.id === b.id
                            ? { ...bk, status: 'reading' }
                            : bk.status === 'reading'
                            ? { ...bk, status: 'want' }
                            : bk
                        ),
                      }));
                      toast(`Now reading "${b.title}"`);
                    }}
                    className="px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:border-blue-400 cursor-pointer shrink-0"
                  >
                    Start
                  </button>
                </div>
              ))}
            {calm.books.filter((b) => b.status === 'want').length === 0 && (
              <p className="text-xs text-slate-400">Your queue is clear — add another book soon.</p>
            )}
          </div>
        </CalmCard>
    </>}
    {tab==='Practice' && <>{!activeCard && <p>No flashcards yet.</p>}
      {/* Flashcard trainer */}
      {activeCard && (
        <CalmCard>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">
                {activeCard.language}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{activeCard.lesson}</p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-pink-600 dark:text-pink-400 tabular-nums">
              <Flame className="w-3.5 h-3.5" /> {calm.flashcardStreak}
            </span>
          </div>
          <div className="flip-perspective">
            <button
              type="button"
              onClick={() => setRevealed((v) => !v)}
              className="w-full text-left cursor-pointer focus:outline-none"
            >
              <div className={`flip-card-inner ${revealed ? 'is-flipped' : ''}`}>
                <div
                  className="flip-card-face w-full rounded-3xl p-6 text-white shadow-lg"
                  style={{ background: 'linear-gradient(135deg, #ec4899, #f472b6)' }}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider opacity-85">
                    Say it in {activeCard.language}
                  </div>
                  <div className="font-serif-editorial text-2xl sm:text-3xl font-medium mt-2">
                    “{activeCard.prompt}”
                  </div>
                  <div className="text-xs opacity-90 mt-3 flex items-center gap-1.5">
                    <RotateCw className="w-3.5 h-3.5" />
                    Tap to flip for the answer
                  </div>
                </div>
                <div
                  className="flip-card-back w-full rounded-3xl p-6 text-white shadow-lg flex flex-col justify-center"
                  style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)' }}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider opacity-85">
                    In {activeCard.language}
                  </div>
                  <div className="font-serif-editorial text-2xl sm:text-3xl font-medium mt-2">
                    {activeCard.answer}
                  </div>
                  <div className="text-xs opacity-90 mt-3 flex items-center gap-1.5">
                    <RotateCw className="w-3.5 h-3.5" />
                    {activeCard.example}
                  </div>
                </div>
              </div>
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleCardAnswer(false)}
                className="px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Again
              </button>
              <button
                type="button"
                onClick={() => handleCardAnswer(true)}
                className="px-4 py-2 rounded-full bg-pink-600 hover:bg-pink-700 text-white text-xs font-semibold cursor-pointer"
              >
                Got it
              </button>
            </div>
            <div className="flex gap-1.5">
              {calm.flashcardWeek.map((d, i) => (
                <span
                  key={i}
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    d ? 'bg-pink-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                  }`}
                >
                  {['M', 'T', 'W', 'T', 'F', 'S', 'S'][i]}
                </span>
              ))}
            </div>
          </div>
        </CalmCard>
      )}

    </>}
    {tab==='Watchlist' && (
      <CalmCard className="space-y-3">
        <div>
          <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
            <Film className="w-5 h-5 text-indigo-500" /> Watchlist
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Movies, series, and learning courses queued for downtime.</p>
        </div>
        <form onSubmit={addWatchlist} className="flex flex-wrap gap-2">
          <input
            value={wlTitle}
            onChange={(e) => setWlTitle(e.target.value)}
            placeholder="Add movie, series, or course..."
            className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
          <select
            value={wlKind}
            onChange={(e) => setWlKind(e.target.value as WatchlistItem['kind'])}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          >
            <option value="Movie">Movie</option>
            <option value="Series">Series</option>
            <option value="Course">Course</option>
          </select>
          <button type="submit" className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold cursor-pointer">
            Add
          </button>
        </form>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {watchlist.map((w) => (
            <div key={w.id} className="py-2 flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() =>
                  onUpdateCalm((c) => ({
                    ...c,
                    watchlist: (c.watchlist || []).map((x) => (x.id === w.id ? { ...x, watched: !x.watched } : x)),
                  }))
                }
                className="flex items-center gap-2.5 text-left cursor-pointer"
              >
                <span
                  className={`w-4 h-4 rounded border flex items-center justify-center ${
                    w.watched ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {w.watched && <Check className="w-3 h-3" />}
                </span>
                <span className={w.watched ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white font-medium'}>
                  {w.title}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-500">
                  {w.kind}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateCalm((c) => ({ ...c, watchlist: (c.watchlist || []).filter((x) => x.id !== w.id) }))}
                className="text-slate-300 hover:text-rose-500 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </CalmCard>
    )}
    </div></div>;
}
