import { choices, views } from './ViewChoices';
import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Car, BellRing, Lightbulb, ShoppingBag, Sofa, Gauge, ChevronDown, CalendarClock,
  Check,
  FileText,
  Fuel,
  Home,
  Phone,
  Plus,
  Sparkles,
  Trash2,
  Wrench,
  Zap,
} from 'lucide-react';
import type {
  CalmLifeState,
  HomeAppliance,
  HomeIdeaItem,
  VehicleRecord,
} from '../../lib/calmLifeTypes';
import {
  computeHomeSummary,
  computeVehicleTotals,
  getApplianceTheme,
  getExpiryMeta,
} from '../../lib/homeVehicleHelpers';
import { AnimatedNumber, CalmCard, CalmSectionHeader, ConfettiBurst, ProgressRing } from './CalmPrimitives';
import {
  AnimatedEmptyScene,
  ApplianceIconTile,
  HomeHeroBanner,
  VehicleCheckpointDial,
  VehicleHeroBanner,
  VehicleSpendBar,
} from './HomeVehicleVisuals';

import './HomeGarage.css';

const TAB_SLIDE = {
  enter: (dir: number) => ({ opacity: 0, x: dir >= 0 ? 28 : -28, scale: 0.992 }),
  center: { opacity: 1, x: 0, scale: 1 },
  exit: (dir: number) => ({ opacity: 0, x: dir >= 0 ? -24 : 24, scale: 0.992 }),
};

export function CalmHomeVehicleView({
  calm,
  onChange,
}: {
  calm: CalmLifeState;
  onChange: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
}) {
  const [subTabRaw, setSubTab] = useState<'home' | 'vehicle'>('home');
  const subTabOpts=choices(calm,"home");
  const subTab=subTabOpts.pick(subTabRaw);
  const [expanded, setExpanded] = useState(false);
  const [direction, setDirection] = useState(1);
  const [ideaFilterRaw, setIdeaFilter] = useState<'all' | 'idea' | 'purchase'>('all');
  const ideaFilterOpts=choices(calm,"ideas");
  const ideaFilter=ideaFilterOpts.pick(ideaFilterRaw);
  const [confettiId, setConfettiId] = useState<{ id: string; tick: number } | null>(null);
  const [garagePulse, setGaragePulse] = useState(0);

  const appliances = calm.homeAppliances || [];
  const ideas = calm.homeIdeas || [];
  const vehicles = calm.vehicles || [];

  const homeSummary = useMemo(
    () => computeHomeSummary(appliances, ideas),
    [appliances, ideas]
  );

  const garageAgg = useMemo(() => {
    let totalFuel = 0;
    let totalRepair = 0;
    let alertCount = 0;
    for (const v of vehicles) {
      const t = computeVehicleTotals(v);
      totalFuel += t.fuel;
      totalRepair += t.repair;
      for (const dt of [v.insuranceExpiry, v.pollutionExpiry, v.serviceReminder, v.tyreReminder]) {
        const meta = getExpiryMeta(dt);
        if (meta && (meta.status === 'expired' || meta.status === 'soon')) alertCount++;
      }
    }
    return { totalFuel, totalRepair, alertCount };
  }, [vehicles]);

  const filteredIdeas = ideas.filter((i) => ideaFilter === 'all' || i.kind === ideaFilter);

  // Home appliance form
  const [showAddAppliance, setShowAddAppliance] = useState(false);
  const [apName, setApName] = useState('');
  const [apPurchase, setApPurchase] = useState(new Date().toISOString().slice(0, 10));
  const [apWarranty, setApWarranty] = useState('');
  const [apMaint, setApMaint] = useState('');
  const [apContact, setApContact] = useState('');
  const [apElectricity, setApElectricity] = useState('');
  const [apRepair, setApRepair] = useState('');
  const [apManual, setApManual] = useState('');

  // Home idea form
  const [ideaTitle, setIdeaTitle] = useState('');
  const [ideaKind, setIdeaKind] = useState<'idea' | 'purchase'>('idea');
  const [ideaCost, setIdeaCost] = useState('');

  // Vehicle form
  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [vhName, setVhName] = useState('');
  const [vhReg, setVhReg] = useState('');
  const [vhIns, setVhIns] = useState('');
  const [vhPuc, setVhPuc] = useState('');
  const [vhService, setVhService] = useState('');
  const [vhTyre, setVhTyre] = useState('');
  const [vhAcc, setVhAcc] = useState('');

  // Vehicle expense form
  const [expVehicleId, setExpVehicleId] = useState<string>(vehicles[0]?.id || '');
  const [expKind, setExpKind] = useState<'fuel' | 'repair'>('fuel');
  const [expAmount, setExpAmount] = useState('');
  const [expNote, setExpNote] = useState('');

  const switchTab = (next: 'home' | 'vehicle') => {
    if (next === subTab) return;
    setDirection(next === 'vehicle' ? 1 : -1);
    setSubTab(next);
  };

  const addAppliance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!apName.trim()) return;
    const item: HomeAppliance = {
      id: `ha-${Date.now()}`,
      name: apName.trim(),
      purchaseDate: apPurchase,
      warrantyExpiry: apWarranty || undefined,
      maintenanceReminder: apMaint || undefined,
      serviceContact: apContact.trim() || undefined,
      electricityNote: apElectricity.trim() || undefined,
      repairHistory: apRepair.trim() || undefined,
      manualNote: apManual.trim() || undefined,
    };
    onChange((prev) => ({ ...prev, homeAppliances: [item, ...(prev.homeAppliances || [])] }));
    setApName('');
    setApWarranty('');
    setApMaint('');
    setApContact('');
    setApElectricity('');
    setApRepair('');
    setApManual('');
    setShowAddAppliance(false);
  };

  const addIdea = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ideaTitle.trim()) return;
    const item: HomeIdeaItem = {
      id: `hi-${Date.now()}`,
      title: ideaTitle.trim(),
      kind: ideaKind,
      estimatedCost: ideaCost ? Number(ideaCost) : undefined,
      done: false,
    };
    onChange((prev) => ({ ...prev, homeIdeas: [item, ...(prev.homeIdeas || [])] }));
    setIdeaTitle('');
    setIdeaCost('');
  };

  const toggleIdea = (item: HomeIdeaItem) => {
    const nextDone = !item.done;
    onChange((prev) => ({
      ...prev,
      homeIdeas: (prev.homeIdeas || []).map((x) => (x.id === item.id ? { ...x, done: nextDone } : x)),
    }));
    if (nextDone) {
      setConfettiId({ id: item.id, tick: Date.now() });
    }
  };

  const addVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vhName.trim()) return;
    const v: VehicleRecord = {
      id: `vh-${Date.now()}`,
      name: vhName.trim(),
      registration: vhReg.trim() || '—',
      insuranceExpiry: vhIns || undefined,
      pollutionExpiry: vhPuc || undefined,
      serviceReminder: vhService || undefined,
      tyreReminder: vhTyre || undefined,
      accessories: vhAcc.trim() || undefined,
      serviceHistory: '',
      expenses: [],
    };
    onChange((prev) => ({ ...prev, vehicles: [v, ...(prev.vehicles || [])] }));
    setExpVehicleId(v.id);
    setVhName('');
    setVhReg('');
    setVhIns('');
    setVhPuc('');
    setVhService('');
    setVhTyre('');
    setVhAcc('');
    setShowAddVehicle(false);
  };

  const addVehicleExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = expVehicleId || vehicles[0]?.id;
    const amt = Number(expAmount);
    if (!targetId || !Number.isFinite(amt) || amt <= 0) return;
    onChange((prev) => ({
      ...prev,
      vehicles: (prev.vehicles || []).map((v) =>
        v.id === targetId
          ? {
              ...v,
              expenses: [
                {
                  id: `ve-${Date.now()}`,
                  date: new Date().toISOString().slice(0, 10),
                  kind: expKind,
                  amount: amt,
                  note: expNote.trim() || undefined,
                },
                ...v.expenses,
              ],
            }
          : v
      ),
    }));
    setExpAmount('');
    setExpNote('');
    setGaragePulse(Date.now());
  };

  const home = subTab === 'home';
  const dates = (home ? appliances.flatMap(a => [
    {name:a.name, label:'Warranty', date:a.warrantyExpiry},
    {name:a.name, label:'Service', date:a.maintenanceReminder}
  ]) : vehicles.flatMap(v => [
    {name:v.name, label:'Insurance', date:v.insuranceExpiry},
    {name:v.name, label:'Pollution check', date:v.pollutionExpiry},
    {name:v.name, label:'Service', date:v.serviceReminder},
    {name:v.name, label:'Tyres', date:v.tyreReminder}
  ])).filter(d => d.date && getExpiryMeta(d.date)).sort((a,b)=>a.date!.localeCompare(b.date!));
  const jump = (field:string) => requestAnimationFrame(()=>{
    const el=document.getElementById('hv-'+field);
    el?.focus({preventScroll:true});
    el?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  });
  function addRecord(){
    if(home) setShowAddAppliance(true); else setShowAddVehicle(true);
    jump('record');
  }
  function expense(kind:'fuel'|'repair'){
    if(!vehicles.length) return addRecord();
    setExpKind(kind);
    jump('amount');
  }
  const actions = home ? [
    {icon:Plus,label:'Appliance',run:addRecord},
    {icon:Lightbulb,label:'New idea',run:()=>{setIdeaKind('idea');setIdeaFilter('all');jump('idea')}},
    {icon:ShoppingBag,label:'Purchase',run:()=>{setIdeaKind('purchase');setIdeaFilter('all');jump('idea')}}
  ] : [
    {icon:Plus,label:'Vehicle',run:addRecord},
    {icon:Fuel,label:'Log fuel',run:()=>expense('fuel')},
    {icon:Wrench,label:'Repair',run:()=>expense('repair')}
  ];
  const shortcuts = <div className="hv-tools">
    <div className="hv-actions">
      {actions.map(({icon:Icon,label,run})=><button key={label} onClick={run}><span><Icon/></span>{label}</button>)}
      <button aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}><span><BellRing/></span>Dates</button>
    </div>
    <button className="hv-next" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
      <CalendarClock/><span>{dates.length ? <><strong>{dates[0].name}</strong> · {dates[0].label} · {getExpiryMeta(dates[0].date)?.label}</> : 'No reminders yet'}</span><ChevronDown/>
    </button>
    {expanded && <div className="hv-dates">{dates.length ? dates.map((d,i)=><div key={i}><span>{d.name} · {d.label}</span><time>{d.date}</time></div>) : <button onClick={addRecord}>Add {home?'an appliance':'a vehicle'} with a reminder →</button>}</div>}
  </div>;
  return (
    <div className="hv space-y-6 pb-10" data-zone={subTab}>
      <CalmSectionHeader
        title="Home & Car"
        subtitle="Warranties, maintenance and running costs."
        right={
          <div
            role="tablist"
            aria-label="Home and Vehicle sections"
            className="inline-flex rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-1 shadow-xs"
          >
            {([
              { key: 'home', label: 'Home', icon: Home, activeBg: 'bg-gradient-to-r from-emerald-600 to-teal-600' },
              { key: 'vehicle', label: 'Car & Garage', icon: Car, activeBg: 'bg-gradient-to-r from-blue-600 to-indigo-600' },
            ] as const).filter(t=>subTabOpts.has(t.key)).map(({ key, label, icon: Icon, activeBg }) => {
              const active = subTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {setExpanded(false); switchTab(key)}}
                  className={`relative px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'text-white' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="hvSubTabPill"
                      className={`absolute inset-0 rounded-full ${activeBg} shadow-sm`}
                      transition={{ type: 'spring', stiffness: 430, damping: 32 }}
                    />
                  )}
                  <Icon className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        }
      />

      <AnimatePresence mode="wait" custom={direction}>
        {subTab === 'home' ? (
          <motion.div
            key="home-tab"
            custom={direction}
            variants={TAB_SLIDE}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6"
          >
            <div className="hv-scene"><HomeHeroBanner summary={homeSummary} /><Sofa aria-hidden/></div>
            {shortcuts}

            {/* Appliances & Warranties */}
            <CalmCard>
              <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
                <div>
                  <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-emerald-500" /> Appliances &amp; Warranties
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Purchase dates, warranty rings, repairs, manuals, and electricity notes.
                  </p>
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setShowAddAppliance((v) => !v)}
                  className="px-4 py-2 rounded-full text-xs font-semibold bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-105 text-white shadow-sm shadow-emerald-600/20 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showAddAppliance ? 'Close form' : 'Add Appliance'}
                </motion.button>
              </div>

              <AnimatePresence initial={false}>
                {showAddAppliance && (
                  <motion.form
                    key="add-appliance-form"
                    initial={{ opacity: 0, y: -8, scale: 0.99 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.99 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    onSubmit={addAppliance}
                    className="mb-5 p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50 space-y-3"
                  >
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <input required id="hv-record" value={apName} onChange={(e) => setApName(e.target.value)} placeholder="Appliance name (e.g. Living Room AC)" className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm self-end" />
                      <label className="text-xs text-slate-500 dark:text-slate-400">
                        Purchase date
                        <input type="date" value={apPurchase} onChange={(e) => setApPurchase(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white" />
                      </label>
                      <label className="text-xs text-slate-500 dark:text-slate-400">
                        Warranty expiry
                        <input type="date" value={apWarranty} onChange={(e) => setApWarranty(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white" />
                      </label>
                      <label className="text-xs text-slate-500 dark:text-slate-400">
                        Maintenance reminder
                        <input type="date" value={apMaint} onChange={(e) => setApMaint(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white" />
                      </label>
                      <input value={apContact} onChange={(e) => setApContact(e.target.value)} placeholder="Service contact / phone" className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm self-end" />
                      <input value={apElectricity} onChange={(e) => setApElectricity(e.target.value)} placeholder="Electricity / efficiency note" className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm self-end" />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <input value={apRepair} onChange={(e) => setApRepair(e.target.value)} placeholder="Repair history" className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                      <input value={apManual} onChange={(e) => setApManual(e.target.value)} placeholder="Manual location / note" className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setShowAddAppliance(false)} className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer">Cancel</button>
                      <button type="submit" className="px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer">Save appliance</button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>

              {appliances.length === 0 ? (
                <AnimatedEmptyScene kind="home" text="No appliances added yet — add one to track its warranty and service dates." />
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  <AnimatePresence initial={false}>
                    {appliances.map((ap, idx) => {
                      const theme = getApplianceTheme(ap.name, idx);
                      const wb = getExpiryMeta(ap.warrantyExpiry);
                      const mb = getExpiryMeta(ap.maintenanceReminder);
                      const ringColor =
                        wb?.status === 'expired'
                          ? '#f43f5e'
                          : wb?.status === 'soon'
                          ? '#f59e0b'
                          : theme.ringColor;

                      return (
                        <motion.article
                          key={ap.id}
                          layout
                          initial={{ opacity: 0, y: 12, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.24), ease: [0.22, 1, 0.36, 1] }}
                          whileHover={{ y: -2 }}
                          className={`group p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/45 ${theme.borderHoverClass} transition-colors space-y-3`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <ApplianceIconTile theme={theme} />
                              <div className="min-w-0">
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">{ap.name}</h3>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                  Bought {ap.purchaseDate}
                                  {wb ? ` · ${wb.label}` : ''}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {wb && (
                                <ProgressRing value={wb.ringPct} max={1} size={34} stroke={3.5} color={ringColor}>
                                  <span className="font-mono-num text-[8px] font-bold text-slate-700 dark:text-slate-200">
                                    {wb.status === 'expired' ? '!' : `${Math.min(99, Math.max(0, Math.round(wb.daysLeft / 30)))}m`}
                                  </span>
                                </ProgressRing>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onChange((prev) => ({
                                    ...prev,
                                    homeAppliances: (prev.homeAppliances || []).filter((x) => x.id !== ap.id),
                                  }))
                                }
                                aria-label={`Delete '${ap.name}'`}
                                className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 opacity-60 group-hover:opacity-100 transition-all cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {(wb || mb) && (
                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium">
                              {wb && (
                                <span
                                  className={
                                    wb.status === 'expired'
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : wb.status === 'soon'
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-emerald-600 dark:text-emerald-400'
                                  }
                                >
                                  Warranty · {wb.label}
                                </span>
                              )}
                              {mb && (
                                <span className="text-sky-600 dark:text-sky-400 tabular-nums">
                                  Service · {ap.maintenanceReminder}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                            {ap.serviceContact && (
                              <p className="flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                <span>{ap.serviceContact}</span>
                              </p>
                            )}
                            {ap.repairHistory && (
                              <p className="flex items-center gap-1.5">
                                <Wrench className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                <span>{ap.repairHistory}</span>
                              </p>
                            )}
                            {ap.electricityNote && (
                              <p className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                <Zap className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                                <span>{ap.electricityNote}</span>
                              </p>
                            )}
                            {ap.manualNote && (
                              <p className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                <FileText className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                                <span>{ap.manualNote}</span>
                              </p>
                            )}
                          </div>
                        </motion.article>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </CalmCard>

            {/* Home Improvements & Purchases */}
            <CalmCard>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" /> Improvements &amp; Purchases
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {homeSummary.doneIdeas} of {homeSummary.totalIdeas} completed
                    {homeSummary.pendingBudget > 0 ? (
                      <> · Estimated remaining <span className="font-semibold text-amber-600 dark:text-amber-400">$<AnimatedNumber value={homeSummary.pendingBudget} /></span></>
                    ) : null}
                  </p>
                </div>

                <div className="inline-flex items-center p-1 rounded-full bg-slate-100 dark:bg-slate-800">
                  {(['all', 'idea', 'purchase'] as const).filter(ideaFilterOpts.has).map((k) => {
                    const active = ideaFilter === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setIdeaFilter(k)}
                        className={`relative px-3 py-1 rounded-full text-[11px] font-semibold capitalize cursor-pointer transition-colors ${
                          active ? 'text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="homeIdeaFilter"
                            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                            className="absolute inset-0 rounded-full bg-amber-500"
                          />
                        )}
                        <span className="relative z-10">{k}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Animated completion bar */}
              {homeSummary.totalIdeas > 0 && (
                <div className="mb-4 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: homeSummary.ideasPct / 100 }}
                    transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                    style={{ transformOrigin: 'left center' }}
                    className="h-full w-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 progress-shimmer"
                  />
                </div>
              )}

              <form onSubmit={addIdea} className="flex flex-col sm:flex-row gap-2 mb-4">
                <input id="hv-idea" value={ideaTitle} onChange={(e) => setIdeaTitle(e.target.value)} placeholder="Add idea or household purchase..." className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40" />
                <select value={ideaKind} onChange={(e) => setIdeaKind(e.target.value as 'idea' | 'purchase')} aria-label="Item type" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm">
                  <option value="idea">Improvement Idea</option>
                  <option value="purchase">Household Purchase</option>
                </select>
                <input type="number" min={0} value={ideaCost} onChange={(e) => setIdeaCost(e.target.value)} placeholder="Est. $" className="sm:w-28 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm font-mono-num" />
                <motion.button type="submit" whileTap={{ scale: 0.95 }} className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer">Add</motion.button>
              </form>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                <AnimatePresence initial={false}>
                  {filteredIdeas.map((item) => (
                    <motion.div
                      key={item.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -16 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                      className="group py-2.5 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => toggleIdea(item)}
                        className="relative flex items-center gap-3 text-left min-w-0 cursor-pointer"
                      >
                        <span className="relative">
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                              item.done
                                ? 'bg-emerald-500 border-emerald-500 text-white animate-check-pop'
                                : 'border-slate-300 dark:border-slate-600 hover:border-emerald-400'
                            }`}
                          >
                            {item.done && <Check className="w-3 h-3" />}
                          </span>
                          {confettiId && confettiId.id === item.id && (
                            <ConfettiBurst trigger={confettiId.tick} count={10} radius={32} />
                          )}
                        </span>
                        <span className={`text-sm truncate ${item.done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}>
                          {item.title}
                        </span>
                        <span className={`text-[11px] font-medium shrink-0 capitalize ${item.kind === 'idea' ? 'text-amber-600 dark:text-amber-400' : 'text-sky-600 dark:text-sky-400'}`}>
                          {item.kind}
                        </span>
                      </button>
                      <div className="flex items-center gap-3 shrink-0">
                        {item.estimatedCost ? (
                          <span className="font-mono-num text-xs font-semibold text-slate-600 dark:text-slate-300">
                            ${item.estimatedCost}
                          </span>
                        ) : null}
                        <button
                          type="button"
                          onClick={() =>
                            onChange((prev) => ({
                              ...prev,
                              homeIdeas: (prev.homeIdeas || []).filter((x) => x.id !== item.id),
                            }))
                          }
                          aria-label={`Delete '${item.title}'`}
                          className="text-slate-400 hover:text-rose-500 opacity-50 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </CalmCard>
          </motion.div>
        ) : (
          <motion.div
            key="vehicle-tab"
            custom={direction}
            variants={TAB_SLIDE}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6"
          >
            <div className="hv-scene"><VehicleHeroBanner
              vehicleCount={vehicles.length}
              totalFuel={garageAgg.totalFuel}
              totalRepair={garageAgg.totalRepair}
              alertCount={garageAgg.alertCount}
            /><Gauge aria-hidden/></div>
            {shortcuts}

            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {vehicles.length} {vehicles.length === 1 ? 'vehicle' : 'vehicles'} in garage
                {garageAgg.alertCount > 0 ? (
                  <span className="text-amber-600 dark:text-amber-400 font-medium"> · {garageAgg.alertCount} upcoming reminders</span>
                ) : null}
              </p>
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => setShowAddVehicle((v) => !v)}
                className="px-4 py-2 rounded-full text-xs font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-105 text-white shadow-sm shadow-blue-600/20 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {showAddVehicle ? 'Close form' : 'Add Vehicle'}
              </motion.button>
            </div>

            <AnimatePresence initial={false}>
              {showAddVehicle && (
                <motion.div
                  key="add-vehicle-form"
                  initial={{ opacity: 0, y: -8, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.99 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  <CalmCard>
                    <form onSubmit={addVehicle} className="space-y-3">
                      <h2 className="font-serif-editorial text-lg font-medium text-slate-900 dark:text-white">New Vehicle Record</h2>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <input required id="hv-record" value={vhName} onChange={(e) => setVhName(e.target.value)} placeholder="Vehicle name (e.g. Honda Civic)" className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm self-end" />
                        <input value={vhReg} onChange={(e) => setVhReg(e.target.value)} placeholder="Registration number" className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm font-mono self-end" />
                        <input value={vhAcc} onChange={(e) => setVhAcc(e.target.value)} placeholder="Accessories list" className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm self-end" />
                        <label className="text-xs text-slate-500">Insurance expiry<input type="date" value={vhIns} onChange={(e) => setVhIns(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm text-slate-900 dark:text-white" /></label>
                        <label className="text-xs text-slate-500">Pollution cert expiry<input type="date" value={vhPuc} onChange={(e) => setVhPuc(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm text-slate-900 dark:text-white" /></label>
                        <label className="text-xs text-slate-500">Next service<input type="date" value={vhService} onChange={(e) => setVhService(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm text-slate-900 dark:text-white" /></label>
                        <label className="text-xs text-slate-500">Tyre replacement<input type="date" value={vhTyre} onChange={(e) => setVhTyre(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm text-slate-900 dark:text-white" /></label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setShowAddVehicle(false)} className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer">Cancel</button>
                        <button type="submit" className="px-4 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer">Save Vehicle</button>
                      </div>
                    </form>
                  </CalmCard>
                </motion.div>
              )}
            </AnimatePresence>

            {vehicles.length === 0 ? (
              <CalmCard>
                <AnimatedEmptyScene kind="car" text="Your garage is empty — add a vehicle to track insurance, PUC, service, and fuel." />
              </CalmCard>
            ) : (
              <div className="space-y-5">
                {vehicles.map((v, idx) => {
                  const totals = computeVehicleTotals(v);
                  return (
                    <motion.div
                      key={v.id}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.28, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <CalmCard className="space-y-5">
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div className="flex items-center gap-3">
                            <motion.span
                              whileHover={{ scale: 1.08, rotate: -3 }}
                              className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/25 flex items-center justify-center shrink-0"
                            >
                              <Car className="w-5 h-5" />
                            </motion.span>
                            <div>
                              <h3 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white leading-tight">
                                {v.name}
                              </h3>
                              <p className="text-xs text-slate-500 font-mono tracking-wide mt-0.5">
                                {v.registration}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="text-right tabular-nums">
                              <div className="text-[11px] text-slate-400">Total spend</div>
                              <div className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
                                $<AnimatedNumber value={Math.round(totals.total)} />
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onChange((prev) => ({
                                  ...prev,
                                  vehicles: (prev.vehicles || []).filter((x) => x.id !== v.id),
                                }))
                              }
                              aria-label={`Delete '${v.name}'`}
                              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Animated Circular Health Checkpoints */}
                        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <VehicleCheckpointDial label="Insurance" dateIso={v.insuranceExpiry} meta={getExpiryMeta(v.insuranceExpiry)} accent="#10b981" />
                          <VehicleCheckpointDial label="Pollution Cert" dateIso={v.pollutionExpiry} meta={getExpiryMeta(v.pollutionExpiry)} accent="#0ea5e9" />
                          <VehicleCheckpointDial label="Service" dateIso={v.serviceReminder} meta={getExpiryMeta(v.serviceReminder)} accent="#8b5cf6" />
                          <VehicleCheckpointDial label="Tyre Check" dateIso={v.tyreReminder} meta={getExpiryMeta(v.tyreReminder)} accent="#f59e0b" />
                        </div>

                        <VehicleSpendBar totals={totals} />

                        {(v.accessories || v.serviceHistory) && (
                          <div className="grid sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300">
                            {v.accessories && (
                              <p><span className="font-semibold text-slate-800 dark:text-slate-100">Accessories:</span> {v.accessories}</p>
                            )}
                            {v.serviceHistory && (
                              <p><span className="font-semibold text-slate-800 dark:text-slate-100">Service history:</span> {v.serviceHistory}</p>
                            )}
                          </div>
                        )}

                        {v.expenses.length > 0 && (
                          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                              <Fuel className="w-3.5 h-3.5 text-amber-500" /> Recent Fuel &amp; Repair Logs
                            </p>
                            <div className="space-y-1.5">
                              <AnimatePresence initial={false}>
                                {v.expenses.slice(0, 6).map((ex) => (
                                  <motion.div
                                    key={ex.id}
                                    layout
                                    initial={{ opacity: 0, x: -8 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: 16 }}
                                    className="group flex items-center justify-between text-xs py-1.5 px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/45"
                                  >
                                    <span className="text-slate-700 dark:text-slate-200 flex items-center gap-2 min-w-0">
                                      <span
                                        className={`w-2 h-2 rounded-full shrink-0 ${
                                          ex.kind === 'fuel' ? 'bg-amber-500' : 'bg-indigo-500'
                                        }`}
                                      />
                                      <span className="font-mono-num text-slate-400 shrink-0">{ex.date}</span>
                                      <span className="capitalize font-medium truncate">
                                        {ex.kind}{ex.note ? ` · ${ex.note}` : ''}
                                      </span>
                                    </span>
                                    <span className="flex items-center gap-2 shrink-0">
                                      <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                                        ${ex.amount.toFixed(2)}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onChange((prev) => ({
                                            ...prev,
                                            vehicles: (prev.vehicles || []).map((car) =>
                                              car.id === v.id
                                                ? { ...car, expenses: car.expenses.filter((item) => item.id !== ex.id) }
                                                : car
                                            ),
                                          }))
                                        }
                                        aria-label={`Delete ${ex.kind} log $${ex.amount.toFixed(2)}`}
                                        className="text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </span>
                                  </motion.div>
                                ))}
                              </AnimatePresence>
                            </div>
                          </div>
                        )}
                      </CalmCard>
                    </motion.div>
                  );
                })}
              </div>
            )}

            {vehicles.length > 0 && (
              <CalmCard className="relative overflow-hidden">
                {garagePulse > 0 && <ConfettiBurst trigger={garagePulse} count={12} radius={52} />}
                <h3 className="font-serif-editorial text-lg font-medium text-slate-900 dark:text-white mb-3">
                  Log Fuel or Repair Expense
                </h3>
                <form onSubmit={addVehicleExpense} className="flex flex-col sm:flex-row gap-2">
                  <select value={expVehicleId || vehicles[0]?.id} onChange={(e) => setExpVehicleId(e.target.value)} aria-label="Vehicle" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm">
                    {vehicles.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                  <select value={expKind} onChange={(e) => setExpKind(e.target.value as 'fuel' | 'repair')} aria-label="Expense type" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm">
                    <option value="fuel">Fuel</option>
                    <option value="repair">Repair / Service</option>
                  </select>
                  <input required type="number" step="0.01" min={0} id="hv-amount" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="Amount $" className="sm:w-28 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm font-mono-num" />
                  <input value={expNote} onChange={(e) => setExpNote(e.target.value)} placeholder="Note (e.g. Full tank)" className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm" />
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.95 }}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white text-xs font-semibold cursor-pointer shadow-sm"
                  >
                    Log
                  </motion.button>
                </form>
              </CalmCard>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
