import { useMemo, useState } from 'react';
import { Bell, Send, CheckCircle2, CalendarClock } from 'lucide-react';
import { useHealthcare } from '../context/HealthcareContext';
import { getRelativeDate } from '../data/seedData';
import { StatusText } from '../components/StatusText';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function RemindersView() {
  const { store, updateReminderStatus, sendAllTodayReminders, updateSettings } = useHealthcare();
  const today = getRelativeDate(0);
  const tomorrow = getRelativeDate(1);
  const [confirmBatch, setConfirmBatch] = useState(false);

  const upcoming = useMemo(
    () =>
      store.appointments
        .filter((a) => a.status === 'Scheduled' && a.date >= today)
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)),
    [store.appointments, today]
  );

  const groups = useMemo(() => {
    const todayItems = upcoming.filter((a) => a.date === today);
    const tomorrowItems = upcoming.filter((a) => a.date === tomorrow);
    const laterItems = upcoming.filter((a) => a.date > tomorrow);
    return [
      { label: `Today · ${today}`, items: todayItems },
      { label: `Tomorrow · ${tomorrow}`, items: tomorrowItems },
      { label: 'Upcoming Later', items: laterItems },
    ];
  }, [upcoming, today, tomorrow]);

  const pendingTodayCount = upcoming.filter(
    (a) => a.date === today && a.reminderStatus === 'Pending'
  ).length;
  const totalPending = upcoming.filter((a) => a.reminderStatus === 'Pending').length;
  const sentCount = upcoming.filter((a) => a.reminderStatus === 'Sent').length;
  const ackCount = upcoming.filter((a) => a.reminderStatus === 'Acknowledged').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Appointment Reminders
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Track upcoming schedules and dispatch in-app reminders to front desk & notification center.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmBatch(true)}
          disabled={pendingTodayCount === 0}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#084FA6] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Send className="h-4 w-4" />
          Send Today's Pending ({pendingTodayCount})
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Upcoming</div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {upcoming.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Pending Reminders</div>
          <div className="mt-2 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {totalPending}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Dispatched</div>
          <div className="mt-2 font-display text-2xl font-bold text-[#0B63CE] tabular-nums">
            {sentCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Acknowledged</div>
          <div className="mt-2 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {ackCount}
          </div>
        </div>
      </div>

      {/* Lead Time Preference */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Bell className="h-5 w-5 text-[#0B63CE]" />
          <div>
            <div className="text-sm font-medium text-slate-900">Default Reminder Lead Time</div>
            <div className="text-xs text-slate-500">
              In-app reminders appear in the notification bell icon in the top bar.
            </div>
          </div>
        </div>
        <select
          value={store.settings.reminderLeadHours}
          onChange={(e) => updateSettings({ reminderLeadHours: Number(e.target.value) })}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#0B63CE] focus:outline-none"
        >
          <option value={2}>2 hours before</option>
          <option value={12}>12 hours before</option>
          <option value={24}>24 hours before</option>
          <option value={48}>48 hours before</option>
        </select>
      </div>

      {/* Grouped Reminders */}
      <div className="space-y-5">
        {groups.map((group) => (
          <section key={group.label} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CalendarClock className="h-4 w-4 text-[#0B63CE]" />
                {group.label}
              </div>
              <span className="text-xs text-slate-500 tabular-nums">{group.items.length} appointment(s)</span>
            </div>
            {group.items.length === 0 ? (
              <div className="px-6 py-8 text-center text-sm text-slate-500">
                No scheduled appointments in this group.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {group.items.map((appt) => {
                  const patient = store.patients.find((p) => p.id === appt.patientId);
                  const doctor = store.doctors.find((d) => d.id === appt.doctorId);
                  return (
                    <li
                      key={appt.id}
                      className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70"
                    >
                      <div className="flex items-start gap-4">
                        <div className="min-w-[78px] font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          <div>{appt.time}</div>
                          <div className="text-[11px] font-normal text-slate-500">{appt.date}</div>
                        </div>
                        <div>
                          <div className="text-sm font-medium text-slate-900">
                            {patient?.name || appt.patientId}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-600">
                            {doctor?.name || appt.doctorId} · {appt.department} · {patient?.contact || 'No phone'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 self-end sm:self-auto">
                        <StatusText status={appt.reminderStatus} />
                        {appt.reminderStatus === 'Pending' && (
                          <button
                            type="button"
                            onClick={() => updateReminderStatus(appt.id, 'Sent', true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#0B63CE] hover:bg-[#EFF6FF]"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Send Reminder
                          </button>
                        )}
                        {appt.reminderStatus === 'Sent' && (
                          <button
                            type="button"
                            onClick={() => updateReminderStatus(appt.id, 'Acknowledged')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Acknowledge
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
      </div>

      <ConfirmDialog
        open={confirmBatch}
        title="Send all pending reminders for today?"
        description={`This will dispatch ${pendingTodayCount} in-app reminder notification(s) for today's scheduled appointments and update their status to Sent.`}
        confirmLabel="Send Reminders"
        onCancel={() => setConfirmBatch(false)}
        onConfirm={() => {
          sendAllTodayReminders();
          setConfirmBatch(false);
        }}
      />
    </div>
  );
}
