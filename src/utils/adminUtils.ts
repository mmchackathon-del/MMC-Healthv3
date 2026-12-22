import type {
  AdminUserSummary,
  AnnouncementCategory,
  AppRole,
  AppointmentRecord,
} from '../types/database.ts';

export function filterAdminUsers(
  users: readonly AdminUserSummary[],
  query: string,
  roleFilter: '' | AppRole,
  statusFilter: '' | 'active' | 'suspended' = ''
): AdminUserSummary[] {
  const q = query.trim().toLowerCase();
  return users.filter((user) => {
    if (roleFilter && !user.roles.includes(roleFilter)) return false;
    const status = user.account_status ?? 'active';
    if (statusFilter && status !== statusFilter) return false;
    if (!q) return true;
    return (
      user.display_name.toLowerCase().includes(q) ||
      user.email.toLowerCase().includes(q) ||
      (user.province || '').toLowerCase().includes(q) ||
      (user.district || '').toLowerCase().includes(q)
    );
  });
}

export function detectAppointmentConflicts(
  appointments: readonly AppointmentRecord[]
): Set<string> {
  const active = appointments.filter((a) =>
    a.status === 'pending' || a.status === 'confirmed' || a.status === 'rescheduled'
  );
  const conflictedIds = new Set<string>();

  for (let i = 0; i < active.length; i += 1) {
    const a = active[i];
    const aStart = new Date(a.scheduled_start).getTime();
    const aEnd = new Date(a.scheduled_end).getTime();
    if (!Number.isFinite(aStart) || !Number.isFinite(aEnd)) continue;

    for (let j = i + 1; j < active.length; j += 1) {
      const b = active[j];
      if (a.doctor_id !== b.doctor_id) continue;
      const bStart = new Date(b.scheduled_start).getTime();
      const bEnd = new Date(b.scheduled_end).getTime();
      if (!Number.isFinite(bStart) || !Number.isFinite(bEnd)) continue;

      if (aStart < bEnd && bStart < aEnd) {
        conflictedIds.add(a.id);
        conflictedIds.add(b.id);
      }
    }
  }

  return conflictedIds;
}

export function validateAnnouncementInput(input: {
  title: string;
  summary: string;
  category: AnnouncementCategory;
}): { valid: boolean; error?: string } {
  const title = input.title.trim();
  const summary = input.summary.trim();
  if (title.length < 3 || title.length > 180) {
    return { valid: false, error: 'Announcement title must be 3–180 characters.' };
  }
  if (summary.length < 10 || summary.length > 400) {
    return { valid: false, error: 'Summary must be 10–400 characters.' };
  }
  if (!['update', 'feature', 'service', 'maintenance'].includes(input.category)) {
    return { valid: false, error: 'Invalid announcement category.' };
  }
  return { valid: true };
}

export function validateCmsFaqInput(input: {
  question_en: string;
  answer_en: string;
  question_ne: string;
  answer_ne: string;
}): { valid: boolean; error?: string } {
  if (input.question_en.trim().length < 5 || input.answer_en.trim().length < 10) {
    return { valid: false, error: 'English FAQ question (>=5 chars) and answer (>=10 chars) are required.' };
  }
  if (input.question_ne.trim().length < 3 || input.answer_ne.trim().length < 5) {
    return { valid: false, error: 'Nepali FAQ question (>=3 chars) and answer (>=5 chars) are required.' };
  }
  return { valid: true };
}
