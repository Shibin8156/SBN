import {useContext} from 'react';
import {PrefContext} from './ViewChoices';
import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight, Bell, BookOpen, CalendarDays, ChartNoAxesCombined, ChevronLeft, ChevronRight,
  ClipboardCheck, Clock3, CupSoda, Droplet, FileDown, FolderHeart, HeartPulse, History, House,
  LayoutDashboard, NotebookPen, Pill, Plus, ShieldAlert, Sparkles, TestTube2, Toilet, Waves,
} from 'lucide-react';
import type { EntryKind } from '../EntryForms';
import type { ScreenRoute } from '../HomeView';
import type { LifeCareStore } from '../../lib/types';
import {
  addDays, formatDateWithYear, formatDurationMin, formatTime12, getDayStats,
  getSortedCatheterisations, nowInKolkata, parseWhenToMinutes,
} from '../../lib/calculations';
import { DisclaimerBanner } from '../UiPrimitives';
import { CareArtwork } from './CareArtwork';
import './DiaryPanel.css';

interface Props {
  route: ScreenRoute;
  onNavigate: (route: ScreenRoute) => void;
  store: LifeCareStore;
  selectedDate: string;
  onChangeDate: (date: string) => void;
  onLog: (kind: EntryKind) => void;
}

const entries = [
  { kind:'urine', label:'Cath / Urine', Icon:TestTube2, color:'#f18a19' },
  { kind:'water', label:'Fluid', Icon:CupSoda, color:'#198ae6' },
  { kind:'leak', label:'Leak', Icon:Droplet, color:'#ed5079' },
  { kind:'bowel', label:'Bowel', Icon:Toilet, color:'#8451df' },
  { kind:'dose', label:'Medicine', Icon:Pill, color:'#05a27d' },
  { kind:'checkin', label:'Check-in', Icon:ClipboardCheck, color:'#ef6941' },
  { kind:'sediment', label:'Sediment', Icon:Waves, color:'#536be1' },
] as const;

const tabs = [
  { key:'home', label:'Home', Icon:House },
  { key:'dashboard', label:'Dashboard', Icon:LayoutDashboard },
  { key:'report', label:'Reports', Icon:FileDown },
  { key:'insights', label:'Insights', Icon:Sparkles },
  { key:'records', label:'Records', Icon:FolderHeart },
] as const;

const tools = [
  { route:'reminders', title:'Reminders', Icon:Bell, color:'#e6831d' },
  { route:'notes', title:'Quick notes', Icon:NotebookPen, color:'#365ad0' },
  { route:'health-charts', title:'Health charts', Icon:ChartNoAxesCombined, color:'#0b9f85' },
  { route:'diary-history', title:'Diary history', Icon:History, color:'#048ac7' },
  { route:'bible', title:'Bible reading', Icon:BookOpen, color:'#974ec7' },
  { route:'emergency', title:'Emergency card', Icon:ShieldAlert, color:'#ed456b' },
] as const;

const tint = (color: string) => ({ '--diary-tint':color } as React.CSSProperties);

export function DiaryPanel(props: Props) {
  const { route, onNavigate, selectedDate, onChangeDate, onLog } = props;
  const [now, setNow] = useState(nowInKolkata);
  const [logging, setLogging] = useState(false);
  const reduce = useReducedMotion();
  const prefs=useContext(PrefContext);
  const allowed=(key:string)=>Reflect.get(prefs,key)!==false;
  const home = route === 'home';
  const isToday = selectedDate === now.date;
  const activeTab = ['bladder-reports','patterns','diary-history'].includes(route) ? 'report'
    : tabs.some(tab => tab.key === route) ? route : 'home';

  useEffect(() => {
    const refresh = () => setNow(nowInKolkata());
    const id = window.setInterval(refresh, 30000);
    window.addEventListener('focus',refresh);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus',refresh);
    };
  }, []);
  useEffect(() => { setLogging(false); }, [route]);

  return (
    <div className="diary-panel">
      {home ? (
        <section className="diary-banner" aria-label="LifeCare diary">
          <CareArtwork />
          <div className="diary-intro">
            <div><HeartPulse size={16} /> Personal diary</div>
            <h1>LifeCare</h1>
          </div>
          <div className="diary-date">
            <button type="button" aria-label="Previous day" onClick={() => onChangeDate(addDays(selectedDate,-1))}><ChevronLeft /></button>
            <label>
              <CalendarDays size={16}/>
              <span key={selectedDate} aria-live="polite">{formatDateWithYear(selectedDate)}</span>
              <input type="date" aria-label="Choose diary date" value={selectedDate}
                onClick={e => { if (e.currentTarget.showPicker) { e.preventDefault(); e.currentTarget.showPicker(); } }}
                onChange={e => { if (e.target.value) onChangeDate(e.target.value); }}/>
            </label>
            <button type="button" aria-label="Next day" onClick={() => onChangeDate(addDays(selectedDate,1))}><ChevronRight /></button>
            {!isToday && <button type="button" className="diary-reset" onClick={() => onChangeDate(now.date)}>Today</button>}
          </div>
        </section>
      ) : (
        <div className="diary-subheading">
          <button type="button" onClick={() => onNavigate('home')}><ChevronLeft size={16} /> LifeCare</button>
          <button type="button" aria-expanded={logging} onClick={() => setLogging(v => !v)}>
            <Plus size={17} />Quick log
          </button>
        </div>
      )}

      {(home || logging) && (
        <section className="diary-log">
          <div className="diary-caption">
            <h2>Quick log</h2>
            <span>{isToday ? 'Today' : formatDateWithYear(selectedDate)}</span>
          </div>
          <div className="diary-actions">
            {entries.filter(t=>allowed("logs/"+t.kind)).map(({kind,label,Icon,color}) => (
              <button key={kind} type="button" style={tint(color)} aria-label={`Log ${label}`}
                onClick={() => kind === 'sediment' ? onNavigate('health-charts') : onLog(kind)}>
                <span><Icon /><i><Plus size={11} strokeWidth={3} /></i></span>
                {label}
              </button>
            ))}
          </div>
        </section>
      )}
      <nav className="diary-tabs" aria-label="LifeCare navigation">
        {tabs.filter(t=>allowed("diary/"+t.key)).map(({key,label,Icon}) => (
          <button key={key} type="button" onClick={() => onNavigate(key)}
            aria-current={activeTab === key ? 'page' : undefined}>
            {activeTab === key && <motion.span layoutId={reduce ? undefined : 'diary-tab'}
              className="diary-selected" transition={{ type:'spring', stiffness:420, damping:34 }} />}
            <Icon size={17}/><span>{label}</span>
          </button>
        ))}
      </nav>
      {home && <DiaryOverview {...props} now={now} />}
    </div>
  );
}

function DiaryOverview({ selectedDate, store, onNavigate, onLog, now }: Props & { now: ReturnType<typeof nowInKolkata> }) {
  const prefs=useContext(PrefContext);
  const allowed=(key:string)=>Reflect.get(prefs,key)!==false;
  const isToday = selectedDate === now.date;
  const caths = useMemo(() => getSortedCatheterisations(store), [store]);
  const stats = useMemo(() => getDayStats(store,selectedDate,caths), [store,selectedDate,caths]);
  const end = isToday ? now.when : selectedDate + 'T23:59';
  const last = caths.filter(row => row.when <= end).at(-1);
  const startMin = last ? parseWhenToMinutes(last.when) : null;
  const endMin = parseWhenToMinutes(end);
  const elapsed = startMin !== null && endMin !== null && endMin >= startMin ? endMin - startMin : null;
  const target = store.settings.targetH || 4;
  const over = elapsed !== null && elapsed > target * 60;

  const totals = [
    { key:'section-urine', title:'Catheterisations', value:stats.count ? `${stats.count} · ${stats.totalMl} ml` : 'No entry', action:entries[0] },
    { key:'section-water', title:'Fluids', value:stats.drinks.count ? `${stats.drinks.totalMl} / ${store.settings.waterGoal} ml` : 'No entry', action:entries[1] },
    { key:'section-leak', title:'Leaks', value:stats.leaks.length ? `${stats.leaks.length} logged` : 'No entry', action:entries[2] },
    { key:'section-medicine', title:'Medicine doses', value:stats.doses.length ? `${stats.doses.length} taken` : 'No entry', action:entries[4] },
    { key:'section-bowel', title:'Bowel', value:stats.bowels.length ? `${stats.bowels.length} logged` : 'No entry', action:entries[3] },
    { key:'dashboard', title:'Check-in', value:stats.checkin ? 'Recorded' : 'No entry', action:entries[5] },
  ] as const;

  return (
    <div className="diary-overview">
      <div className="diary-caption">
        <h2>{isToday ? 'Today’s summary' : formatDateWithYear(selectedDate)}</h2>
        <button type="button" onClick={() => onNavigate('dashboard')}>Full dashboard <ArrowUpRight size={15} /></button>
      </div>
      <div className="diary-overview-grid">
        <section className="diary-time" aria-label="Last catheterisation summary">
          <div className="diary-clock"><Clock3 size={30} /></div>
          <div className="diary-since">
            <span>{isToday ? 'Last catheterisation' : 'Latest by end of day'}</span>
            <strong key={selectedDate}>{!last ? 'No entry' : isToday && elapsed !== null ? formatDurationMin(elapsed) + ' ago' : formatTime12(last.when)}</strong>
            {last && (
              <p>{formatDateWithYear(last.when.slice(0,10))} {isToday && '· ' + formatTime12(last.when)}
                {typeof last.ml === 'number' && ` · ${last.ml} ml`}
                {last.cls === 'routine' ? ' · Scheduled' : last.cls === 'extra' ? ' · Extra' : ''}
              </p>
            )}
            {over && <span className="diary-over">Over {target} h</span>}
          </div>
          <button type="button" onClick={() => onLog('urine')}><Plus size={16}/> Log cath</button>
        </section>
        <div className="diary-totals" aria-label="Daily totals">
          {totals.map(({key,title,value,action:{Icon,color}}) => (
            <button type="button" key={key} style={tint(color)} onClick={() => onNavigate(key)}>
              <span><Icon size={18} /></span><ArrowUpRight size={14}/>
              <small>{title}</small>
              <strong key={selectedDate}>{value}</strong>
            </button>
          ))}
        </div>
      </div>
      <DisclaimerBanner compact />
      <div className="diary-caption"><h2>Diary tools</h2></div>
      <div className="diary-tools">
        {tools.filter(t=>allowed("tools/"+t.route)).map(({route,title,color,Icon}) => (
          <button key={route} type="button" onClick={() => onNavigate(route)} style={tint(color)}>
            <span><Icon size={18}/></span>{title}<ChevronRight size={16}/>
          </button>
        ))}
      </div>
    </div>
  );
}
