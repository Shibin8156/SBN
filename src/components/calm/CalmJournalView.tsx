import { choices, views } from './ViewChoices';
import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import "./Journal.css";
import { Heart, Activity, Shuffle, Sparkles, Search, BookMarked, Feather, Plus, Sprout } from 'lucide-react';
import type { CalmLifeState, MoodLevel } from '../../lib/calmLifeTypes';
import { CalmCard } from './CalmPrimitives';

interface Props {
  calm: CalmLifeState;
  onUpdateCalm: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
  toast: (msg: string) => void;
}

const PIXEL_COLORS: Record<number, string> = {
  0: 'rgba(148,163,184,0.15)',
  1: '#ef4444',
  2: '#fb923c',
  3: '#facc15',
  4: '#38bdf8',
  5: '#10b981',
};

export function CalmJournalView({ calm, onUpdateCalm, toast }: Props) {
  const [pageRaw,setPage]=useState(0);
  const pageOpts=choices(calm,"journal");
  const page=views.journal.indexOf(pageOpts.pick(views.journal[pageRaw]));
  const [query,setQuery]=useState('');
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [writingOpen, setWritingOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newMood, setNewMood] = useState<MoodLevel>(4);

  const allTags = Array.from(new Set(calm.journalEntries.flatMap((e) => e.tags)));
  const filteredEntries = calm.journalEntries.filter(
    (e) => (selectedTag === 'All' || e.tags.includes(selectedTag)) && [e.title,e.body,e.date,...e.tags].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  );
  const avgMood = (
    calm.moodLast30.reduce((s, n) => s + n, 0) / Math.max(1, calm.moodLast30.length)
  ).toFixed(1);
  const goodDays = calm.moodLast30.filter((m) => m >= 4).length;

  const saveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() && !newBody.trim()) return;
    onUpdateCalm((c) => ({
      ...c,
      journalEntries: [
        {
          id: `je-${Date.now()}`,
          title: newTitle.trim() || 'Daily reflection',
          date: new Date().toLocaleDateString('sv-SE'),
          mood: newMood,
          body: newBody.trim() || 'Quiet check-in.',
          tags: ['#daily'],
        },
        ...c.journalEntries,
      ],
    }));
    setPage(1); setQuery(''); setSelectedTag('All'); setNewTitle('');
    setNewBody('');
    setWritingOpen(false);
    toast('Journal entry saved');
  };

  const plantSeed = () => {
    const colors = ['#ec4899', '#8b5cf6', '#f59e0b', '#3b82f6', '#ef4444', '#14b8a6'];
    onUpdateCalm((c) => ({
      ...c,
      gardenFlowers: [
        ...c.gardenFlowers,
        {
          day: c.gardenFlowers.length % 7,
          color: colors[Math.floor(Math.random() * colors.length)],
          height: 48 + Math.floor(Math.random() * 34),
        },
      ],
    }));
    toast('Seed planted in your focus garden!');
  };

  const prompts = ['What felt lighter today?', 'Who made you smile today?', 'What would you like to remember?', 'What gave you peace today?', 'What did you learn about yourself?'];
  const [prompt,setPrompt]=useState(new Date().getDay()%prompts.length);
  function write(question=false){
    if(question && !newTitle.trim())setNewTitle(prompts[prompt]);
    setWritingOpen(true);
    requestAnimationFrame(()=>document.querySelector<HTMLTextAreaElement>('.moon form textarea')?.focus());
  }
  return (
    <div className="moon space-y-4 pb-10">
      <div className="moon-hero">
        <svg viewBox="0 0 440 240" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="jsky" x2="0" y2="1"><stop stopColor="#141942"/><stop offset=".44" stopColor="#7861bc"/><stop offset=".63" stopColor="#ffabac"/><stop offset=".64" stopColor="#9865ae"/><stop offset="1" stopColor="#182454"/></linearGradient>
            <path id="jtree" d="M0 0l-6 17h3l-6 12h4l-7 14h24L5 29h4L3 17h3Z"/>
          </defs>
          <rect width="440" height="240" fill="url(#jsky)"/>
          {Array.from({length:38},(_,i)=><circle key={i} cx={i*79%440} cy={5+i*43%102} r={i%4===0?1.5:.8} fill="white" className="j-star" style={{animationDelay:-i*.33+'s'}}/>)}
          <circle cx="336" cy="83" r="67" fill="#ffdfa512"/><circle cx="336" cy="83" r="48" fill="#ffecc32d"/><circle cx="336" cy="83" r="34" fill="#fff0ca"/>
          <path fill="#5d488c" d="M0 153V68L170 135 236 96 314 146 402 102 440 119V153Z"/>
          <path fill="#302c65" d="M0 155V96Q198 82 306 155M355 155L440 111V155"/>
          <g fill="#191c46">{Array.from({length:13},(_,i)=><use key={i} href="#jtree" transform={`translate(${360+i*7} 156) scale(.65 ${.28+i*.075+(i%3)*.2}) translate(0 -43)`}/>)}</g>
          <g stroke="#ffdeaf" strokeLinecap="round">{Array.from({length:13},(_,i)=><path key={i} d={`M${314+i*13%26} ${157+i*5}h${34-i*2}`} opacity={.85-i*.05} strokeWidth="2" className="j-glint" style={{animationDelay:-i*.45+'s'}}/>)}</g>
          <g className="j-boat"><path d="M269 182H315L307 189H278Z" fill="#171737"/><path d="M290 178H270L290 145Z" fill="#ffbd93"/><path d="M293 138V178H312Z" fill="#fff0db"/></g>
          <path d="M0 166Q140 155 270 240H0M440 183L328 240H440" fill="#151939"/>
        </svg>
        <div><small>{new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'short'})}</small>
        <h2>My journal</h2><p>{calm.journalEntries.length} entries · {calm.gardenFlowers.length} blooms</p>
        <button onClick={()=>writingOpen?setWritingOpen(false):write()}><Feather/>{writingOpen?'Close draft':'Write entry'}</button></div>
      </div>
      <nav aria-label="Journal sections">{['Gratitude','Entries','Mood','Garden'].map((label,i)=>{
        const Icon=[Heart,BookMarked,Activity,Sprout][i];
        if(!pageOpts.has(label))return null; return <button key={label} aria-pressed={page===i} onClick={()=>{setPage(i);setWritingOpen(false)}}><span><Icon/></span>{label}</button>
      })}</nav>
      <AnimatePresence>
      {writingOpen && (
        <motion.div
          key="journal-composer"
          initial={{ opacity: 0, y: -8, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.99 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
        <CalmCard>
          <form onSubmit={saveEntry} className="space-y-3">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Give today a title..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold"
            />
            <textarea
              rows={3}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Write freely..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {([1, 2, 3, 4, 5] as MoodLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setNewMood(lvl)}
                    className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                      newMood === lvl ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent opacity-60'
                    }`}
                    style={{ backgroundColor: PIXEL_COLORS[lvl] }}
                    aria-pressed={newMood===lvl} title={`Mood ${lvl}/5`}
                  />
                ))}
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
              >
                Save entry
              </button>
            </div>
          </form>
        </CalmCard>
        </motion.div>
      )}
      </AnimatePresence>

      <section key={page} className="j-panel space-y-4">
      {page===0 && <>
      <div className="j-prompt">
        <div><small><Sparkles/>Reflection prompt</small><h3 key={prompt}>{prompts[prompt]}</h3></div>
        <button aria-label="Next prompt" onClick={()=>setPrompt((prompt+1)%prompts.length)}><Shuffle/></button>
        <button onClick={()=>write(true)}><Feather/>Write about this</button>
      </div>
      <CalmCard>
        <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2 mb-1">
          <BookMarked className="w-5 h-5 text-pink-500" />
          Three good things
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          A small daily habit that adds up.
        </p>
        <div className="space-y-2.5">
          {[
            'Something that made you smile...',
            "Someone you're grateful for...",
            'A small win...',
          ].map((ph, idx) => (
            <div key={idx} className="flex items-center gap-3">
              <span className="font-mono-num text-xs font-bold text-slate-400 w-4">{idx + 1}</span>
              <input
                type="text"
                value={calm.threeGoodThings[idx]}
                onChange={(e) => {
                  const val = e.target.value;
                  onUpdateCalm((c) => {
                    const next: [string, string, string] = [...c.threeGoodThings] as [string, string, string];
                    next[idx] = val;
                    return { ...c, threeGoodThings: next };
                  });
                }}
                placeholder={ph}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2 text-sm"
              />
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => toast('Three good things saved for today!')}
            className="px-4 py-2 rounded-full bg-pink-500 hover:bg-pink-600 text-white text-xs font-semibold cursor-pointer"
          >
            Keep these
          </button>
        </div>
      </CalmCard>

      </>}
      {page===2 && (
      <CalmCard>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">
              Mood, last 30 days
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Smooth trend across the month</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-[10px] text-slate-400">Average</div>
              <div className="font-mono-num text-xl font-bold">{avgMood}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-slate-400">Good days</div>
              <div className="font-mono-num text-xl font-bold text-emerald-600 dark:text-emerald-400">{goodDays}</div>
            </div>
          </div>
        </div>
        <svg viewBox="0 0 600 120" className="w-full h-28">
          <polygon
            fill="rgba(99, 102, 241, 0.16)"
            points={[
              '10,110',
              ...calm.moodLast30.map((m, i) => `${10 + i * 20},${105 - (m / 5) * 85}`),
              '590,110',
            ].join(' ')}
          />
          <polyline
            fill="none"
            stroke="#6366f1"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-draw-line"
            points={calm.moodLast30.map((m, i) => `${10 + i * 20},${105 - (m / 5) * 85}`).join(' ')}
          />
          {calm.moodLast30.map((m, i) => {
            if (i % 5 !== 0 && i !== calm.moodLast30.length - 1) return null;
            const cx = 10 + i * 20;
            const cy = 105 - (m / 5) * 85;
            return (
              <g key={i}>
                <circle cx={cx} cy={cy} r="7" fill="#6366f1" opacity="0.18" className="animate-sun-halo" style={{ animationDelay: `${i * -0.2}s` }} />
                <circle cx={cx} cy={cy} r="3.4" fill="#6366f1" stroke="#ffffff" strokeWidth="1.5" />
              </g>
            );
          })}
        </svg>
      </CalmCard>

      )}
      {page===1 && (
      <CalmCard>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">
            Entries ({filteredEntries.length})
          </h2>
          <div className="flex gap-1.5 flex-wrap">
            {['All', ...allTags].map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(tag)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                  selectedTag === tag
                    ? 'bg-slate-900 dark:bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
        <label className="j-search"><Search/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a title, phrase or date"/></label>
        {!filteredEntries.length && <p>No entries to show.</p>}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredEntries.map((entry) => (
            <div
              key={entry.id}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/60 dark:bg-slate-800/40 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm text-slate-900 dark:text-white truncate">{entry.title}</span>
                <span className="text-[11px] text-slate-400 tabular-nums shrink-0">{entry.date}</span>
              </div>
              <p className="text-sm whitespace-pre-wrap text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">{entry.body}</p>
              <div className="mt-2.5 flex items-center gap-2 text-[10px] font-semibold text-slate-400">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: PIXEL_COLORS[entry.mood] }}
                />
                {entry.tags.join(' ')}
              </div>
            </div>
          ))}
        </div>
      </CalmCard>

      )}
      {page===2 && (
      <CalmCard>
        <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white mb-1">
          Mood calendar
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          One square a day, coloured by mood.
        </p>
        <div className="grid grid-cols-16 sm:grid-cols-24 md:grid-cols-28 gap-1">
          {calm.pixelYearMoods.map((lvl, i) => (
            <div
              key={i}
              className="aspect-square rounded-[4px] transition-transform duration-150 hover:scale-150 hover:z-10 cursor-pointer"
              style={{ backgroundColor: PIXEL_COLORS[lvl] }}
            />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-[11px] font-medium text-slate-500">
          {([
            { k: 1, label: 'Rough' },
            { k: 2, label: 'Low' },
            { k: 3, label: 'Okay' },
            { k: 4, label: 'Good' },
            { k: 5, label: 'Great' },
          ] as const).map((m) => (
            <span key={m.k} className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: PIXEL_COLORS[m.k] }} />
              {m.label}
            </span>
          ))}
        </div>
      </CalmCard>

      )}
      {page===3 && (
      <CalmCard>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
              <Sprout className="w-5 h-5 text-emerald-500" />
              Focus garden
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Each focus session plants a flower · {calm.gardenFlowers.length} blooming
            </p>
          </div>
          <button
            type="button"
            onClick={plantSeed}
            className="px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Plant a seed
          </button>
        </div>
        <div className="rounded-2xl overflow-hidden bg-gradient-to-b from-sky-200 via-sky-50 to-emerald-100 dark:from-slate-800 dark:to-emerald-950/40 pt-3">
          <svg viewBox="0 0 700 160" className="w-full h-40">
            <circle cx="620" cy="36" r="36" fill="#fef08a" opacity="0.35" className="animate-sun-halo" />
            <circle cx="620" cy="36" r="22" fill="#fde047" opacity="0.92" />
            {/* Drifting fluffy garden cloud */}
            <g className="animate-cloud" opacity="0.88">
              <ellipse cx="150" cy="38" rx="34" ry="11" fill="#ffffff" />
              <ellipse cx="168" cy="31" rx="20" ry="9" fill="#ffffff" />
              <ellipse cx="132" cy="34" rx="16" ry="8" fill="#ffffff" />
            </g>
            {/* Fluttering butterfly */}
            <g transform="translate(260, 56)" className="animate-butterfly">
              <g className="animate-wing-flap">
                <ellipse cx="-6" cy="-2" rx="7" ry="5" transform="rotate(-24 -6 -2)" fill="#f472b6" opacity="0.92" />
                <ellipse cx="6" cy="-2" rx="7" ry="5" transform="rotate(24 6 -2)" fill="#fb7185" opacity="0.92" />
                <ellipse cx="-4" cy="4" rx="4.5" ry="3.5" fill="#fbcfe8" />
                <ellipse cx="4" cy="4" rx="4.5" ry="3.5" fill="#fbcfe8" />
              </g>
              <line x1="0" y1="-4" x2="0" y2="6" stroke="#334155" strokeWidth="1.4" strokeLinecap="round" />
            </g>
            {/* Floating sunlit pollen motes */}
            {[[120, 74], [260, 62], [410, 82], [530, 58]].map(([px, py], i) => (
              <circle
                key={i}
                cx={px}
                cy={py}
                r="2.4"
                fill="#fef9c3"
                className="animate-pollen"
                style={{ animationDelay: `${i * -1.4}s` }}
              />
            ))}
            <path d="M0 128 Q 180 105 360 122 T 700 112 L700 134 L0 134 Z" fill="#4ade80" />
            <rect x="0" y="128" width="700" height="32" rx="0" fill="#92400e" opacity="0.82" />
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => (
              <text key={d} x={60 + i * 96} y="148" textAnchor="middle" fontSize="11" fontWeight="600" fill="rgba(255,255,255,0.85)">
                {d}
              </text>
            ))}
            {calm.gardenFlowers.slice(-14).map((f, i) => {
              const x = 44 + i * 48;
              const y = 126 - f.height;
              return (
                <g key={`${i}-${f.color}`} className="animate-flower-pop" style={{ animationDelay: `${Math.min(i * 40, 300)}ms` }}>
                  <g className="animate-sway" style={{ animationDelay: `${i * -0.5}s` }}>
                    <line x1={x} y1="126" x2={x} y2={y} stroke="#16a34a" strokeWidth="3.5" strokeLinecap="round" />
                    <ellipse cx={x - 7} cy={y + 22} rx="7" ry="3.5" transform={`rotate(-25 ${x - 7} ${y + 22})`} fill="#22c55e" />
                    <ellipse cx={x + 7} cy={y + 26} rx="7" ry="3.5" transform={`rotate(25 ${x + 7} ${y + 26})`} fill="#16a34a" />
                    {/* Multi-petal blossom */}
                    {[0, 72, 144, 216, 288].map((deg) => {
                      const rad = (deg * Math.PI) / 180;
                      return (
                        <circle
                          key={deg}
                          cx={x + Math.cos(rad) * 7.2}
                          cy={y + Math.sin(rad) * 7.2}
                          r="6.2"
                          fill={f.color}
                        />
                      );
                    })}
                    <circle cx={x} cy={y} r="4.5" fill="#fef08a" />
                  </g>
                </g>
              );
            })}
          </svg>
        </div>
      </CalmCard>)}
      </section>
    </div>
  );
}
