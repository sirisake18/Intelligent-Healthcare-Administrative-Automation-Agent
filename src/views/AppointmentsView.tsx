import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  CalendarClock,
  CheckCircle2,
  XCircle,
  X,
  AlertCircle,
  ReceiptText,
} from 'lucide-react';
import { useHealthcare } from '../context/HealthcareContext';
import { DEPARTMENTS, TIME_SLOTS, getRelativeDate } from '../data/seedData';
import { Appointment } from '../types/healthcare';
import { DoctorAvatar } from '../components/DoctorAvatar';
import { StatusText } from '../components/StatusText';
import { ConfirmDialog } from '../components/ConfirmDialog';

type TabFilter = 'Upcoming' | 'Completed' | 'Cancelled' | 'All';

export function AppointmentsView() {
  const {
    store,
    bookAppointment,
    rescheduleAppointment,
    updateAppointmentStatus,
    findConflict,
    createBill,
    setActiveRoute,
  } = useHealthcare();

  const today = getRelativeDate(0);
  const [tab, setTab] = useState<TabFilter>('Upcoming');
  const [search, setSearch] = useState('');
  const [showBooking, setShowBooking] = useState(false);

  // Booking Form State
  const [patientId, setPatientId] = useState(store.patients[0]?.id || '');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [doctorId, setDoctorId] = useState(
    store.doctors.find((d) => d.department === DEPARTMENTS[0])?.id || store.doctors[0]?.id || ''
  );
  const [date, setDate] = useState(today);
  const [time, setTime] = useState('10:00');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');

  // Reschedule State
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null);
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState('');
  const [reschedError, setReschedError] = useState('');

  // Cancel Confirm
  const [pendingCancel, setPendingCancel] = useState<Appointment | null>(null);

  const deptDoctors = useMemo(
    () => store.doctors.filter((d) => d.department === department),
    [store.doctors, department]
  );

  const handleDepartmentChange = (nextDept: string) => {
    setDepartment(nextDept);
    const first = store.doctors.find((d) => d.department === nextDept);
    if (first) setDoctorId(first.id);
    setFormError('');
  };

  const occupiedSlotsForBooking = useMemo(() => {
    const map = new Map<string, string>();
    store.appointments
      .filter((a) => a.doctorId === doctorId && a.date === date && a.status !== 'Cancelled')
      .forEach((a) => {
        const pt = store.patients.find((p) => p.id === a.patientId);
        map.set(a.time, pt?.name || 'Booked');
      });
    return map;
  }, [store.appointments, store.patients, doctorId, date]);

  const occupiedSlotsForReschedule = useMemo(() => {
    if (!rescheduling) return new Set<string>();
    return new Set(
      store.appointments
        .filter(
          (a) =>
            a.id !== rescheduling.id &&
            a.doctorId === rescheduling.doctorId &&
            a.date === reschedDate &&
            a.status !== 'Cancelled'
        )
        .map((a) => a.time)
    );
  }, [store.appointments, rescheduling, reschedDate]);

  const filteredAppointments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.appointments
      .filter((a) => {
        if (tab === 'Upcoming') return a.status === 'Scheduled';
        if (tab === 'Completed') return a.status === 'Completed';
        if (tab === 'Cancelled') return a.status === 'Cancelled';
        return true;
      })
      .filter((a) => {
        if (!q) return true;
        const pt = store.patients.find((p) => p.id === a.patientId);
        const doc = store.doctors.find((d) => d.id === a.doctorId);
        return (
          a.id.toLowerCase().includes(q) ||
          a.department.toLowerCase().includes(q) ||
          a.reason.toLowerCase().includes(q) ||
          (pt?.name.toLowerCase().includes(q) ?? false) ||
          (doc?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [store.appointments, store.patients, store.doctors, tab, search]);

  const handleBookSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) {
      setFormError('Please select a registered patient.');
      return;
    }
    if (!doctorId) {
      setFormError('Please select a physician.');
      return;
    }
    if (!date || !time) {
      setFormError('Please choose both a date and time slot.');
      return;
    }
    const result = bookAppointment({
      patientId,
      doctorId,
      department,
      date,
      time,
      reason: reason.trim() || `${department} outpatient consultation`,
    });
    if (!result.ok) {
      setFormError(result.error || 'Could not schedule appointment.');
      return;
    }
    setFormError('');
    setReason('');
    setShowBooking(false);
    setTab('Upcoming');
  };

  const handleRescheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduling) return;
    const result = rescheduleAppointment(rescheduling.id, reschedDate, reschedTime);
    if (!result.ok) {
      setReschedError(result.error || 'Selected time slot has a conflict.');
      return;
    }
    setRescheduling(null);
    setReschedError('');
  };

  const handleGenerateBillFromAppt = (appt: Appointment) => {
    const doc = store.doctors.find((d) => d.id === appt.doctorId);
    createBill({
      patientId: appt.patientId,
      appointmentId: appt.id,
      issuedDate: today,
      dueDate: getRelativeDate(14),
      items: [
        {
          id: `LI-${Date.now()}`,
          description: `${appt.department} Consultation (${doc?.name || appt.doctorId})`,
          category: 'Consultation',
          amount: doc?.consultationFee || 150,
        },
      ],
      discount: 0,
      taxPercent: store.settings.taxPercent,
      paidAmount: 0,
      status: 'Pending',
      notes: `Generated from appointment ${appt.id} (${appt.date} ${appt.time}).`,
    });
    setActiveRoute('billing');
  };

  const liveBookingConflict =
    patientId && doctorId && date && time ? findConflict(doctorId, patientId, date, time) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Appointment Management
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Schedule visits with automatic doctor and patient conflict prevention.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setPatientId(store.patients[0]?.id || '');
            setFormError('');
            setShowBooking(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#084FA6] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Book Appointment
        </button>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/60 p-1 self-start">
          {(['Upcoming', 'Completed', 'Cancelled', 'All'] as TabFilter[]).map((t) => {
            const count =
              t === 'All'
                ? store.appointments.length
                : store.appointments.filter((a) =>
                    t === 'Upcoming' ? a.status === 'Scheduled' : a.status === t
                  ).length;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === t
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient, doctor, department..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#0B63CE] focus:outline-none"
          />
        </div>
      </div>

      {/* Appointments Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-6 py-3 font-medium">ID / Schedule</th>
                <th className="px-4 py-3 font-medium">Patient</th>
                <th className="px-4 py-3 font-medium">Doctor & Department</th>
                <th className="px-4 py-3 font-medium">Reason</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-6 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAppointments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                    No appointments found in this view.
                  </td>
                </tr>
              ) : (
                filteredAppointments.map((appt) => {
                  const patient = store.patients.find((p) => p.id === appt.patientId);
                  const doctor = store.doctors.find((d) => d.id === appt.doctorId);
                  return (
                    <tr key={appt.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 whitespace-nowrap">
                        <div className="font-mono text-xs font-medium text-[#0B63CE]">{appt.id}</div>
                        <div className="mt-0.5 font-mono text-xs text-slate-700 tabular-nums">
                          {appt.date} · {appt.time}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{patient?.name || appt.patientId}</div>
                        <div className="font-mono text-[11px] text-slate-500">{appt.patientId}</div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          {doctor && <DoctorAvatar doctor={doctor} size="sm" />}
                          <div>
                            <div className="text-xs font-medium text-slate-900">{doctor?.name || appt.doctorId}</div>
                            <div className="text-xs text-slate-500">
                              {appt.department} · {doctor?.room || 'Outpatient'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 max-w-[210px] truncate">
                        {appt.reason}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusText status={appt.status} />
                      </td>
                      <td className="px-6 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {appt.status === 'Scheduled' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setRescheduling(appt);
                                  setReschedDate(appt.date);
                                  setReschedTime(appt.time);
                                  setReschedError('');
                                }}
                                title="Reschedule"
                                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0B63CE]"
                              >
                                <CalendarClock className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => updateAppointmentStatus(appt.id, 'Completed')}
                                title="Mark Completed"
                                className="rounded-md p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingCancel(appt)}
                                title="Cancel Appointment"
                                className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                              >
                                <XCircle className="h-4 w-4" />
                              </button>
                            </>
                          )}
                          {appt.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleGenerateBillFromAppt(appt)}
                              title="Generate Invoice"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <ReceiptText className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Book Appointment Modal */}
      {showBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl animate-panel">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Book New Appointment</h3>
                <p className="text-xs text-slate-500">
                  Unavailable slots are marked automatically to prevent double-booking conflicts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBooking(false)}
                aria-label="Close booking modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleBookSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Patient *</label>
                  <select
                    value={patientId}
                    onChange={(e) => {
                      setPatientId(e.target.value);
                      setFormError('');
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                  >
                    {store.patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">Department *</label>
                  <select
                    value={department}
                    onChange={(e) => handleDepartmentChange(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">Physician *</label>
                  <select
                    value={doctorId}
                    onChange={(e) => {
                      setDoctorId(e.target.value);
                      setFormError('');
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                  >
                    {deptDoctors.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.name} · {doc.room}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">Date *</label>
                  <input
                    type="date"
                    min={today}
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setFormError('');
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-[#0B63CE] focus:outline-none"
                  />
                </div>
              </div>

              {/* Visual Time Slot Picker */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700">Time Slot *</label>
                  <span className="text-[11px] text-slate-500">
                    Grayed slots are already booked for this doctor
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {TIME_SLOTS.map((slot) => {
                    const bookedBy = occupiedSlotsForBooking.get(slot);
                    const isSelected = time === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={Boolean(bookedBy)}
                        title={bookedBy ? `Booked (${bookedBy})` : `Select ${slot}`}
                        onClick={() => {
                          setTime(slot);
                          setFormError('');
                        }}
                        className={`rounded-lg border px-2 py-2 font-mono text-xs tabular-nums transition-colors ${
                          bookedBy
                            ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through'
                            : isSelected
                              ? 'border-[#0B63CE] bg-[#0B63CE] text-white font-semibold'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-[#93C5FD] hover:bg-[#EFF6FF]'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Reason / Administrative Note</label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g., Annual follow-up consultation intake"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                />
              </div>

              {(liveBookingConflict || formError) && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{formError || liveBookingConflict?.message}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowBooking(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={Boolean(liveBookingConflict)}
                  className="rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#084FA6] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Confirm Booking
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduling && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl animate-panel">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-base font-semibold text-slate-900">
                Reschedule Appointment · {rescheduling.id}
              </h3>
              <button
                type="button"
                onClick={() => setRescheduling(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleRescheduleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">New Date</label>
                <input
                  type="date"
                  min={today}
                  value={reschedDate}
                  onChange={(e) => {
                    setReschedDate(e.target.value);
                    setReschedError('');
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-[#0B63CE] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">New Time Slot</label>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {TIME_SLOTS.map((slot) => {
                    const taken = occupiedSlotsForReschedule.has(slot);
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={taken}
                        onClick={() => {
                          setReschedTime(slot);
                          setReschedError('');
                        }}
                        className={`rounded-lg border px-2 py-2 font-mono text-xs tabular-nums ${
                          taken
                            ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through'
                            : reschedTime === slot
                              ? 'border-[#0B63CE] bg-[#0B63CE] text-white font-semibold'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-[#EFF6FF]'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
              {reschedError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {reschedError}
                </p>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRescheduling(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#084FA6]"
                >
                  Save New Time
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Cancel Appointment */}
      <ConfirmDialog
        open={Boolean(pendingCancel)}
        tone="danger"
        title="Cancel this appointment?"
        description="The time slot will be released immediately and marked as cancelled in the patient's history."
        details={
          pendingCancel
            ? [
                { label: 'Appointment ID', value: pendingCancel.id },
                {
                  label: 'Patient',
                  value:
                    store.patients.find((p) => p.id === pendingCancel.patientId)?.name ||
                    pendingCancel.patientId,
                },
                { label: 'Date & Time', value: `${pendingCancel.date} · ${pendingCancel.time}` },
              ]
            : undefined
        }
        confirmLabel="Cancel Appointment"
        onCancel={() => setPendingCancel(null)}
        onConfirm={() => {
          if (pendingCancel) {
            updateAppointmentStatus(pendingCancel.id, 'Cancelled', 'Cancelled by admin staff.');
            setPendingCancel(null);
          }
        }}
      />
    </div>
  );
}
