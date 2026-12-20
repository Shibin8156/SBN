import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Car, Check, Fuel, Home, Plus, Trash2, Wrench } from 'lucide-react';
import type { CalmLifeState, HomeAppliance, HomeIdeaItem, VehicleRecord } from '../../lib/calmLifeTypes';
import { CalmCard, CalmSectionHeader } from './CalmPrimitives';

function badgeForExpiry(dateIso?: string): { text: string; tone: string } | null {
  if (!dateIso) return null;
  const target = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diff = Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diff < 0) return { text: `Expired (${Math.abs(diff)}d ago)`, tone: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' };
  if (diff <= 30) return { text: `Due in ${diff}d`, tone: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' };
  return { text: `${diff}d left`, tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' };
}

export function CalmHomeVehicleView({
  calm,
  onChange,
}: {
  calm: CalmLifeState;
  onChange: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
}) {
  const [subTab, setSubTab] = useState<'home' | 'vehicle'>('home');
  const appliances = calm.homeAppliances || [];
  const ideas = calm.homeIdeas || [];
  const vehicles = calm.vehicles || [];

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
  };

  return (
    <div className="space-y-6">
      <CalmSectionHeader
        title="Home & Vehicle"
        subtitle="Track appliances, warranties, service contacts, home ideas, registrations, insurance, pollution checks, fuel, and repairs."
        right={
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            {([
              { key: 'home', label: 'Home', icon: Home },
              { key: 'vehicle', label: 'Vehicle', icon: Car },
            ] as const).map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setSubTab(key)}
                className={`relative px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                  subTab === key ? 'text-slate-900 dark:text-white' : 'text-slate-500'
                }`}
              >
                {subTab === key && (
                  <motion.span
                    layoutId="hvSubTabPill"
                    className="absolute inset-0 rounded-lg bg-white dark:bg-slate-700 shadow-sm"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>
        }
      />

      {subTab === 'home' ? (
        <div className="space-y-6">
          <CalmCard>
            <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-blue-600" /> Appliances &amp; Warranties
                </h2>
                <p className="text-xs text-slate-500">Purchase dates, warranty expiry, repairs, manuals, and electricity notes.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddAppliance((v) => !v)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 text-white dark:bg-white dark:text-slate-900 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Appliance
              </button>
            </div>

            {showAddAppliance && (
              <form onSubmit={addAppliance} className="mb-5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <input required value={apName} onChange={(e) => setApName(e.target.value)} placeholder="Appliance name" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                  <label className="text-xs text-slate-500">
                    Purchase date
                    <input type="date" value={apPurchase} onChange={(e) => setApPurchase(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white" />
                  </label>
                  <label className="text-xs text-slate-500">
                    Warranty expiry
                    <input type="date" value={apWarranty} onChange={(e) => setApWarranty(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white" />
                  </label>
                  <label className="text-xs text-slate-500">
                    Maintenance reminder
                    <input type="date" value={apMaint} onChange={(e) => setApMaint(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white" />
                  </label>
                  <input value={apContact} onChange={(e) => setApContact(e.target.value)} placeholder="Service contact / phone" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm self-end" />
                  <input value={apElectricity} onChange={(e) => setApElectricity(e.target.value)} placeholder="Electricity / efficiency note" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm self-end" />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input value={apRepair} onChange={(e) => setApRepair(e.target.value)} placeholder="Repair history" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                  <input value={apManual} onChange={(e) => setApManual(e.target.value)} placeholder="Manual location / note" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowAddAppliance(false)} className="px-3 py-1.5 text-xs text-slate-500">Cancel</button>
                  <button type="submit" className="px-4 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">Save</button>
                </div>
              </form>
            )}

            <div className="grid md:grid-cols-2 gap-3">
              {appliances.map((ap) => {
                const wb = badgeForExpiry(ap.warrantyExpiry);
                return (
                  <div key={ap.id} className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/40 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{ap.name}</h3>
                        <p className="text-[11px] text-slate-500">Purchased {ap.purchaseDate}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            homeAppliances: (prev.homeAppliances || []).filter((x) => x.id !== ap.id),
                          }))
                        }
                        className="text-slate-300 hover:text-rose-500"
                        title="Remove appliance"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      {wb && <span className={`px-2 py-0.5 rounded-md font-medium ${wb.tone}`}>Warranty: {wb.text}</span>}
                      {ap.maintenanceReminder && (
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300">
                          Service: {ap.maintenanceReminder}
                        </span>
                      )}
                    </div>
                    {ap.serviceContact && <p className="text-xs text-slate-600 dark:text-slate-300">Contact: {ap.serviceContact}</p>}
                    {ap.repairHistory && <p className="text-xs text-slate-600 dark:text-slate-300">Repairs: {ap.repairHistory}</p>}
                    {ap.electricityNote && <p className="text-xs text-slate-500">Power note: {ap.electricityNote}</p>}
                    {ap.manualNote && <p className="text-xs text-slate-500">Manual: {ap.manualNote}</p>}
                  </div>
                );
              })}
            </div>
          </CalmCard>

          <CalmCard>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-1">Home Improvements &amp; Purchases</h2>
            <p className="text-xs text-slate-500 mb-4">Keep ideas, repairs, and important household purchases in one list.</p>
            <form onSubmit={addIdea} className="flex flex-col sm:flex-row gap-2 mb-4">
              <input value={ideaTitle} onChange={(e) => setIdeaTitle(e.target.value)} placeholder="Add idea or household purchase..." className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
              <select value={ideaKind} onChange={(e) => setIdeaKind(e.target.value as 'idea' | 'purchase')} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
                <option value="idea">Improvement Idea</option>
                <option value="purchase">Household Purchase</option>
              </select>
              <input type="number" min={0} value={ideaCost} onChange={(e) => setIdeaCost(e.target.value)} placeholder="Est. $" className="w-28 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold">Add</button>
            </form>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {ideas.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        homeIdeas: (prev.homeIdeas || []).map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)),
                      }))
                    }
                    className="flex items-center gap-2.5 text-left min-w-0"
                  >
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                        item.done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {item.done && <Check className="w-3 h-3" />}
                    </span>
                    <span className={`text-sm truncate ${item.done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}>
                      {item.title}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] uppercase bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                      {item.kind}
                    </span>
                  </button>
                  <div className="flex items-center gap-3 shrink-0">
                    {item.estimatedCost ? <span className="text-xs font-medium text-slate-500">${item.estimatedCost}</span> : null}
                    <button
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          homeIdeas: (prev.homeIdeas || []).filter((x) => x.id !== item.id),
                        }))
                      }
                      className="text-slate-300 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </CalmCard>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowAddVehicle((v) => !v)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white dark:bg-white dark:text-slate-900 inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Add Vehicle
            </button>
          </div>

          {showAddVehicle && (
            <CalmCard>
              <form onSubmit={addVehicle} className="space-y-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">New Vehicle Record</h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <input required value={vhName} onChange={(e) => setVhName(e.target.value)} placeholder="Vehicle name (e.g. Honda Civic)" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                  <input value={vhReg} onChange={(e) => setVhReg(e.target.value)} placeholder="Registration number" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                  <input value={vhAcc} onChange={(e) => setVhAcc(e.target.value)} placeholder="Accessories list" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                  <label className="text-xs text-slate-500">Insurance expiry<input type="date" value={vhIns} onChange={(e) => setVhIns(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white" /></label>
                  <label className="text-xs text-slate-500">Pollution cert expiry<input type="date" value={vhPuc} onChange={(e) => setVhPuc(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white" /></label>
                  <label className="text-xs text-slate-500">Next service<input type="date" value={vhService} onChange={(e) => setVhService(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white" /></label>
                  <label className="text-xs text-slate-500">Tyre replacement<input type="date" value={vhTyre} onChange={(e) => setVhTyre(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white" /></label>
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowAddVehicle(false)} className="px-3 py-1.5 text-xs text-slate-500">Cancel</button>
                  <button type="submit" className="px-4 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">Save Vehicle</button>
                </div>
              </form>
            </CalmCard>
          )}

          {vehicles.map((v) => {
            const totalFuel = v.expenses.filter((x) => x.kind === 'fuel').reduce((s, x) => s + x.amount, 0);
            const totalRepair = v.expenses.filter((x) => x.kind === 'repair').reduce((s, x) => s + x.amount, 0);
            const insBadge = badgeForExpiry(v.insuranceExpiry);
            const pucBadge = badgeForExpiry(v.pollutionExpiry);
            return (
              <CalmCard key={v.id} className="space-y-4">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <Car className="w-5 h-5 text-blue-600" /> {v.name}
                    </h3>
                    <p className="text-xs text-slate-500 font-mono">{v.registration}</p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium">
                      Fuel: ${totalFuel.toFixed(0)}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium">
                      Repairs: ${totalRepair.toFixed(0)}
                    </span>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50">
                    <p className="text-slate-400">Insurance</p>
                    <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{v.insuranceExpiry || 'Not set'}</p>
                    {insBadge && <span className={`mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] ${insBadge.tone}`}>{insBadge.text}</span>}
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50">
                    <p className="text-slate-400">Pollution Cert</p>
                    <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{v.pollutionExpiry || 'Not set'}</p>
                    {pucBadge && <span className={`mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] ${pucBadge.tone}`}>{pucBadge.text}</span>}
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50">
                    <p className="text-slate-400">Service Reminder</p>
                    <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{v.serviceReminder || 'Not set'}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50">
                    <p className="text-slate-400">Tyre Replacement</p>
                    <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{v.tyreReminder || 'Not set'}</p>
                  </div>
                </div>

                {(v.accessories || v.serviceHistory) && (
                  <div className="grid sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300">
                    {v.accessories && <p><strong>Accessories:</strong> {v.accessories}</p>}
                    {v.serviceHistory && <p><strong>Service History:</strong> {v.serviceHistory}</p>}
                  </div>
                )}

                {v.expenses.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                      <Fuel className="w-3.5 h-3.5 text-amber-500" /> Recent Fuel &amp; Repair Logs
                    </p>
                    {v.expenses.slice(0, 5).map((ex) => (
                      <div key={ex.id} className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                        <span>{ex.date} · <span className="capitalize font-medium">{ex.kind}</span>{ex.note ? ` — ${ex.note}` : ''}</span>
                        <span className="font-semibold">${ex.amount.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CalmCard>
            );
          })}

          {vehicles.length > 0 && (
            <CalmCard>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Log Fuel or Repair Expense</h3>
              <form onSubmit={addVehicleExpense} className="flex flex-col sm:flex-row gap-2">
                <select value={expVehicleId || vehicles[0]?.id} onChange={(e) => setExpVehicleId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
                  {vehicles.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
                <select value={expKind} onChange={(e) => setExpKind(e.target.value as 'fuel' | 'repair')} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
                  <option value="fuel">Fuel</option>
                  <option value="repair">Repair / Service</option>
                </select>
                <input required type="number" step="0.01" min={0} value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="Amount $" className="w-28 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                <input value={expNote} onChange={(e) => setExpNote(e.target.value)} placeholder="Note (e.g. Full tank)" className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">Log</button>
              </form>
            </CalmCard>
          )}
        </div>
      )}
    </div>
  );
}
