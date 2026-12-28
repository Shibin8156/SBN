import { choices, views } from './ViewChoices';
import './Family.css';
import { House, ListChecks, Sprout, ContactRound, ShoppingBasket, UserRoundPlus, ChevronRight } from 'lucide-react';
import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Cake, Check, Droplets, HeartHandshake, Phone, Plus, Trash2, Users } from 'lucide-react';
import type { CalmLifeState, FamilyProfile } from '../../lib/calmLifeTypes';
import { CalmCard, ConfettiBurst } from './CalmPrimitives';

interface Props {
  calm: CalmLifeState;
  onUpdateCalm: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
  toast: (msg: string) => void;
}

export function CalmFamilyView({ calm, onUpdateCalm, toast }: Props) {
  const [sharedTabRaw, setSharedTab] = useState<'chores' | 'groceries'>('chores');
  const sharedTabOpts=choices(calm,"lists");
  const sharedTab=sharedTabOpts.pick(sharedTabRaw);
  const [newShared, setNewShared] = useState('');
  const [wheelAngle, setWheelAngle] = useState(0);
  const [wheelWinner, setWheelWinner] = useState<string | null>(null);
  const [wheelBurst, setWheelBurst] = useState(0);
  const [wateredId, setWateredId] = useState<string | null>(null);
  const [showAddProfile, setShowAddProfile] = useState(false);
  const [pfName, setPfName] = useState('');
  const [pfRelation, setPfRelation] = useState<FamilyProfile['relation']>('Parent');
  const [pfPhone, setPfPhone] = useState('');
  const [pfBday, setPfBday] = useState('');
  const [pfAnniv, setPfAnniv] = useState('');
  const [pfMed, setPfMed] = useState('');
  const [pfGift, setPfGift] = useState('');
  const [pfTravel, setPfTravel] = useState('');
  const [pfEmergency, setPfEmergency] = useState(false);

  const profiles = calm.familyProfiles || [];

  const addFamilyProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pfName.trim()) return;
    const item: FamilyProfile = {
      id: `fp-${Date.now()}`,
      name: pfName.trim(),
      relation: pfRelation,
      phone: pfPhone.trim() || '—',
      birthday: pfBday || undefined,
      anniversary: pfAnniv || undefined,
      medicalDetails: pfMed.trim() || undefined,
      giftReminder: pfGift.trim() || undefined,
      travelInfo: pfTravel.trim() || undefined,
      isEmergency: pfEmergency,
    };
    onUpdateCalm((c) => ({ ...c, familyProfiles: [item, ...(c.familyProfiles || [])] }));
    setPfName('');
    setPfPhone('');
    setPfBday('');
    setPfAnniv('');
    setPfMed('');
    setPfGift('');
    setPfTravel('');
    setPfEmergency(false);
    setShowAddProfile(false);
    toast(`Added ${item.name} to Family Profiles`);
  };

  const passTurn = (turnId: string) => {
    const names = calm.familyMembers.map((m) => m.name);
    onUpdateCalm((c) => ({
      ...c,
      turns: c.turns.map((t) => {
        if (t.id !== turnId) return t;
        const idx = names.indexOf(t.nextBy);
        const nextPerson = names[(idx + 1) % names.length] || names[0];
        return { ...t, lastBy: t.nextBy, nextBy: nextPerson };
      }),
      familyMembers: c.familyMembers.map((m) => {
        const turn = c.turns.find((t) => t.id === turnId);
        return turn && m.name === turn.nextBy ? { ...m, helpedCount: m.helpedCount + 1 } : m;
      }),
    }));
    toast('Passed to next person!');
  };

  const waterPlant = (plantId: string) => {
    setWateredId(plantId);
    window.setTimeout(() => setWateredId((cur) => (cur === plantId ? null : cur)), 950);
    onUpdateCalm((c) => ({
      ...c,
      plants: c.plants.map((p) =>
        p.id === plantId ? { ...p, daysUntilWater: p.intervalDays } : p
      ),
    }));
    toast('Plant watered — happy leaves!');
  };

  const addSharedItem = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newShared.trim();
    if (!text) return;
    onUpdateCalm((c) => ({
      ...c,
      sharedList: [
        { id: `sl-${Date.now()}`, text, assignee: calm.profileName, listType: sharedTab, done: false },
        ...c.sharedList,
      ],
    }));
    setNewShared('');
  };

  const spinWheel = () => {
    const opts = calm.wheelOptions;
    const picked = Math.floor(Math.random() * opts.length);
    const nextAngle = wheelAngle + 720 + picked * (360 / opts.length);
    setWheelAngle(nextAngle);
    setTimeout(() => {
      setWheelWinner(opts[picked]);
      setWheelBurst((b) => b + 1);
      toast(`Chore wheel picked: ${opts[picked]}`);
    }, 1850);
  };

  const filteredShared = calm.sharedList.filter((i) => i.listType === sharedTab);
  const maxHelped = Math.max(5, ...calm.familyMembers.map((m) => m.helpedCount));
  const wheelColors = ['#3b82f6', '#ec4899', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4'];

  const [viewRaw,setView]=useState('Home');
  const viewOpts=choices(calm,"family");
  const view=viewOpts.pick(viewRaw);
  const [search,setSearch]=useState('');
  const nextBirthday=[...calm.birthdays].sort((a,b)=>a.daysAway-b.daysAway)[0];
  const remaining=(kind:typeof sharedTab)=>calm.sharedList.filter(i=>i.listType===kind&&!i.done).length;
  const visibleProfiles=profiles.filter(p=>[p.name,p.relation,p.phone].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a,b)=>Number(!!b.isEmergency)-Number(!!a.isEmergency));
  function openList(kind:typeof sharedTab){
    setSharedTab(kind);setView('Lists');
    requestAnimationFrame(()=>document.getElementById('family-item')?.focus());
  }
  return <div className="kin pb-12">
    <section className="kin-sky">
      <svg aria-hidden="true" viewBox="0 0 380 210">
        <defs>
          <linearGradient id="roof" x2="0" y2="1"><stop stopColor="#ff9b76"/><stop offset="1" stopColor="#d53066"/></linearGradient>
          <linearGradient id="hill" x2="0" y2="1"><stop stopColor="#51d6b1"/><stop offset="1" stopColor="#126090"/></linearGradient>
        </defs>
        <circle cx="260" cy="97" r="86" fill="#ffebae" opacity=".21"/><circle cx="260" cy="97" r="65" fill="#fff1bc"/>
        <g className="kin-cloud" fill="#fff" opacity=".8"><path d="M65 77q2-14 16-13a20 20 0 0 1 39-3q17-3 21 16Z"/><path d="M288 63q1-10 12-10a15 15 0 0 1 29 0q10-1 12 10Z"/></g>
        <path d="M0 210Q130 111 230 163Q310 100 380 123V210" fill="#4c68b8"/>
        <path d="M0 210Q151 134 380 171V210" fill="url(#hill)"/>
        {[120,335,93,358].map((x,i)=><g key={x} transform={'translate('+x+' '+(178+i*4)+') scale('+(i<2?1:.62)+')'}><rect x="-4" y="-45" width="8" height="45" fill="#553364"/><ellipse cy="-54" rx="23" ry="50" fill={i%2?'#027c83':'#13a391'}/><path d="M0-102Q45-30 0-5" fill="#095681" opacity=".45"/></g>)}
        <path d="M151 174V111L198 63H264L308 111V174" fill="#ffbe84"/>
        <path d="M151 174V111L198 63L245 111V174" fill="#fff2d5"/>
        <path d="M270 96V57H285V96" fill="#a83e5c"/>
        <path d="M198 56H273L320 115H245Z" fill="url(#roof)"/>
        <path d="M141 113L198 56L251 113" fill="none" stroke="#a52c5b" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M181 175V143A16 16 0 0 1 213 143V175" fill="#28519c"/><circle cx="205" cy="154" r="2" fill="gold"/>
        <path className="kin-heart" d="M197 116C155 90 193 79 197 95C205 78 237 92 197 116" fill="#ef4272"/>
        {[258,283].map(x=><rect key={x} x={x} y="130" width="16" height="24" rx="4" fill="#fff2a7" stroke="#db725d" strokeWidth="3"/>)}
        <path d="M45 210Q130 155 245 178Q327 151 380 174V210" fill="url(#hill)"/>
        <path d="M183 174Q133 190 199 210H252Q174 192 212 174" fill="#ffdeab"/>
        {Array.from({length:19},(_,i)=><circle key={i} cx={i<7?109+i*9:186+i*10} cy={185+i*13%21} r="2.6" fill={i%2?'#ff9fb3':'#ffe08b'}/>)}
      </svg>
      <div><h1>Family</h1><p>{calm.familyMembers.length} members · {profiles.length} contacts</p>
      <button onClick={()=>{setView('People');setSearch('');setShowAddProfile(true);requestAnimationFrame(()=>document.getElementById('kin-name')?.focus())}}><UserRoundPlus/>Add profile</button>
      <button onClick={()=>{setSearch('');setView('People')}}><Phone/>Contacts</button></div>
    </section>
    <nav aria-label="Family sections">{([['Home',House],['Lists',ListChecks],['Birthdays',Cake],['Care',Sprout],['People',ContactRound]] as const).filter(([k])=>viewOpts.has(k)).map(([name,Icon])=><button key={name} aria-pressed={view===name} onClick={()=>setView(name)}><Icon/>{name}</button>)}</nav>
    <div key={view} className="kin-body space-y-4">
    {view==='Home' && <>
      <div className="kin-quick">
        <button onClick={()=>openList('chores')}><ListChecks/><span>Chores<b>{remaining('chores')} left</b></span><ChevronRight/></button>
        <button onClick={()=>openList('groceries')}><ShoppingBasket/><span>Groceries<b>{remaining('groceries')} left</b></span><ChevronRight/></button>
        <button onClick={()=>setView('Birthdays')}><Cake/><span>Next birthday<b>{nextBirthday?nextBirthday.name+' · '+(nextBirthday.daysAway===0?'Today':nextBirthday.daysAway===1?'Tomorrow':'In '+nextBirthday.daysAway+' days'):'No birthdays listed'}</b></span><ChevronRight/></button>
      </div>
      <CalmCard>
        <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2 mb-4">
          <Users className="w-5 h-5 text-pink-500" />
          Our household
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          {calm.familyMembers.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl p-4 text-center border border-slate-100 dark:border-slate-800"
              style={{ backgroundColor: `${m.color}12` }}
            >
              <div
                className="w-11 h-11 rounded-full mx-auto flex items-center justify-center text-white font-bold text-base shadow-sm"
                style={{ backgroundColor: m.color }}
              >
                {m.initial}
              </div>
              <div className="mt-2 text-sm font-bold text-slate-900 dark:text-white">{m.name}</div>
              <div className="text-[11px] text-slate-500 tabular-nums">{m.helpedCount} helped</div>
            </div>
          ))}
        </div>

        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
          Whose turn
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {calm.turns.map((t) => (
            <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{t.title}</div>
                  <div className="text-[11px] text-slate-400">
                    Last: {t.lastBy} · Next: <strong className="text-slate-700 dark:text-slate-200">{t.nextBy}</strong> ({t.dueDate})
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => passTurn(t.id)}
                className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
              >
                Pass →
              </button>
            </div>
          ))}
        </div>
      </CalmCard>
      <div className="grid md:grid-cols-2 gap-4">
        <CalmCard>
          <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white mb-4">
            Who helped most
          </h2>
          <div className="grid grid-cols-4 gap-3 items-end h-40">
            {calm.familyMembers.map((m, i) => (
              <div key={m.id} className="flex flex-col items-center gap-1.5 h-full justify-end group">
                <span className="font-mono-num text-xs font-bold">{m.helpedCount}</span>
                <div
                  className="w-full rounded-t-2xl animate-bar-rise transition-transform duration-200 group-hover:scale-x-105"
                  style={{
                    height: `${Math.max(18, (m.helpedCount / maxHelped) * 100)}%`,
                    backgroundColor: m.color,
                    animationDelay: `${i * 75}ms`,
                  }}
                />
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{m.name}</span>
              </div>
            ))}
          </div>
        </CalmCard>

        <CalmCard className="flex flex-col items-center text-center">
          <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white mb-1">
            Chore wheel
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Nobody wants the bathroom — let the wheel decide.
          </p>
          <div className="relative my-2 pt-2">
            <ConfettiBurst trigger={wheelBurst} count={18} radius={74} />
            {/* Crisp top pointer pin */}
            <div className="absolute -top-0.5 left-1/2 -translate-x-1/2 z-10 w-0 h-0 border-l-[7px] border-r-[7px] border-t-[12px] border-l-transparent border-r-transparent border-t-slate-900 dark:border-t-white drop-shadow-sm" />
            <div
              className="w-38 h-38 rounded-full border-4 border-white shadow-xl overflow-hidden"
              style={{
                transform: `rotate(${wheelAngle}deg)`,
                transition: 'transform 2200ms cubic-bezier(0.17, 0.85, 0.25, 1)',
                background: `conic-gradient(${calm.wheelOptions
                  .map((_, i) => {
                    const start = (i * 360) / calm.wheelOptions.length;
                    const end = ((i + 1) * 360) / calm.wheelOptions.length;
                    return `${wheelColors[i % wheelColors.length]} ${start}deg ${end}deg`;
                  })
                  .join(', ')})`,
              }}
            />
            <button
              type="button"
              onClick={spinWheel}
              className="absolute inset-0 m-auto mt-[calc(50%-18px)] w-12 h-12 rounded-full bg-white text-slate-900 text-xs font-bold shadow-md hover:scale-105 active:scale-95 transition-transform cursor-pointer"
            >
              Spin!
            </button>
          </div>
          {wheelWinner && (
            <p className="mt-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
              Selected: {wheelWinner}
            </p>
          )}
        </CalmCard>
      </div></>}
    {view==='Lists' && (
        <CalmCard>
          <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
            <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">
              Shared lists
            </h2>
            <div className="flex p-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
              {(['chores', 'groceries'] as const).filter(t=>sharedTabOpts.has(t)).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSharedTab(t)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold capitalize cursor-pointer ${
                    sharedTab === t ? 'bg-blue-600 text-white' : 'text-slate-500'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <form onSubmit={addSharedItem} className="flex gap-2 mb-3">
            <input id="family-item" aria-label="New list item"
              type="text"
              value={newShared}
              onChange={(e) => setNewShared(e.target.value)}
              placeholder={`Add to ${sharedTab}...`}
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="px-3 rounded-xl bg-slate-900 dark:bg-blue-600 text-white flex items-center cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>
          <AnimatePresence mode="wait">
            <motion.div
              key={sharedTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="divide-y divide-slate-100 dark:divide-slate-800"
            >
              {!filteredShared.length && <p>Nothing on this list yet.</p>}
              {filteredShared.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onUpdateCalm((c) => ({
                      ...c,
                      sharedList: c.sharedList.map((s) =>
                        s.id === item.id ? { ...s, done: !s.done } : s
                      ),
                    }))
                  }
                  className="w-full py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-all ${
                        item.done ? 'bg-emerald-500 border-emerald-500 text-white animate-check-pop' : 'border-slate-300 group-hover:scale-110'
                      }`}
                    >
                      {item.done && <Check className="w-3 h-3" />}
                    </span>
                    <span className={`text-sm truncate transition-colors ${item.done ? 'line-through text-slate-400' : ''}`}>
                      {item.text}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">{item.assignee}</span>
                </button>
              ))}
            </motion.div>
          </AnimatePresence>
        </CalmCard>
    )}
    {view==='Birthdays' && (
        <CalmCard>
          <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2 mb-4">
            <Cake className="w-5 h-5 text-amber-500" />
            Birthdays
          </h2>
          <div className="space-y-3">
            {!nextBirthday && <p>No birthdays listed.</p>}
          {[...calm.birthdays].sort((a,b)=>a.daysAway-b.daysAway).map((b) => (
              <div
                key={b.id}
                className="rounded-2xl bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-800/40 p-3.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {/* Small illustrated birthday cake */}
                    <svg viewBox="0 0 48 48" className="w-10 h-10 shrink-0">
                      <rect x="8" y="24" width="32" height="16" rx="4" fill="#f472b6" />
                      <rect x="8" y="24" width="32" height="7" rx="3" fill="#fbcfe8" />
                      <rect x="17" y="14" width="3" height="10" rx="1" fill="#fbbf24" />
                      <rect x="28" y="14" width="3" height="10" rx="1" fill="#fbbf24" />
                      <circle cx="18.5" cy="10.5" r="5" fill="#fb923c" opacity="0.28" className="animate-sun-halo" />
                      <circle cx="29.5" cy="10.5" r="5" fill="#fb923c" opacity="0.28" className="animate-sun-halo" style={{ animationDelay: '-0.8s' }} />
                      <ellipse cx="18.5" cy="10.5" rx="2.3" ry="3.4" fill="#f97316" className="animate-flame" />
                      <ellipse cx="29.5" cy="10.5" rx="2.3" ry="3.4" fill="#f97316" className="animate-flame" style={{ animationDelay: '-0.35s' }} />
                    </svg>
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">{b.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {b.dateLabel} · turns {b.turning}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-num text-2xl font-bold text-amber-600 dark:text-amber-400">
                      {b.daysAway}
                    </div>
                    <div className="text-[10px] text-slate-400">days</div>
                  </div>
                </div>
                {b.gifts.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-amber-200/60 dark:border-amber-800/40 space-y-1.5">
                    {b.gifts.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() =>
                          onUpdateCalm((c) => ({
                            ...c,
                            birthdays: c.birthdays.map((bd) =>
                              bd.id !== b.id
                                ? bd
                                : {
                                    ...bd,
                                    gifts: bd.gifts.map((gf) =>
                                      gf.id === g.id ? { ...gf, done: !gf.done } : gf
                                    ),
                                  }
                            ),
                          }))
                        }
                        className="flex items-center gap-2 text-xs text-left cursor-pointer"
                      >
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center ${
                            g.done ? 'bg-amber-500 border-amber-500 text-white' : 'border-amber-400'
                          }`}
                        >
                          {g.done && <Check className="w-3 h-3" />}
                        </span>
                        <span className={g.done ? 'line-through text-slate-400' : ''}>{g.text}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </CalmCard>
    )}
    {view==='Care' && <div className="grid md:grid-cols-2 gap-4">
        <CalmCard>
          <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2 mb-1">
            <HeartHandshake className="w-5 h-5 text-blue-500" />
            Keep in touch
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Bubbles grow the longer it&apos;s been — tap to log a call.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 py-4">
            {calm.contacts.map((ct, idx) => {
              const sz = Math.min(108, Math.max(72, 62 + ct.daysSince * 3));
              return (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => {
                    onUpdateCalm((c) => ({
                      ...c,
                      contacts: c.contacts.map((x) =>
                        x.id === ct.id ? { ...x, daysSince: 0 } : x
                      ),
                    }));
                    toast(`Logged chat with ${ct.name}`);
                  }}
                  className="animate-float-bubble rounded-full text-white flex flex-col items-center justify-center shadow-lg hover:scale-110 transition-transform cursor-pointer"
                  style={{
                    width: sz,
                    height: sz,
                    background: `radial-gradient(circle at 30% 25%, rgba(255,255,255,0.28), transparent 58%), ${ct.color}`,
                    animationDelay: `${idx * -0.9}s`,
                  }}
                >
                  <span className="text-sm font-bold">{ct.name}</span>
                  <span className="text-[10px] opacity-90 tabular-nums">
                    {ct.daysSince === 0 ? 'Today' : `${ct.daysSince}d ago`}
                  </span>
                </button>
              );
            })}
          </div>
        </CalmCard>

        <CalmCard>
          <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2 mb-1">
            <Droplets className="w-5 h-5 text-emerald-500" />
            Plants
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            {calm.plants.filter((p) => p.daysUntilWater === 0).length} thirsty · tap a pot to water it.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {calm.plants.map((p) => {
              const thirsty = p.daysUntilWater === 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => waterPlant(p.id)}
                  className={`relative rounded-2xl border p-3 text-center transition-all cursor-pointer hover:scale-[1.03] active:scale-95 ${
                    thirsty
                      ? 'border-amber-300 bg-amber-50/70 dark:border-amber-700 dark:bg-amber-950/30'
                      : 'border-slate-200 dark:border-slate-700 bg-emerald-50/50 dark:bg-emerald-950/20'
                  }`}
                >
                  {wateredId === p.id && (
                    <span
                      aria-hidden="true"
                      className="animate-coin-pop absolute left-1/2 top-4 z-20 px-2 py-0.5 rounded-full bg-sky-500 text-white text-[10px] font-bold shadow-md"
                    >
                      💧
                    </span>
                  )}
                  <svg viewBox="0 0 60 68" className="w-12 h-14 mx-auto">
                    <g className="animate-sway" style={{ animationDelay: `${p.intervalDays * -0.4}s` }}>
                      <ellipse cx="30" cy="24" rx="10" ry="16" fill={p.color} />
                      <ellipse cx="20" cy="28" rx="8" ry="13" transform="rotate(-28 20 28)" fill={p.color} opacity="0.88" />
                      <ellipse cx="40" cy="28" rx="8" ry="13" transform="rotate(28 40 28)" fill={p.color} opacity="0.88" />
                    </g>
                    <polygon points="16,42 44,42 39,64 21,64" fill="#d97706" />
                    <rect x="14" y="39" width="32" height="5" rx="2" fill="#b45309" />
                  </svg>
                  <div className="text-xs font-bold text-slate-900 dark:text-white mt-1">{p.name}</div>
                  <div className={`text-[10px] font-semibold ${thirsty ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {thirsty ? 'Thirsty!' : `In ${p.daysUntilWater}d`}
                  </div>
                </button>
              );
            })}
          </div>
        </CalmCard>
    </div>}
    {view==='People' && (
      <CalmCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
              <Phone className="w-4 h-4 text-rose-500" /> Family contacts
            </h2>
            <p className="text-xs text-slate-500">
              Parents, siblings, relatives &amp; close contacts — phones, birthdays, anniversaries, medical details, travel &amp; gift reminders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddProfile((v) => !v)}
            className="px-3 py-1.5 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> {showAddProfile?'Close form':'Add profile'}
          </button>
        </div>

        {showAddProfile && (
          <form onSubmit={addFamilyProfile} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              <input id="kin-name" required value={pfName} onChange={(e) => setPfName(e.target.value)} placeholder="Name" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
              <select value={pfRelation} onChange={(e) => setPfRelation(e.target.value as FamilyProfile['relation'])} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                <option value="Parent">Parent</option>
                <option value="Sibling">Sibling</option>
                <option value="Relative">Relative</option>
                <option value="Close contact">Close contact</option>
                <option value="Partner">Partner</option>
                <option value="Child">Child</option>
              </select>
              <input value={pfPhone} onChange={(e) => setPfPhone(e.target.value)} placeholder="Phone number" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
              <label className="text-slate-500">Birthday<input type="date" value={pfBday} onChange={(e) => setPfBday(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white" /></label>
              <label className="text-slate-500">Anniversary<input type="date" value={pfAnniv} onChange={(e) => setPfAnniv(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white" /></label>
              <input value={pfGift} onChange={(e) => setPfGift(e.target.value)} placeholder="Gift reminder" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 self-end" />
              <input value={pfMed} onChange={(e) => setPfMed(e.target.value)} placeholder="Medical details (blood group, notes)" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
              <input value={pfTravel} onChange={(e) => setPfTravel(e.target.value)} placeholder="Travel info" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
              <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 self-center">
                <input type="checkbox" checked={pfEmergency} onChange={(e) => setPfEmergency(e.target.checked)} />
                Emergency contact
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddProfile(false)} className="px-3 py-1.5 text-xs text-slate-500">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer">Save Profile</button>
            </div>
          </form>
        )}

        <input className="w-full border rounded-xl px-3" type="search" placeholder="Find a name, relation or phone" aria-label="Search family contacts" value={search} onChange={e=>setSearch(e.target.value)}/>
        {!visibleProfiles.length && <p>{search?'No matching contacts.':'Add a profile to start your directory.'}</p>}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleProfiles.map((p) => (
            <div key={p.id} className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-900/40 space-y-1.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    {p.name}
                    {p.isEmergency && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[9px] font-bold uppercase">
                        SOS
                      </span>
                    )}
                  </h3>
                  <p className="text-[11px] text-slate-500">{p.relation} · {p.phone && <a className="underline font-mono-num" href={'tel:'+p.phone.replace(/[^+0-9]/g,'')}>{p.phone}</a>}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateCalm((c) => ({ ...c, familyProfiles: (c.familyProfiles || []).filter((x) => x.id !== p.id) }))}
                  className="text-slate-300 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {p.birthday && <p className="text-slate-600 dark:text-slate-300">Birthday: {p.birthday}</p>}
              {p.anniversary && <p className="text-slate-600 dark:text-slate-300">Anniversary: {p.anniversary}</p>}
              {p.medicalDetails && <p className="text-teal-700 dark:text-teal-300">Medical: {p.medicalDetails}</p>}
              {p.giftReminder && <p className="text-amber-700 dark:text-amber-300">Gift idea: {p.giftReminder}</p>}
              {p.travelInfo && <p className="text-slate-500">Travel: {p.travelInfo}</p>}
              {p.notes && <p className="text-slate-400 italic">{p.notes}</p>}
            </div>
          ))}
        </div>
      </CalmCard>
    )}
    </div>
  </div>;
}
