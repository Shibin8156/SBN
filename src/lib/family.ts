import type {
  FamilyHealthState,
  FamilyMedication,
  FamilyMember,
  FamilyRecordItem,
  FamilyVaccine,
  FamilyVital,
} from './lifeTypes';
import { formatDateShort } from './calculations';

export interface MemberHealthSummary {
  member: FamilyMember;
  latestVital: FamilyVital | null;
  vitals: FamilyVital[];
  vaccines: FamilyVaccine[];
  overdueCount: number;
  dueSoonCount: number;
  activeMeds: FamilyMedication[];
  records: FamilyRecordItem[];
}

export function getMemberSummary(state: FamilyHealthState, memberId: string): MemberHealthSummary | null {
  const member = state.members.find((m) => m.id === memberId);
  if (!member) return null;

  const vitals = state.vitals
    .filter((v) => v.memberId === memberId)
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const vaccines = state.vaccines
    .filter((v) => v.memberId === memberId)
    .slice()
    .sort((a, b) => ((a.nextDue || '') < (b.nextDue || '') ? -1 : 1));

  const activeMeds = state.medications.filter((m) => m.memberId === memberId && m.active);
  const records = state.records
    .filter((r) => r.memberId === memberId)
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  return {
    member,
    latestVital: vitals[0] || null,
    vitals,
    vaccines,
    overdueCount: vaccines.filter((v) => v.status === 'Overdue').length,
    dueSoonCount: vaccines.filter((v) => v.status === 'Due soon').length,
    activeMeds,
    records,
  };
}

export function buildMemberDoctorSummary(summary: MemberHealthSummary): string {
  const { member, latestVital, activeMeds, vaccines } = summary;
  const lines = [
    `Family Health Summary — ${member.name} (${member.relation})`,
    `Personal record only — not medical advice.`,
    `Blood group: ${member.bloodGroup || 'Not recorded'} · Allergies: ${member.allergies || 'Not recorded'}`,
    `Conditions: ${member.conditions || 'None recorded'}`,
    `Primary doctor: ${member.doctor || 'Not recorded'}`,
  ];
  if (latestVital) {
    const parts: string[] = [];
    if (latestVital.systolic && latestVital.diastolic) parts.push(`BP ${latestVital.systolic}/${latestVital.diastolic}`);
    if (latestVital.sugarMgDl) parts.push(`Sugar ${latestVital.sugarMgDl} mg/dL`);
    if (latestVital.tempC) parts.push(`Temp ${latestVital.tempC} C`);
    if (latestVital.spo2) parts.push(`SpO2 ${latestVital.spo2}%`);
    if (latestVital.weightKg) parts.push(`Weight ${latestVital.weightKg} kg`);
    lines.push(`Latest vitals (${formatDateShort(latestVital.date)}): ${parts.join(', ') || 'Recorded'}`);
  } else {
    lines.push(`Latest vitals: Not recorded`);
  }
  lines.push(
    `Active medications (${activeMeds.length}): ${
      activeMeds.length > 0 ? activeMeds.map((m) => `${m.name} ${m.dose} (${m.schedule})`).join('; ') : 'None recorded'
    }`
  );
  const alerts = vaccines.filter((v) => v.status === 'Overdue' || v.status === 'Due soon');
  if (alerts.length > 0) {
    lines.push(`Checkups / Vaccines due: ${alerts.map((v) => `${v.name} (${v.status})`).join(', ')}`);
  }
  return lines.join('\n');
}
