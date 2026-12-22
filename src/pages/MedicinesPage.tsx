import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Info,
  Pill,
  ShieldAlert,
  SkipForward,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import {
  fetchMedicationWorkspace,
  fetchPrescriptions,
  recordMedicationEventAction,
  saveMedicationReminderPreferences,
  updatePrescriptionRefillPreferences,
} from '../lib/recordsMedicationService';
import {
  fetchWebPushServerStatus,
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  sendTestWebPush,
  subscribeBrowserToServerWebPush,
  triggerTextFileDownload,
  unsubscribeBrowserFromServerWebPush,
  type BrowserNotificationPermissionState,
  type WebPushServerStatus,
} from '../lib/notificationDelivery';
import type {
  MedicationEventRecord,
  MedicationEventStatus,
  MedicationReminderPreferencesRecord,
  MedicationScheduleRecord,
  MedicationTimePeriod,
  PlannedMedicationOccurrence,
  PrescriptionItemRecord,
  PrescriptionRecord,
} from '../types/database';
import {
  buildPlannedOccurrencesForDate,
  buildPrescriptionDownloadText,
  computeRefillStatus,
  getMedicationStatusBadgeTone,
  groupOccurrencesByPeriod,
} from '../utils/medicationUtils';
import { formatKathmanduDateTime, getKathmanduDateParts } from '../utils/kathmanduTime';
import { AppLink, Button } from '../components/ui/Button';
import { LoadingState } from '../components/ui/Feedback';
import { AccessibleModal } from '../components/ui/Overlay';
import { ProtectedRoute } from '../components/shared/ProtectedRoute';

type MedTab = 'today' | 'prescriptions' | 'history' | 'refills' | 'settings';

export function MedicinesPage() {
  const { p5, language, pushToast } = useApp();
  const { user } = useAuth();

  const [tab, setTab] = useState<MedTab>('today');
  const [loading, setLoading] = useState(true);
  const [schemaPending, setSchemaPending] = useState(false);

  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [schedules, setSchedules] = useState<MedicationScheduleRecord[]>([]);
  const [events, setEvents] = useState<MedicationEventRecord[]>([]);
  const [prefs, setPrefs] = useState<MedicationReminderPreferencesRecord | null>(null);
  const [permission, setPermission] = useState<BrowserNotificationPermissionState>(() =>
    getBrowserNotificationPermission()
  );
  const [pushStatus, setPushStatus] = useState<WebPushServerStatus | null>(null);
  const [pushBusy, setPushBusy] = useState(false);

  // Reminder settings form
  const [inAppEnabled, setInAppEnabled] = useState(true);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [hidePreview, setHidePreview] = useState(true);
  const [morningTime, setMorningTime] = useState('08:00');
  const [afternoonTime, setAfternoonTime] = useState('13:00');
  const [eveningTime, setEveningTime] = useState('20:00');
  const [quietStart, setQuietStart] = useState('');
  const [quietEnd, setQuietEnd] = useState('');
  const [snoozeMinutes, setSnoozeMinutes] = useState(15);
  const [refillLeadDays, setRefillLeadDays] = useState(5);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [instructionsTarget, setInstructionsTarget] = useState<PlannedMedicationOccurrence | null>(null);
  const [pharmacyDrafts, setPharmacyDrafts] = useState<Record<string, string>>({});

  const loadAll = async () => {
    if (!user) return;
    setLoading(true);
    const [rxRes, wsRes, serverPush] = await Promise.all([
      fetchPrescriptions({ patientId: user.id }),
      fetchMedicationWorkspace(user.id),
      fetchWebPushServerStatus(),
    ]);
    setPushStatus(serverPush);
    setSchemaPending(rxRes.code === 'schema_pending' || wsRes.code === 'schema_pending');
    const rxList = rxRes.ok && rxRes.data ? rxRes.data : [];
    setPrescriptions(rxList);
    setPharmacyDrafts(
      Object.fromEntries(rxList.map((rx) => [rx.id, rx.pharmacy_contact ?? '']))
    );

    if (wsRes.ok && wsRes.data) {
      setSchedules(wsRes.data.schedules);
      setEvents(wsRes.data.events);
      const p = wsRes.data.prefs;
      setPrefs(p);
      if (p) {
        setInAppEnabled(p.in_app_enabled);
        setPushEnabled(p.browser_push_enabled);
        setHidePreview(p.hide_medicine_in_preview);
        setMorningTime(p.morning_time);
        setAfternoonTime(p.afternoon_time);
        setEveningTime(p.evening_time);
        setQuietStart(p.quiet_hours_start ?? '');
        setQuietEnd(p.quiet_hours_end ?? '');
        setSnoozeMinutes(p.snooze_minutes);
        setRefillLeadDays(p.refill_lead_days);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadAll();
  }, [user]);

  const { dateKey: todayKey } = getKathmanduDateParts();

  const itemsById = useMemo(() => {
    const map = new Map<string, PrescriptionItemRecord>();
    for (const rx of prescriptions) {
      for (const it of rx.items ?? []) {
        map.set(it.id, it);
      }
    }
    return map;
  }, [prescriptions]);

  const eventsByDedupeKey = useMemo(() => {
    const map = new Map<string, MedicationEventRecord>();
    for (const ev of events) {
      map.set(ev.dedupe_key, ev);
    }
    return map;
  }, [events]);

  const todayOccurrences = useMemo(
    () =>
      buildPlannedOccurrencesForDate({
        dateKey: todayKey,
        schedules,
        itemsById,
        eventsByDedupeKey,
      }),
    [todayKey, schedules, itemsById, eventsByDedupeKey]
  );

  const grouped = useMemo(() => groupOccurrencesByPeriod(todayOccurrences), [todayOccurrences]);

  const handleAction = async (
    occ: PlannedMedicationOccurrence,
    status: MedicationEventStatus
  ) => {
    if (!user) return;
    const snoozedUntilIso =
      status === 'snoozed'
        ? new Date(Date.now() + (prefs?.snooze_minutes ?? snoozeMinutes) * 60000).toISOString()
        : null;
    const res = await recordMedicationEventAction({
      patientId: user.id,
      scheduleId: occ.scheduleId,
      prescriptionItemId: occ.prescriptionItemId,
      scheduledForIso: occ.scheduledForIso,
      dedupeKey: occ.dedupeKey,
      status,
      snoozedUntilIso,
      deliveryStatus: occ.deliveryStatus,
    });
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Could not record reminder action.', tone: 'error' });
      return;
    }
    pushToast({ title: `Reminder marked ${p5.medicines.statuses[status]}.`, tone: 'success' });
    await loadAll();
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingPrefs(true);
    const res = await saveMedicationReminderPreferences({
      user_id: user.id,
      in_app_enabled: inAppEnabled,
      browser_push_enabled: pushEnabled,
      hide_medicine_in_preview: hidePreview,
      morning_time: morningTime,
      afternoon_time: afternoonTime,
      evening_time: eveningTime,
      quiet_hours_start: quietStart || null,
      quiet_hours_end: quietEnd || null,
      snooze_minutes: snoozeMinutes,
      refill_lead_days: refillLeadDays,
      timezone: 'Asia/Kathmandu',
    });
    setSavingPrefs(false);
    pushToast({
      title: res.ok ? 'Reminder preferences saved.' : (res.error ?? 'Could not save preferences.'),
      tone: res.ok ? 'success' : 'error',
    });
    if (res.ok) await loadAll();
  };

  const handleRequestPush = async () => {
    setPushBusy(true);
    const result = await requestBrowserNotificationPermission();
    setPermission(result);
    if (result === 'granted') {
      setPushEnabled(true);
      const latestStatus = pushStatus ?? (await fetchWebPushServerStatus());
      if (latestStatus?.webPushConfigured && latestStatus.vapidPublicKey) {
        const subRes = await subscribeBrowserToServerWebPush(latestStatus.vapidPublicKey);
        if (subRes.ok) {
          pushToast({ title: 'Background Web Push subscription saved.', tone: 'success' });
        } else {
          pushToast({
            title: subRes.error ?? 'Browser notification granted, but background subscription failed.',
            tone: 'error',
          });
        }
        const refreshed = await fetchWebPushServerStatus();
        if (refreshed) setPushStatus(refreshed);
      } else {
        pushToast({
          title: 'Browser alerts enabled (server VAPID keys still needed for closed-tab push).',
          tone: 'success',
        });
      }
    } else if (result === 'denied') {
      setPushEnabled(false);
      pushToast({ title: 'Browser notifications denied by browser settings.', tone: 'error' });
    }
    setPushBusy(false);
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    const res = await unsubscribeBrowserFromServerWebPush();
    setPushEnabled(false);
    const refreshed = await fetchWebPushServerStatus();
    if (refreshed) setPushStatus(refreshed);
    pushToast({
      title: res.ok ? 'Background push notifications disabled.' : (res.error ?? 'Unable to disable push.'),
      tone: res.ok ? 'success' : 'error',
    });
    setPushBusy(false);
  };

  const handleTestPush = async () => {
    setPushBusy(true);
    const res = await sendTestWebPush();
    pushToast({
      title: res.message,
      tone: res.ok ? 'success' : 'error',
    });
    setPushBusy(false);
  };

  const handleUpdateRefill = async (rx: PrescriptionRecord, status: PrescriptionRecord['refill_status']) => {
    const res = await updatePrescriptionRefillPreferences({
      prescriptionId: rx.id,
      refillReminderEnabled: rx.refill_reminder_enabled,
      refillStatus: status,
      pharmacyContact: pharmacyDrafts[rx.id] ?? '',
    });
    pushToast({
      title: res.ok ? 'Refill status updated.' : (res.error ?? 'Failed to update refill.'),
      tone: res.ok ? 'success' : 'error',
    });
    if (res.ok) await loadAll();
  };

  const activeRxForRefills = prescriptions.filter((rx) => rx.status === 'active');
  const periodKeys: MedicationTimePeriod[] = ['morning', 'afternoon', 'evening', 'custom'];

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-teal">{p5.medicines.eyebrow}</p>
            <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              {p5.medicines.title}
            </h1>
            <p className="mt-2 max-w-3xl text-base text-ink-muted">{p5.medicines.subtitle}</p>
          </div>
          <AppLink to="/records" variant="outline" size="md">
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>{p5.records.title}</span>
          </AppLink>
        </header>

        <div className="mt-6 space-y-3">
          <div className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm text-ink">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
            <span>{p5.medicines.boundaryNotice}</span>
          </div>

          {schemaPending ? (
            <div role="status" className="flex items-start gap-2.5 rounded-xl border border-brand/30 bg-brand-soft p-4 text-sm text-ink">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
              <span>{p5.medicines.schemaPendingNotice}</span>
            </div>
          ) : null}
        </div>

        <div className="mt-6 flex flex-wrap gap-2 border-b border-border pb-3" role="tablist" aria-label={p5.medicines.title}>
          {(Object.keys(p5.medicines.tabs) as MedTab[]).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`min-h-11 rounded-lg px-4 text-sm font-semibold cursor-pointer cc-transition ${
                tab === k
                  ? 'bg-brand text-on-brand'
                  : 'border border-border bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink'
              }`}
            >
              {p5.medicines.tabs[k]}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="mt-8">
            <LoadingState label="Loading medication schedule..." />
          </div>
        ) : tab === 'today' ? (
          <div className="mt-6 space-y-6">
            {todayOccurrences.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface p-8 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-soft text-teal">
                  <Pill className="h-6 w-6" aria-hidden="true" />
                </span>
                <h2 className="mt-4 font-display text-xl font-bold text-ink">{p5.medicines.emptyTodayTitle}</h2>
                <p className="mx-auto mt-2 max-w-xl text-sm text-ink-muted">{p5.medicines.emptyTodayBody}</p>
                <div className="mt-5">
                  <AppLink to="/doctors" variant="primary" size="md">
                    Find Verified Doctors
                  </AppLink>
                </div>
              </div>
            ) : (
              periodKeys.map((period) => {
                const list = grouped[period];
                if (list.length === 0) return null;
                return (
                  <section key={period}>
                    <h2 className="font-display text-lg font-bold text-ink">{p5.medicines.periods[period]}</h2>
                    <div className="mt-3 space-y-3">
                      {list.map((occ) => (
                        <article key={occ.dedupeKey} className="rounded-xl border border-border bg-surface p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-brand tabular-nums">
                                {occ.scheduledTime} NPT
                              </p>
                              <h3 className="mt-1 font-display text-xl font-bold text-ink">
                                {occ.medicineName}
                              </h3>
                              <p className="mt-1 text-sm text-ink-secondary">{occ.frequencyLabel}</p>
                            </div>
                            <span
                              className={`inline-flex rounded-md border px-3 py-1 text-xs font-semibold ${getMedicationStatusBadgeTone(
                                occ.status
                              )}`}
                            >
                              {p5.medicines.statuses[occ.status]}
                            </span>
                          </div>
                          <p className="mt-3 rounded-lg border border-border bg-canvas p-3 text-sm text-ink-secondary">
                            {occ.doctorInstructions}
                          </p>
                          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            <Button type="button" variant="primary" size="lg" onClick={() => handleAction(occ, 'taken')}>
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              <span>{p5.medicines.actions.taken}</span>
                            </Button>
                            <Button type="button" variant="outline" size="lg" onClick={() => handleAction(occ, 'skipped')}>
                              <SkipForward className="h-4 w-4" aria-hidden="true" />
                              <span>{p5.medicines.actions.skipped}</span>
                            </Button>
                            <Button type="button" variant="outline" size="lg" onClick={() => handleAction(occ, 'snoozed')}>
                              <Clock className="h-4 w-4" aria-hidden="true" />
                              <span>{p5.medicines.actions.snooze}</span>
                            </Button>
                            <Button type="button" variant="secondary" size="lg" onClick={() => setInstructionsTarget(occ)}>
                              <Info className="h-4 w-4" aria-hidden="true" />
                              <span>{p5.medicines.actions.instructions}</span>
                            </Button>
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                );
              })
            )}
          </div>
        ) : tab === 'prescriptions' ? (
          <div className="mt-6 space-y-4">
            {prescriptions.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface p-8 text-center">
                <h2 className="font-display text-xl font-bold text-ink">{p5.medicines.emptyRxTitle}</h2>
                <p className="mx-auto mt-2 max-w-xl text-sm text-ink-muted">{p5.medicines.emptyRxBody}</p>
              </div>
            ) : (
              prescriptions.map((rx) => (
                <article key={rx.id} className="rounded-xl border border-border bg-surface p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs text-ink-muted">{rx.reference_code}</p>
                      <h2 className="mt-1 font-display text-lg font-bold text-ink">
                        {rx.doctor_profile?.full_name ?? 'Verified Clinician'} · {rx.prescription_date}
                      </h2>
                      <p className="mt-0.5 text-xs font-semibold capitalize text-brand">
                        Status: {rx.status}
                        {rx.amendment_reason ? ` — ${rx.amendment_reason}` : ''}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        triggerTextFileDownload(
                          `${rx.reference_code}.txt`,
                          buildPrescriptionDownloadText(rx)
                        )
                      }
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>{p5.medicines.actions.downloadRx}</span>
                    </Button>
                  </div>
                  <ul className="mt-4 space-y-3 border-t border-border pt-4">
                    {(rx.items ?? []).map((it) => (
                      <li key={it.id} className="rounded-lg border border-border bg-canvas p-3.5 text-sm">
                        <p className="font-bold text-ink">{it.medicine_name}</p>
                        <p className="text-xs font-medium text-teal">{it.frequency_label}</p>
                        <p className="mt-1 text-ink-secondary">{it.doctor_instructions}</p>
                        <p className="mt-1 text-xs text-ink-muted">
                          {it.start_date} {it.end_date ? `→ ${it.end_date}` : ''}
                        </p>
                      </li>
                    ))}
                  </ul>
                </article>
              ))
            )}
          </div>
        ) : tab === 'history' ? (
          <div className="mt-6 rounded-xl border border-border bg-surface p-6">
            {events.length === 0 ? (
              <p className="text-sm text-ink-muted">{p5.medicines.emptyHistory}</p>
            ) : (
              <ul className="space-y-3">
                {events.map((ev) => {
                  const item = itemsById.get(ev.prescription_item_id);
                  return (
                    <li
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-ink">{item?.medicine_name ?? 'Medication'}</p>
                        <p className="text-xs text-ink-muted">
                          {formatKathmanduDateTime(ev.scheduled_for, language)}
                        </p>
                      </div>
                      <div className="text-right">
                        <span
                          className={`inline-flex rounded-md border px-2.5 py-0.5 text-xs font-semibold ${getMedicationStatusBadgeTone(
                            ev.status
                          )}`}
                        >
                          {p5.medicines.statuses[ev.status]}
                        </span>
                        <p className="mt-1 text-[11px] text-ink-muted">
                          Delivery: {ev.delivery_status}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : tab === 'refills' ? (
          <div className="mt-6 space-y-4">
            {activeRxForRefills.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface p-8 text-center">
                <p className="text-sm text-ink-muted">{p5.medicines.emptyRefills}</p>
              </div>
            ) : (
              activeRxForRefills.map((rx) => {
                const latestEnd = (rx.items ?? [])
                  .map((i) => i.end_date)
                  .filter((d): d is string => Boolean(d))
                  .sort()
                  .pop() ?? rx.valid_until;
                const derivedStatus = computeRefillStatus({
                  endDate: latestEnd,
                  currentStatus: rx.refill_status,
                  refillLeadDays,
                  todayDateKey: todayKey,
                });
                return (
                  <article key={rx.id} className="rounded-xl border border-border bg-surface p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-xs text-ink-muted">{rx.reference_code}</p>
                        <h2 className="mt-1 font-display text-lg font-bold text-ink">
                          {rx.doctor_profile?.full_name ?? 'Verified Clinician'}
                        </h2>
                        <p className="mt-1 text-xs text-ink-secondary">
                          {latestEnd ? `End date: ${latestEnd}` : p5.medicines.refillLabels.noEndDate}
                        </p>
                      </div>
                      <span className="rounded-md border border-brand/30 bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">
                        {p5.medicines.refillLabels[derivedStatus]}
                      </span>
                    </div>
                    <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                      <input
                        placeholder={p5.medicines.refillLabels.pharmacyPlaceholder}
                        value={pharmacyDrafts[rx.id] ?? ''}
                        onChange={(e) =>
                          setPharmacyDrafts((prev) => ({ ...prev, [rx.id]: e.target.value }))
                        }
                        className="min-h-10 flex-1 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
                      />
                      <Button type="button" variant="outline" size="sm" onClick={() => handleUpdateRefill(rx, 'requested')}>
                        {p5.medicines.actions.markRefillRequested}
                      </Button>
                      <Button type="button" variant="primary" size="sm" onClick={() => handleUpdateRefill(rx, 'completed')}>
                        {p5.medicines.actions.markRefillCompleted}
                      </Button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        ) : (
          <form onSubmit={handleSavePrefs} className="mt-6 space-y-6 rounded-xl border border-border bg-surface p-6">
            <div className="rounded-lg border border-brand/30 bg-brand-soft p-4 text-xs leading-relaxed text-ink">
              {p5.medicines.deliveryHonestyNote}
            </div>

            <div className="space-y-3 rounded-lg border border-border bg-canvas p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink">{p5.medicines.prefs.permissionLabel}</p>
                  <p className="mt-0.5 text-xs capitalize text-ink-muted tabular-nums">
                    {permission}
                    {pushStatus && pushStatus.activeSubscriptionCount !== null
                      ? ` · ${p5.medicines.prefs.activeDevicesLabel}: ${pushStatus.activeSubscriptionCount}`
                      : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pushBusy}
                    onClick={handleRequestPush}
                    className="min-h-11"
                  >
                    <Bell className="h-4 w-4" aria-hidden="true" />
                    <span>{p5.medicines.prefs.enablePush}</span>
                  </Button>
                  {pushStatus?.activeSubscriptionCount ? (
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={pushBusy}
                        onClick={handleTestPush}
                        className="min-h-11"
                      >
                        {p5.medicines.prefs.testPush}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={pushBusy}
                        onClick={handleDisablePush}
                        className="min-h-11"
                      >
                        {p5.medicines.prefs.disablePush}
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-ink-muted">
                {pushStatus?.webPushConfigured
                  ? p5.medicines.prefs.pushServerReady
                  : p5.medicines.prefs.pushServerMissing}
              </p>
            </div>

            <div className="space-y-3">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={inAppEnabled}
                  onChange={(e) => setInAppEnabled(e.target.checked)}
                  className="h-4 w-4 accent-brand"
                />
                <span>{p5.medicines.prefs.inAppLabel}</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={pushEnabled}
                  onChange={(e) => setPushEnabled(e.target.checked)}
                  className="h-4 w-4 accent-brand"
                />
                <span>{p5.medicines.prefs.pushLabel}</span>
              </label>
              <label className="flex cursor-pointer items-start gap-2.5 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={hidePreview}
                  onChange={(e) => setHidePreview(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-brand"
                />
                <span>
                  <span className="font-medium">{p5.medicines.prefs.privacyPreviewLabel}</span>
                  <span className="block text-xs text-ink-muted">{p5.medicines.prefs.privacyPreviewHelp}</span>
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-ink-secondary">{p5.medicines.prefs.morningTime}</label>
                <input type="time" value={morningTime} onChange={(e) => setMorningTime(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-secondary">{p5.medicines.prefs.afternoonTime}</label>
                <input type="time" value={afternoonTime} onChange={(e) => setAfternoonTime(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-secondary">{p5.medicines.prefs.eveningTime}</label>
                <input type="time" value={eveningTime} onChange={(e) => setEveningTime(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-secondary">{p5.medicines.prefs.quietStart}</label>
                <input type="time" value={quietStart} onChange={(e) => setQuietStart(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-secondary">{p5.medicines.prefs.quietEnd}</label>
                <input type="time" value={quietEnd} onChange={(e) => setQuietEnd(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-secondary">{p5.medicines.prefs.snoozeMinutes}</label>
                <input type="number" min={5} max={180} value={snoozeMinutes} onChange={(e) => setSnoozeMinutes(Number(e.target.value))} className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-secondary">{p5.medicines.prefs.refillLeadDays}</label>
                <input type="number" min={1} max={30} value={refillLeadDays} onChange={(e) => setRefillLeadDays(Number(e.target.value))} className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
              </div>
            </div>

            <Button type="submit" variant="primary" size="md" disabled={savingPrefs}>
              {savingPrefs ? 'Saving...' : p5.medicines.actions.savePrefs}
            </Button>
          </form>
        )}

        <AccessibleModal
          open={Boolean(instructionsTarget)}
          onClose={() => setInstructionsTarget(null)}
          title={p5.medicines.instructionsModalTitle}
        >
          {instructionsTarget ? (
            <div className="space-y-3 text-sm">
              <p className="font-display text-xl font-bold text-ink">{instructionsTarget.medicineName}</p>
              <p className="font-medium text-teal">{instructionsTarget.frequencyLabel}</p>
              <p className="rounded-lg border border-border bg-canvas p-3 text-ink-secondary">
                {instructionsTarget.doctorInstructions}
              </p>
              <p className="text-xs text-ink-muted">{p5.medicines.doctorSourceNote}</p>
            </div>
          ) : null}
        </AccessibleModal>
      </div>
    </ProtectedRoute>
  );
}
