import 'server-only';
import { apiFetch, ApiError } from './api';

/** Clinic operating timezone. All wall-clock placement is computed in this zone. */
const TZ = 'Asia/Jerusalem';
const DAY_MS = 86_400_000;
const HEBREW_DOW = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/** Statuses that should never appear on the calendar or active counters. */
const CANCELLED_STATUSES = new Set(['cancelled_by_patient', 'cancelled_by_admin']);

// --- Raw API shapes (subset of the fields the admin UI needs) ----------------

export interface ApiAppointment {
  id: string;
  patientId: string;
  practitionerId: string;
  treatmentTypeId: string;
  startAt: string;
  endAt: string;
  status: string;
  source: string;
  operationalNote?: string;
}

export interface ApiTreatmentType {
  id: string;
  name: string;
  durationMinutes: number;
  calendarColor?: string;
}

export interface ApiPractitioner {
  id: string;
  displayName: string;
}

export interface ApiPatient {
  id: string;
  firstName?: string;
  lastName?: string;
  phone: string;
  email?: string;
}

// --- Low-level fetchers ------------------------------------------------------

export function listAppointments(
  token: string,
  params?: { from?: string; to?: string },
): Promise<ApiAppointment[]> {
  const query = new URLSearchParams();
  if (params?.from) query.set('from', params.from);
  if (params?.to) query.set('to', params.to);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiAppointment[]>(`/admin/appointments${suffix}`, { token });
}

export function listTreatmentTypes(token: string): Promise<ApiTreatmentType[]> {
  return apiFetch<ApiTreatmentType[]>('/admin/treatment-types', { token });
}

export function listPractitioners(token: string): Promise<ApiPractitioner[]> {
  return apiFetch<ApiPractitioner[]>('/admin/practitioners', { token });
}

export function listPatients(token: string): Promise<ApiPatient[]> {
  return apiFetch<ApiPatient[]>('/admin/patients', { token });
}

// --- Timezone helpers --------------------------------------------------------

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  dow: number;
  hour: number;
  minute: number;
}

function zoned(date: Date): ZonedParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    dow: WEEKDAY_INDEX[get('weekday')] ?? 0,
    hour: Number(get('hour')),
    minute: Number(get('minute')),
  };
}

function pad(value: number): string {
  return value.toString().padStart(2, '0');
}

export function timeLabel(iso: string): string {
  const z = zoned(new Date(iso));
  return `${pad(z.hour)}:${pad(z.minute)}`;
}

function dateLabel(iso: string): string {
  const z = zoned(new Date(iso));
  return `${pad(z.day)}.${pad(z.month)}.${z.year}`;
}

function ymd(z: { year: number; month: number; day: number }): string {
  return `${z.year}-${pad(z.month)}-${pad(z.day)}`;
}

// --- Enrichment --------------------------------------------------------------

export interface EnrichedAppointment {
  id: string;
  patientName: string;
  treatmentName: string;
  durationMinutes: number;
  color?: string;
  startAt: string;
  endAt: string;
  status: string;
  timeLabel: string;
}

function patientName(patient: ApiPatient | undefined): string {
  if (!patient) return 'מטופל/ת';
  const full = [patient.firstName, patient.lastName].filter(Boolean).join(' ').trim();
  return full || patient.phone || 'מטופל/ת';
}

function enrich(
  appt: ApiAppointment,
  treatments: Map<string, ApiTreatmentType>,
  patients: Map<string, ApiPatient>,
): EnrichedAppointment {
  const treatment = treatments.get(appt.treatmentTypeId);
  return {
    id: appt.id,
    patientName: patientName(patients.get(appt.patientId)),
    treatmentName: treatment?.name ?? 'טיפול',
    durationMinutes: treatment?.durationMinutes ?? 0,
    color: treatment?.calendarColor,
    startAt: appt.startAt,
    endAt: appt.endAt,
    status: appt.status,
    timeLabel: timeLabel(appt.startAt),
  };
}

async function referenceData(token: string): Promise<{
  treatments: Map<string, ApiTreatmentType>;
  patients: Map<string, ApiPatient>;
}> {
  const [treatmentList, patientList] = await Promise.all([
    listTreatmentTypes(token),
    listPatients(token),
  ]);
  return {
    treatments: new Map(treatmentList.map((t) => [t.id, t])),
    patients: new Map(patientList.map((p) => [p.id, p])),
  };
}

// --- Calendar week -----------------------------------------------------------

export interface CalendarDay {
  label: string;
  num: number;
  today: boolean;
  closed: boolean;
}

export interface PlacedAppointment extends EnrichedAppointment {
  /** Column index into the returned `days` array (0..5). */
  col: number;
  /** Row index into the returned `hours` array. */
  row: number;
}

export interface CalendarWeek {
  rangeLabel: string;
  prevWeek: string;
  nextWeek: string;
  days: CalendarDay[];
  hours: string[];
  appointments: PlacedAppointment[];
  practitionerId: string | null;
}

const BUSINESS_HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];

/** Sunday (UTC-noon anchored) of the week containing `weekParam` or today. */
function weekSundayMs(weekParam?: string): number {
  if (weekParam && /^\d{4}-\d{2}-\d{2}$/.test(weekParam)) {
    const [y, m, d] = weekParam.split('-').map(Number);
    return Date.UTC(y, m - 1, d, 12);
  }
  const now = zoned(new Date());
  const todayAnchor = Date.UTC(now.year, now.month - 1, now.day, 12);
  return todayAnchor - now.dow * DAY_MS;
}

export async function getCalendarWeek(token: string, weekParam?: string): Promise<CalendarWeek> {
  const sundayMs = weekSundayMs(weekParam);
  const today = zoned(new Date());
  const todayKey = ymd(today);

  const days: CalendarDay[] = [];
  const dayKeys: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const dz = zoned(new Date(sundayMs + i * DAY_MS));
    const key = ymd(dz);
    dayKeys.push(key);
    days.push({
      label: HEBREW_DOW[i],
      num: dz.day,
      today: key === todayKey,
      closed: i === 5, // Friday: clinic closed in the demo schedule
    });
  }

  const from = new Date(sundayMs - DAY_MS).toISOString();
  const to = new Date(sundayMs + 7 * DAY_MS).toISOString();
  const [appointments, refs, practitioners] = await Promise.all([
    listAppointments(token, { from, to }),
    referenceData(token),
    listPractitioners(token),
  ]);

  const hours = BUSINESS_HOURS.map((h) => `${pad(h)}:00`);
  const placed: PlacedAppointment[] = [];
  for (const appt of appointments) {
    if (CANCELLED_STATUSES.has(appt.status)) continue;
    const z = zoned(new Date(appt.startAt));
    const col = dayKeys.indexOf(ymd(z));
    if (col === -1) continue;
    const row = BUSINESS_HOURS.indexOf(z.hour);
    if (row === -1) continue;
    placed.push({ ...enrich(appt, refs.treatments, refs.patients), col, row });
  }

  const first = days[0];
  const last = days[days.length - 1];
  const rangeLabel = `${first.num}.${zoned(new Date(sundayMs)).month} – ${last.num}.${
    zoned(new Date(sundayMs + 5 * DAY_MS)).month
  }`;

  return {
    rangeLabel,
    prevWeek: ymd(zoned(new Date(sundayMs - 7 * DAY_MS))),
    nextWeek: ymd(zoned(new Date(sundayMs + 7 * DAY_MS))),
    days,
    hours,
    appointments: placed,
    practitionerId: practitioners[0]?.id ?? null,
  };
}

// --- Dashboard ---------------------------------------------------------------

export interface DashboardData {
  todayCount: number;
  weekCount: number;
  freeHint: number;
  next: EnrichedAppointment | null;
  needsAttention: EnrichedAppointment[];
  recentCancellations: EnrichedAppointment[];
  todayLabel: string;
}

export async function getDashboardData(token: string): Promise<DashboardData> {
  const sundayMs = weekSundayMs();
  const from = new Date(sundayMs - DAY_MS).toISOString();
  const to = new Date(sundayMs + 7 * DAY_MS).toISOString();
  const [appointments, refs] = await Promise.all([
    listAppointments(token, { from, to }),
    referenceData(token),
  ]);

  const today = zoned(new Date());
  const todayKey = ymd(today);
  const nowMs = Date.now();

  const enriched = appointments.map((a) => ({
    raw: a,
    view: enrich(a, refs.treatments, refs.patients),
  }));
  const active = enriched.filter((e) => !CANCELLED_STATUSES.has(e.raw.status));

  const todayCount = active.filter((e) => ymd(zoned(new Date(e.raw.startAt))) === todayKey).length;
  const weekCount = active.length;

  const upcoming = active
    .filter((e) => new Date(e.raw.startAt).getTime() >= nowMs)
    .sort((a, b) => a.raw.startAt.localeCompare(b.raw.startAt));
  const next = upcoming[0]?.view ?? null;

  const needsAttention = active
    .filter((e) => e.raw.status === 'pending' || e.raw.status === 'awaiting_confirmation')
    .sort((a, b) => a.raw.startAt.localeCompare(b.raw.startAt))
    .map((e) => e.view);

  const recentCancellations = enriched
    .filter((e) => CANCELLED_STATUSES.has(e.raw.status))
    .sort((a, b) => b.raw.startAt.localeCompare(a.raw.startAt))
    .slice(0, 3)
    .map((e) => e.view);

  const todayLabel = `${HEBREW_DOW[today.dow]}, ${today.day}.${today.month}.${today.year}`;

  return {
    todayCount,
    weekCount,
    freeHint: Math.max(0, 6 - todayCount),
    next,
    needsAttention,
    recentCancellations,
    todayLabel,
  };
}

// --- Patients roster ---------------------------------------------------------

export interface PatientRow {
  id: string;
  name: string;
  phone: string;
  email?: string;
  visits: number;
  lastVisitLabel: string;
}

export async function getPatientsRoster(token: string): Promise<PatientRow[]> {
  const [patients, appointments] = await Promise.all([
    listPatients(token),
    listAppointments(token),
  ]);

  const nowMs = Date.now();
  const stats = new Map<string, { visits: number; last?: string }>();
  for (const appt of appointments) {
    if (CANCELLED_STATUSES.has(appt.status)) continue;
    const entry = stats.get(appt.patientId) ?? { visits: 0 };
    entry.visits += 1;
    if (new Date(appt.startAt).getTime() <= nowMs && (!entry.last || appt.startAt > entry.last)) {
      entry.last = appt.startAt;
    }
    stats.set(appt.patientId, entry);
  }

  return patients
    .map((p) => {
      const entry = stats.get(p.id);
      return {
        id: p.id,
        name: patientName(p),
        phone: p.phone,
        email: p.email,
        visits: entry?.visits ?? 0,
        lastVisitLabel: entry?.last ? dateLabel(entry.last) : '—',
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'he'));
}

// --- Appointment detail ------------------------------------------------------

export interface AppointmentDetail {
  id: string;
  status: string;
  patientName: string;
  patientPhone?: string;
  treatmentName: string;
  practitionerName: string;
  dateLabel: string;
  timeLabel: string;
  endTimeLabel: string;
  durationMinutes: number;
  operationalNote?: string;
  color?: string;
}

export async function getAppointmentDetail(
  token: string,
  id: string,
): Promise<AppointmentDetail | null> {
  let appt: ApiAppointment;
  try {
    appt = await apiFetch<ApiAppointment>(`/admin/appointments/${id}`, { token });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }

  const [treatments, patients, practitioners] = await Promise.all([
    listTreatmentTypes(token),
    listPatients(token),
    listPractitioners(token),
  ]);
  const treatment = new Map(treatments.map((t) => [t.id, t])).get(appt.treatmentTypeId);
  const patient = new Map(patients.map((p) => [p.id, p])).get(appt.patientId);
  const practitioner = new Map(practitioners.map((p) => [p.id, p])).get(appt.practitionerId);

  return {
    id: appt.id,
    status: appt.status,
    patientName: patientName(patient),
    patientPhone: patient?.phone,
    treatmentName: treatment?.name ?? 'טיפול',
    practitionerName: practitioner?.displayName ?? '—',
    dateLabel: dateLabel(appt.startAt),
    timeLabel: timeLabel(appt.startAt),
    endTimeLabel: timeLabel(appt.endAt),
    durationMinutes: treatment?.durationMinutes ?? 0,
    operationalNote: appt.operationalNote,
    color: treatment?.calendarColor,
  };
}

// --- Booking (new appointment) ----------------------------------------------

export interface ApiSlot {
  startAt: string;
  endAt: string;
}

export interface ApiDaySlots {
  date: string;
  slots: ApiSlot[];
}

export function listAvailability(
  token: string,
  params: { practitionerId: string; treatmentTypeId: string; from: string; to: string },
): Promise<ApiDaySlots[]> {
  const query = new URLSearchParams(params).toString();
  return apiFetch<ApiDaySlots[]>(`/availability?${query}`, { token });
}

export interface BookingReference {
  patients: { id: string; name: string; phone?: string }[];
  treatments: { id: string; label: string }[];
  practitioners: { id: string; displayName: string }[];
}

export async function getBookingReference(token: string): Promise<BookingReference> {
  const [patients, treatments, practitioners] = await Promise.all([
    listPatients(token),
    listTreatmentTypes(token),
    listPractitioners(token),
  ]);
  return {
    patients: patients
      .map((p) => ({ id: p.id, name: patientName(p), phone: p.phone }))
      .sort((a, b) => a.name.localeCompare(b.name, 'he')),
    treatments: treatments.map((t) => ({
      id: t.id,
      label: `${t.name} · ${t.durationMinutes} דק׳`,
    })),
    practitioners: practitioners.map((p) => ({ id: p.id, displayName: p.displayName })),
  };
}

// --- Availability (working hours & blocked periods) --------------------------

export interface ApiAvailabilityBreak {
  startTime: string;
  endTime: string;
}

export interface ApiAvailabilityRule {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  active: boolean;
  breaks: ApiAvailabilityBreak[];
}

export interface ApiBlockedPeriod {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  category: string;
  internalReason?: string;
}

export function listAvailabilityRules(
  token: string,
  practitionerId: string,
): Promise<ApiAvailabilityRule[]> {
  return apiFetch<ApiAvailabilityRule[]>(
    `/admin/practitioners/${practitionerId}/availability-rules`,
    { token },
  );
}

export function listBlockedPeriods(
  token: string,
  practitionerId: string,
): Promise<ApiBlockedPeriod[]> {
  return apiFetch<ApiBlockedPeriod[]>(`/admin/practitioners/${practitionerId}/blocked-periods`, {
    token,
  });
}

const WEEKDAY_NAMES_HE = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

const BLOCK_CATEGORY_HE: Record<string, string> = {
  vacation: 'חופשה',
  illness: 'מחלה',
  study: 'לימודים',
  personal: 'אישי',
  holiday: 'חג',
  other: 'אחר',
};

export interface WeeklyDay {
  day: string;
  range: string;
  open: boolean;
}

export interface BlockRow {
  id: string;
  title: string;
  when: string;
  category: string;
}

/** Split a rule's [start,end] window into segments around its breaks. */
function ruleSegments(rule: ApiAvailabilityRule): string {
  const breaks = [...rule.breaks].sort((a, b) => a.startTime.localeCompare(b.startTime));
  const segments: string[] = [];
  let cursor = rule.startTime;
  for (const brk of breaks) {
    if (brk.startTime > cursor) segments.push(`${cursor} – ${brk.startTime}`);
    cursor = brk.endTime;
  }
  if (rule.endTime > cursor) segments.push(`${cursor} – ${rule.endTime}`);
  return segments.join(' · ');
}

/** Whether a UTC instant falls on local midnight (00:00) in the clinic zone. */
function isLocalMidnight(iso: string): boolean {
  const z = zoned(new Date(iso));
  return z.hour === 0 && z.minute === 0;
}

function blockWhen(block: ApiBlockedPeriod): string {
  const start = zoned(new Date(block.startAt));
  const end = zoned(new Date(block.endAt));
  const startDay = `${pad(start.day)}.${pad(start.month)}`;
  const endDay = `${pad(end.day)}.${pad(end.month)}`;
  const fullDay = isLocalMidnight(block.startAt) && isLocalMidnight(block.endAt);
  if (fullDay) {
    // An exclusive end at local midnight means the block covers up to the prior day.
    const lastMs = new Date(block.endAt).getTime() - DAY_MS;
    const last = zoned(new Date(lastMs));
    const lastDay = `${pad(last.day)}.${pad(last.month)}`;
    return startDay === lastDay ? `${startDay} · כל היום` : `${startDay} – ${lastDay} · כל היום`;
  }
  const startTime = `${pad(start.hour)}:${pad(start.minute)}`;
  const endTime = `${pad(end.hour)}:${pad(end.minute)}`;
  return startDay === endDay
    ? `${startDay} · ${startTime} – ${endTime}`
    : `${startDay} ${startTime} – ${endDay} ${endTime}`;
}

export interface AvailabilityOverview {
  practitionerId: string | null;
  weekly: WeeklyDay[];
  blocks: BlockRow[];
}

export async function getAvailabilityOverview(token: string): Promise<AvailabilityOverview> {
  const practitioners = await listPractitioners(token);
  const practitionerId = practitioners[0]?.id ?? null;

  if (!practitionerId) {
    return {
      practitionerId: null,
      weekly: WEEKDAY_NAMES_HE.map((day) => ({ day, range: 'סגור', open: false })),
      blocks: [],
    };
  }

  const [rules, blocked] = await Promise.all([
    listAvailabilityRules(token, practitionerId),
    listBlockedPeriods(token, practitionerId),
  ]);

  const byDay = new Map<number, ApiAvailabilityRule[]>();
  for (const rule of rules) {
    if (!rule.active) continue;
    const list = byDay.get(rule.dayOfWeek) ?? [];
    list.push(rule);
    byDay.set(rule.dayOfWeek, list);
  }

  const weekly: WeeklyDay[] = WEEKDAY_NAMES_HE.map((day, dow) => {
    const dayRules = (byDay.get(dow) ?? []).sort((a, b) => a.startTime.localeCompare(b.startTime));
    if (dayRules.length === 0) return { day, range: 'סגור', open: false };
    return { day, range: dayRules.map(ruleSegments).filter(Boolean).join(' · '), open: true };
  });

  const nowMs = Date.now();
  const blocks: BlockRow[] = blocked
    .filter((b) => new Date(b.endAt).getTime() >= nowMs)
    .sort((a, b) => a.startAt.localeCompare(b.startAt))
    .map((b) => ({
      id: b.id,
      title: b.title,
      when: blockWhen(b),
      category: BLOCK_CATEGORY_HE[b.category] ?? b.category,
    }));

  return { practitionerId, weekly, blocks };
}

// --- Clinic settings ---------------------------------------------------------

export interface ApiClinicSettings {
  name: string;
  address?: string;
  phone?: string;
  navigationUrl?: string;
  logoUrl?: string;
  timezone: string;
  defaultLanguage: string;
  cancellationPolicy?: string;
  minBookingLeadMinutes: number;
  maxAdvanceDays: number;
  minCancelHours: number;
  minRescheduleHours: number;
  slotIntervalMinutes: number;
}

export function getClinicSettings(token: string): Promise<ApiClinicSettings> {
  return apiFetch<ApiClinicSettings>('/admin/clinic-settings', { token });
}

// --- Audit log ---------------------------------------------------------------

export interface ApiAuditLog {
  id: string;
  timestamp: string;
  action: string;
  actorId?: string;
  actorName?: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, string | number | boolean>;
}

const AUDIT_ACTION_HE: Record<string, string> = {
  'otp.requested': 'בקשת קוד חד-פעמי',
  'otp.verify.succeeded': 'אימות קוד הצליח',
  'otp.verify.failed': 'אימות קוד נכשל',
  'otp.rate_limited': 'הגבלת קצב קוד',
  'admin.login.succeeded': 'כניסת מנהל הצליחה',
  'admin.login.failed': 'כניסת מנהל נכשלה',
  'admin.login.locked': 'חשבון מנהל ננעל',
  'admin.mfa.succeeded': 'אימות דו-שלבי הצליח',
  'admin.mfa.failed': 'אימות דו-שלבי נכשל',
  'admin.mfa.enrolled': 'רישום אימות דו-שלבי',
  'auth.new_device': 'התחברות ממכשיר חדש',
  'session.created': 'התחברות נוצרה',
  'session.revoked': 'התחברות בוטלה',
  'session.revoked_all': 'כל ההתחברויות בוטלו',
  'device.revoked': 'מכשיר נותק',
  'data.exported': 'ייצוא נתונים',
  'account.deletion.requested': 'בקשת מחיקת חשבון',
  'account.deleted': 'חשבון נמחק',
  'waiting_list.joined': 'הצטרפות לרשימת המתנה',
  'waiting_list.left': 'עזיבת רשימת המתנה',
  'waiting_list.offer.created': 'הצעת רשימת המתנה נוצרה',
  'waiting_list.offer.accepted': 'הצעת רשימת המתנה התקבלה',
  'waiting_list.offer.declined': 'הצעת רשימת המתנה נדחתה',
  'waiting_list.offer.expired': 'הצעת רשימת המתנה פגה',
  'legal.document.created': 'מסמך משפטי נוצר',
  'legal.document.published': 'מסמך משפטי פורסם',
  'legal.document.archived': 'מסמך משפטי הועבר לארכיון',
};

const AUDIT_ENTITY_HE: Record<string, string> = {
  user: 'משתמש',
  session: 'התחברות',
  device: 'מכשיר',
  appointment: 'תור',
  waiting_list: 'רשימת המתנה',
  legal_document: 'מסמך משפטי',
};

/** Category drives the badge tone in the audit table. */
export type AuditTone = 'info' | 'accent' | 'danger';

export interface AuditRow {
  id: string;
  when: string;
  actor: string;
  action: string;
  tone: AuditTone;
  detail: string;
}

function auditTone(action: string): AuditTone {
  if (
    action.endsWith('.failed') ||
    action.endsWith('.locked') ||
    action.endsWith('.rate_limited')
  ) {
    return 'danger';
  }
  if (action.startsWith('admin.') || action.startsWith('session.') || action.startsWith('auth.')) {
    return 'accent';
  }
  return 'info';
}

function auditDetail(record: ApiAuditLog): string {
  const parts: string[] = [];
  if (record.entityType) parts.push(AUDIT_ENTITY_HE[record.entityType] ?? record.entityType);
  if (record.metadata) parts.push(...Object.values(record.metadata).map(String));
  return parts.join(' · ') || '—';
}

export async function getAuditLog(token: string): Promise<AuditRow[]> {
  const records = await apiFetch<ApiAuditLog[]>('/admin/audit-logs?limit=200', { token });
  return records.map((r) => ({
    id: r.id,
    when: `${dateLabel(r.timestamp)} ${timeLabel(r.timestamp)}`,
    actor: r.actorName ?? (r.actorId ? 'משתמש' : 'מערכת'),
    action: AUDIT_ACTION_HE[r.action] ?? r.action,
    tone: auditTone(r.action),
    detail: auditDetail(r),
  }));
}
