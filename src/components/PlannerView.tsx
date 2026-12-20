import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookMarked,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  Plus,
  Trash2,
} from 'lucide-react';
import type { PlannerHabit, PlannerState, PlannerTask, VaultContact } from '../lib/lifeTypes';
import { uid } from '../lib/store';
import { addDays, formatDateShort, nowInKolkata } from '../lib/calculations';
import { computeHabitStreak } from '../lib/planner';
import { getTaskStage, moveTaskToStage, type TaskStage } from '../lib/agenda';
import { FocusTimerCard, formatHms, SegmentedPill } from './MotionWidgets';
import { safeCopyText } from './SectionReportView';

interface PlannerViewProps {
  planner: PlannerState;
  onChange: (next: PlannerState) => void;
  onToast: (msg: string) => void;
}

const STAGES: Array<{ id: TaskStage; label: string; color: string }> = [
  { id: 'todo', label: 'To do', color: 'var(--muted)' },
  { id: 'progress', label: 'In progress', color: 'var(--urine)' },
  { id: 'done', label: 'Done', color: 'var(--dose)' },
];

export function PlannerView({ planner, onChange, onToast }: PlannerViewProps) {
  const today = nowInKolkata().date;
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

  const [taskView, setTaskView] = useState<'list' | 'board'>('board');
  const [mobileStage, setMobileStage] = useState<TaskStage>('todo');
  const [mobileComposerOpen, setMobileComposerOpen] = useState(false);
  const [catFilter, setCatFilter] = useState<'All' | PlannerTask['category']>('All');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCat, setTaskCat] = useState<PlannerTask['category']>('Health');
  const [taskPrio, setTaskPrio] = useState<PlannerTask['priority']>('Normal');
  const [taskDue, setTaskDue] = useState('');

  const [habitTitle, setHabitTitle] = useState('');
  const [contactLabel, setContactLabel] = useState('');
  const [contactCat, setContactCat] = useState<VaultContact['category']>('Doctor');
  const [contactDetail, setContactDetail] = useState('');
  const [contactNote, setContactNote] = useState('');

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const item: PlannerTask = {
      id: uid(),
      title: taskTitle.trim(),
      category: taskCat,
      priority: taskPrio,
      status: 'todo',
      dueDate: taskDue || undefined,
      done: false,
      created: today,
    };
    onChange({ ...planner, tasks: [item, ...planner.tasks] });
    setTaskTitle('');
    setTaskDue('');
    onToast('Task added to To do');
  };

  const toggleTask = (id: string) => {
    onChange({
      ...planner,
      tasks: planner.tasks.map((t) =>
        t.id === id ? { ...t, done: !t.done, status: !t.done ? 'done' : 'todo' } : t
      ),
    });
  };

  const moveStage = (id: string, stage: TaskStage) => {
    onChange({
      ...planner,
      tasks: moveTaskToStage(planner.tasks, id, stage),
    });
    const label = STAGES.find((s) => s.id === stage)?.label || stage;
    onToast(`Moved task to ${label}`);
  };

  const addHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitTitle.trim()) return;
    const h: PlannerHabit = {
      id: uid(),
      title: habitTitle.trim(),
      completedDates: [],
    };
    onChange({ ...planner, habits: [...planner.habits, h] });
    setHabitTitle('');
    onToast('Habit added');
  };

  const toggleHabitDay = (habitId: string, dateKey: string) => {
    onChange({
      ...planner,
      habits: planner.habits.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.completedDates.includes(dateKey);
        return {
          ...h,
          completedDates: exists
            ? h.completedDates.filter((d) => d !== dateKey)
            : [...h.completedDates, dateKey],
        };
      }),
    });
  };

  const addContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactLabel.trim() || !contactDetail.trim()) return;
    const c: VaultContact = {
      id: uid(),
      label: contactLabel.trim(),
      category: contactCat,
      detail: contactDetail.trim(),
      note: contactNote.trim(),
    };
    onChange({ ...planner, contacts: [...planner.contacts, c] });
    setContactLabel('');
    setContactDetail('');
    setContactNote('');
    onToast('Saved to personal directory');
  };

  const handleLogSession = (label: string, seconds: number) => {
    const prev = planner.focusLogs || [];
    onChange({
      ...planner,
      focusLogs: [{ id: uid(), label, seconds, date: today }, ...prev].slice(0, 20),
    });
    onToast(`Logged ${formatHms(seconds)} · ${label}`);
  };

  const visibleTasks =
    catFilter === 'All'
      ? planner.tasks
      : planner.tasks.filter((t) => t.category === catFilter);

  const focusLogs = planner.focusLogs || [];

  return (
    <div className="space-y-4 sm:space-y-6 animate-view">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="hidden md:block">
          <h1 className="font-display text-2xl font-bold tracking-tight">Focus, Habits &amp; Directory</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Kanban task board, session timer, 7-day habit streaks, and quick-copy contacts
          </p>
        </div>

        <div className="flex items-center justify-between w-full md:w-auto gap-2">
          <SegmentedPill
            id="planner-view-mode"
            label="Task layout"
            value={taskView}
            onChange={setTaskView}
            options={[
              { id: 'board', label: 'Board' },
              { id: 'list', label: 'List' },
            ]}
          />
          <button
            type="button"
            onClick={() => setMobileComposerOpen((v) => !v)}
            className="md:hidden min-h-[42px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 accent-btn"
          >
            <Plus className="w-4 h-4" />
            {mobileComposerOpen ? 'Close' : 'New task'}
          </button>
        </div>
      </div>

      {/* Add Task Composer + Filter Bar */}
      <section
        className="rounded-2xl border p-3.5 sm:p-5 space-y-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <form onSubmit={addTask} className={`${mobileComposerOpen ? 'grid' : 'hidden md:grid'} grid-cols-1 md:grid-cols-12 gap-2`}>
          <input
            type="text"
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            placeholder="Add a task (e.g. Order catheters, Call clinic)"
            className="md:col-span-4 min-h-[42px] px-3 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
          <div className="grid grid-cols-2 md:contents gap-2">
            <select
              value={taskCat}
              onChange={(e) => setTaskCat(e.target.value as PlannerTask['category'])}
              className="md:col-span-2 min-h-[42px] px-2.5 rounded-xl border text-xs"
              style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <option>Health</option><option>Finance</option><option>Family</option><option>Personal</option>
            </select>
            <select
              value={taskPrio}
              onChange={(e) => setTaskPrio(e.target.value as PlannerTask['priority'])}
              className="md:col-span-2 min-h-[42px] px-2.5 rounded-xl border text-xs"
              style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <option>Normal</option><option>High</option>
            </select>
          </div>
          <input
            type="date"
            aria-label="Due date"
            value={taskDue}
            onChange={(e) => setTaskDue(e.target.value)}
            className="md:col-span-2 min-h-[42px] px-2.5 rounded-xl border text-xs"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
          <button
            type="submit"
            className="md:col-span-2 min-h-[42px] px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Plus className="w-4 h-4" />
            Add task
          </button>
        </form>

        <div className="flex items-center justify-between flex-wrap gap-2 pt-0.5">
          <SegmentedPill
            id="planner-cat-filter"
            label="Filter tasks by category"
            value={catFilter}
            onChange={setCatFilter}
            options={[
              { id: 'All', label: 'All' },
              { id: 'Health', label: 'Health' },
              { id: 'Finance', label: 'Finance' },
              { id: 'Family', label: 'Family' },
              { id: 'Personal', label: 'Personal' },
            ]}
          />
          <span className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
            {visibleTasks.length} {visibleTasks.length === 1 ? 'task' : 'tasks'}
          </span>
        </div>
      </section>

      {/* Mobile Stage Switcher for Kanban Board */}
      {taskView === 'board' && (
        <div className="md:hidden flex justify-center">
          <SegmentedPill
            id="mobile-planner-stage"
            label="Task stage"
            value={mobileStage}
            onChange={setMobileStage}
            options={STAGES.map((s) => ({
              id: s.id,
              label: `${s.label} (${visibleTasks.filter((t) => getTaskStage(t) === s.id).length})`,
            }))}
          />
        </div>
      )}

      {/* Kanban Board View */}
      {taskView === 'board' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          {STAGES.map((stage) => {
            const list = visibleTasks.filter((t) => getTaskStage(t) === stage.id);
            const showMobile = mobileStage === stage.id;
            return (
              <section
                key={stage.id}
                aria-label={`${stage.label} column`}
                className={`${showMobile ? 'block' : 'hidden md:block'} rounded-2xl border p-3.5 space-y-3 min-h-[200px] sm:min-h-[240px]`}
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center justify-between px-1">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: stage.color }} />
                    {stage.label}
                  </span>
                  <span className="text-xs font-mono-num" style={{ color: 'var(--muted)' }}>
                    {list.length}
                  </span>
                </div>

                {list.length === 0 ? (
                  <p
                    className="text-xs py-6 text-center rounded-xl border border-dashed"
                    style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                  >
                    No tasks here
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {list.map((t) => (
                      <motion.article
                        key={t.id}
                        layout
                        transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
                        className="p-3.5 rounded-xl border space-y-2.5"
                        style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span style={{ color: 'var(--muted)' }}>
                            {t.category} ·{' '}
                            <strong style={{ color: t.priority === 'High' && !t.done ? 'var(--leak)' : 'var(--muted)' }}>
                              {t.priority}
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => onChange({ ...planner, tasks: planner.tasks.filter((x) => x.id !== t.id) })}
                            aria-label={`Delete ${t.title}`}
                            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center"
                            style={{ color: 'var(--muted)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <p className={`text-sm font-semibold leading-snug ${t.done ? 'line-through opacity-60' : ''}`}>
                          {t.title}
                        </p>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          {t.dueDate ? (
                            <span className="text-[11px] tabular-nums flex items-center gap-1" style={{ color: 'var(--muted)' }}>
                              <Clock className="w-3 h-3" />
                              {formatDateShort(t.dueDate)}
                            </span>
                          ) : (
                            <span />
                          )}
                          <div className="flex items-center gap-1.5">
                            {stage.id !== 'todo' && (
                              <button
                                type="button"
                                onClick={() => moveStage(t.id, stage.id === 'done' ? 'progress' : 'todo')}
                                className="min-h-[36px] px-2.5 rounded-lg border text-xs font-medium active:scale-95"
                                style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                              >
                                Back
                              </button>
                            )}
                            {stage.id !== 'done' && (
                              <button
                                type="button"
                                onClick={() => moveStage(t.id, stage.id === 'todo' ? 'progress' : 'done')}
                                className="min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1 active:scale-95"
                                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                              >
                                {stage.id === 'todo' ? 'Start' : 'Done'}
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.article>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <section
          className="rounded-2xl border p-5 space-y-2.5"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          {visibleTasks.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--muted)' }}>No tasks match this filter.</p>
          ) : (
            visibleTasks.map((t) => (
              <div
                key={t.id}
                className="p-3 rounded-xl border flex items-center justify-between gap-2"
                style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
              >
                <button type="button" onClick={() => toggleTask(t.id)} className="flex items-center gap-2.5 min-w-0 text-left flex-1 min-h-[36px]">
                  {t.done ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--dose)' }} />
                  ) : (
                    <Circle className="w-4 h-4 shrink-0" style={{ color: 'var(--muted)' }} />
                  )}
                  <div className="min-w-0">
                    <div className={`text-sm font-medium truncate ${t.done ? 'line-through opacity-60' : ''}`}>{t.title}</div>
                    <div className="text-[11px]" style={{ color: t.priority === 'High' && !t.done ? 'var(--leak)' : 'var(--muted)' }}>
                      {t.category} · {t.priority}{t.dueDate ? ` · Due ${formatDateShort(t.dueDate)}` : ''}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...planner, tasks: planner.tasks.filter((x) => x.id !== t.id) })}
                  aria-label="Delete task"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center"
                  style={{ color: 'var(--muted)' }}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </section>
      )}

      {/* Session Timer + 7-Day Habits */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-4">
          <FocusTimerCard onLogSession={handleLogSession} />
          {focusLogs.length > 0 && (
            <section
              className="rounded-2xl border p-4 space-y-2"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <h2 className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                Recent Logged Sessions
              </h2>
              <div className="space-y-1.5">
                {focusLogs.slice(0, 4).map((log) => (
                  <div key={log.id} className="flex items-center justify-between text-xs py-1 border-b last:border-0" style={{ borderColor: 'var(--border)' }}>
                    <span className="truncate">{log.label}</span>
                    <span className="font-mono-num shrink-0" style={{ color: 'var(--accent)' }}>
                      {formatHms(log.seconds)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <section
          className="lg:col-span-7 rounded-2xl border p-5 space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <h2 className="font-display text-base font-bold">7-Day Habit Tracker</h2>
          <form onSubmit={addHabit} className="flex gap-2">
            <input
              type="text"
              value={habitTitle}
              onChange={(e) => setHabitTitle(e.target.value)}
              placeholder="New daily habit..."
              className="flex-1 min-h-[44px] px-3 rounded-xl border text-sm"
              style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl text-xs font-semibold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Add
            </button>
          </form>

          {planner.habits.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--muted)' }}>No habits yet.</p>
          ) : (
            <div className="space-y-3">
              {planner.habits.map((h) => {
                const streak = computeHabitStreak(h.completedDates, today);
                return (
                  <div
                    key={h.id}
                    className="p-3 rounded-xl border space-y-2"
                    style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{h.title}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--dose)' }}>
                          {streak}d streak
                        </span>
                        <button
                          type="button"
                          onClick={() => onChange({ ...planner, habits: planner.habits.filter((x) => x.id !== h.id) })}
                          aria-label="Delete habit"
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg"
                          style={{ color: 'var(--muted)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {last7.map((d) => {
                        const done = h.completedDates.includes(d);
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => toggleHabitDay(h.id, d)}
                            className="min-h-[42px] rounded-lg border flex flex-col items-center justify-center text-[10px] tabular-nums active:scale-95"
                            style={{
                              backgroundColor: done ? 'var(--dose)' : 'var(--card)',
                              borderColor: done ? 'var(--dose)' : 'var(--border)',
                              color: done ? '#090e13' : 'var(--muted)',
                            }}
                          >
                            <span>{formatDateShort(d).split(' ')[0]}</span>
                            {done && <Check className="w-3 h-3" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Personal Directory & Important Numbers */}
      <section
        className="rounded-2xl border p-5 space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2">
          <BookMarked className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <h2 className="font-display text-base font-bold">Important Contacts &amp; Reference Numbers</h2>
        </div>

        <form onSubmit={addContact} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input type="text" value={contactLabel} onChange={(e) => setContactLabel(e.target.value)} placeholder="Label (e.g. Health Insurance)" className="min-h-[42px] px-3 rounded-xl border text-xs" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <select value={contactCat} onChange={(e) => setContactCat(e.target.value as VaultContact['category'])} className="min-h-[42px] px-2.5 rounded-xl border text-xs" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}>
            <option>Doctor</option><option>Emergency</option><option>Insurance</option><option>Bank</option><option>Personal</option>
          </select>
          <input type="text" value={contactDetail} onChange={(e) => setContactDetail(e.target.value)} placeholder="Phone / Policy / ID" className="min-h-[42px] px-3 rounded-xl border text-xs" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <button type="submit" className="min-h-[42px] px-3 rounded-xl text-xs font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>
            Save to directory
          </button>
        </form>

        {planner.contacts.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {planner.contacts.map((c) => (
              <div key={c.id} className="p-3.5 rounded-xl border flex items-start justify-between gap-2" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>{c.category}</span>
                  <div className="text-sm font-semibold truncate">{c.label}</div>
                  <div className="text-xs font-mono-num mt-0.5 break-all">{c.detail}</div>
                  {c.note && <div className="text-[11px] mt-1" style={{ color: 'var(--muted)' }}>{c.note}</div>}
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await safeCopyText(c.detail);
                      if (ok) onToast(`Copied ${c.label}`);
                    }}
                    aria-label={`Copy ${c.label}`}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg"
                    style={{ color: 'var(--muted)' }}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ ...planner, contacts: planner.contacts.filter((x) => x.id !== c.id) })}
                    aria-label={`Delete ${c.label}`}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg"
                    style={{ color: 'var(--muted)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
