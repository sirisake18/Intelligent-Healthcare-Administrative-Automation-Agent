import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { createSeedData } from '../data/seedData';
import {
  ActivityItem,
  AdminDocument,
  Appointment,
  AppointmentStatus,
  Bill,
  ClinicSettings,
  HealthcareDataStore,
  InsuranceRecord,
  NavRoute,
  Patient,
} from '../types/healthcare';

const STORAGE_KEY = 'mediadmin_ai_store_v1';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

interface HealthcareContextValue {
  store: HealthcareDataStore;
  activeRoute: NavRoute;
  setActiveRoute: (route: NavRoute) => void;
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  // Patients
  addPatient: (patient: Omit<Patient, 'id' | 'registeredAt'>) => Patient;
  updatePatient: (id: string, patch: Partial<Omit<Patient, 'id' | 'registeredAt'>>) => void;
  deletePatient: (id: string) => void;
  // Appointments
  findConflict: (
    doctorId: string,
    patientId: string,
    date: string,
    time: string,
    excludeAppointmentId?: string
  ) => { type: 'doctor' | 'patient'; message: string } | null;
  bookAppointment: (
    appt: Omit<Appointment, 'id' | 'createdAt' | 'status' | 'reminderStatus'>
  ) => { ok: boolean; error?: string; appointment?: Appointment };
  rescheduleAppointment: (
    id: string,
    date: string,
    time: string
  ) => { ok: boolean; error?: string };
  updateAppointmentStatus: (id: string, status: AppointmentStatus, notes?: string) => void;
  updateReminderStatus: (id: string, status: Appointment['reminderStatus'], notify?: boolean) => void;
  sendAllTodayReminders: () => number;
  // Insurance
  addInsurance: (record: Omit<InsuranceRecord, 'id' | 'updatedAt'>) => InsuranceRecord;
  updateInsurance: (id: string, patch: Partial<Omit<InsuranceRecord, 'id'>>) => void;
  deleteInsurance: (id: string) => void;
  // Billing
  createBill: (bill: Omit<Bill, 'id' | 'invoiceNumber'>) => Bill;
  updateBill: (id: string, patch: Partial<Omit<Bill, 'id' | 'invoiceNumber'>>) => void;
  markBillPaid: (
    id: string,
    paymentMethod: NonNullable<Bill['paymentMethod']>,
    amount?: number
  ) => void;
  deleteBill: (id: string) => void;
  // Documents
  addDocument: (doc: Omit<AdminDocument, 'id' | 'uploadedAt'>) => AdminDocument;
  updateDocument: (id: string, patch: Partial<Omit<AdminDocument, 'id'>>) => void;
  deleteDocument: (id: string) => void;
  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  // Settings & Demo
  updateSettings: (patch: Partial<ClinicSettings>) => void;
  updateDoctorFee: (doctorId: string, fee: number) => void;
  resetDemoData: () => void;
  importFullBackup: (json: string) => { ok: boolean; error?: string };
  logActivity: (type: ActivityItem['type'], title: string, detail: string) => void;
}

const HealthcareContext = createContext<HealthcareContextValue | null>(null);

function loadInitialStore(): HealthcareDataStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedData();
    const parsed = JSON.parse(raw) as HealthcareDataStore;
    if (
      parsed &&
      Array.isArray(parsed.patients) &&
      Array.isArray(parsed.doctors) &&
      Array.isArray(parsed.appointments) &&
      parsed.settings
    ) {
      return parsed;
    }
  } catch {
    // ignore corrupt localStorage
  }
  return createSeedData();
}

export function HealthcareProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<HealthcareDataStore>(loadInitialStore);
  const [activeRoute, setActiveRoute] = useState<NavRoute>('dashboard');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Storage quota guard
    }
  }, [store]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const makeActivity = (
    type: ActivityItem['type'],
    title: string,
    detail: string
  ): ActivityItem => ({
    id: `ACT-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    type,
    title,
    detail,
    timestamp: new Date().toISOString(),
  });

  const logActivity = useCallback(
    (type: ActivityItem['type'], title: string, detail: string) => {
      setStore((prev) => ({
        ...prev,
        activities: [makeActivity(type, title, detail), ...prev.activities].slice(0, 40),
      }));
    },
    []
  );

  // Patients
  const addPatient = useCallback(
    (input: Omit<Patient, 'id' | 'registeredAt'>): Patient => {
      const existingNums = store.patients
        .map((p) => Number(p.id.split('-').pop() || '1000'))
        .filter((n) => !Number.isNaN(n));
      const nextNum = (existingNums.length ? Math.max(...existingNums) : 1000) + 1;
      const patient: Patient = {
        ...input,
        id: `PAT-2026-${nextNum}`,
        registeredAt: new Date().toISOString().slice(0, 10),
      };
      setStore((prev) => ({
        ...prev,
        patients: [patient, ...prev.patients],
        activities: [
          makeActivity('patient', 'New patient registered', `${patient.name} (${patient.id}) added.`),
          ...prev.activities,
        ].slice(0, 40),
      }));
      pushToast(`Patient ${patient.name} registered (${patient.id}).`);
      return patient;
    },
    [store.patients, pushToast]
  );

  const updatePatient = useCallback(
    (id: string, patch: Partial<Omit<Patient, 'id' | 'registeredAt'>>) => {
      setStore((prev) => {
        const updated = prev.patients.map((p) => (p.id === id ? { ...p, ...patch } : p));
        const target = updated.find((p) => p.id === id);
        return {
          ...prev,
          patients: updated,
          activities: [
            makeActivity('patient', 'Patient record updated', `${target?.name || id} (${id}) edited.`),
            ...prev.activities,
          ].slice(0, 40),
        };
      });
      pushToast('Patient record updated.');
    },
    [pushToast]
  );

  const deletePatient = useCallback(
    (id: string) => {
      setStore((prev) => {
        const target = prev.patients.find((p) => p.id === id);
        return {
          ...prev,
          patients: prev.patients.filter((p) => p.id !== id),
          appointments: prev.appointments.filter((a) => a.patientId !== id),
          insurance: prev.insurance.filter((i) => i.patientId !== id),
          bills: prev.bills.filter((b) => b.patientId !== id),
          documents: prev.documents.filter((d) => d.patientId !== id),
          activities: [
            makeActivity(
              'patient',
              'Patient record deleted',
              `${target?.name || id} (${id}) and linked records removed.`
            ),
            ...prev.activities,
          ].slice(0, 40),
        };
      });
      pushToast('Patient record deleted.', 'info');
    },
    [pushToast]
  );

  // Appointments conflict check
  const findConflict = useCallback(
    (
      doctorId: string,
      patientId: string,
      date: string,
      time: string,
      excludeAppointmentId?: string
    ): { type: 'doctor' | 'patient'; message: string } | null => {
      const doctorConflict = store.appointments.find(
        (a) =>
          a.id !== excludeAppointmentId &&
          a.status !== 'Cancelled' &&
          a.doctorId === doctorId &&
          a.date === date &&
          a.time === time
      );
      if (doctorConflict) {
        const doc = store.doctors.find((d) => d.id === doctorId);
        return {
          type: 'doctor',
          message: `${doc?.name || 'Selected doctor'} already has an appointment booked on ${date} at ${time}. Please pick another time slot.`,
        };
      }
      const patientConflict = store.appointments.find(
        (a) =>
          a.id !== excludeAppointmentId &&
          a.status !== 'Cancelled' &&
          a.patientId === patientId &&
          a.date === date &&
          a.time === time
      );
      if (patientConflict) {
        const pt = store.patients.find((p) => p.id === patientId);
        return {
          type: 'patient',
          message: `${pt?.name || 'This patient'} already has another appointment scheduled on ${date} at ${time}.`,
        };
      }
      return null;
    },
    [store.appointments, store.doctors, store.patients]
  );

  const bookAppointment = useCallback(
    (input: Omit<Appointment, 'id' | 'createdAt' | 'status' | 'reminderStatus'>) => {
      const conflict = findConflict(input.doctorId, input.patientId, input.date, input.time);
      if (conflict) {
        return { ok: false, error: conflict.message };
      }
      const existingNums = store.appointments
        .map((a) => Number(a.id.split('-').pop() || '5000'))
        .filter((n) => !Number.isNaN(n));
      const nextNum = (existingNums.length ? Math.max(...existingNums) : 5000) + 1;
      const appointment: Appointment = {
        ...input,
        id: `APT-${nextNum}`,
        status: 'Scheduled',
        reminderStatus: 'Pending',
        createdAt: new Date().toISOString().slice(0, 10),
      };
      const patient = store.patients.find((p) => p.id === input.patientId);
      const doctor = store.doctors.find((d) => d.id === input.doctorId);

      setStore((prev) => ({
        ...prev,
        appointments: [appointment, ...prev.appointments],
        activities: [
          makeActivity(
            'appointment',
            'Appointment booked',
            `${patient?.name || input.patientId} with ${doctor?.name || input.doctorId} on ${input.date} at ${input.time}.`
          ),
          ...prev.activities,
        ].slice(0, 40),
        notifications: prev.settings.autoNotifyOnBooking
          ? [
              {
                id: `NOT-${Date.now()}`,
                title: 'New appointment scheduled',
                message: `${patient?.name || input.patientId} booked with ${doctor?.name || input.doctorId} (${input.date} · ${input.time}).`,
                createdAt: new Date().toISOString(),
                read: false,
                route: 'appointments' as NavRoute,
              },
              ...prev.notifications,
            ].slice(0, 25)
          : prev.notifications,
      }));
      pushToast(`Appointment ${appointment.id} confirmed for ${input.date} at ${input.time}.`);
      return { ok: true, appointment };
    },
    [findConflict, store.appointments, store.doctors, store.patients, pushToast]
  );

  const rescheduleAppointment = useCallback(
    (id: string, date: string, time: string) => {
      const target = store.appointments.find((a) => a.id === id);
      if (!target) return { ok: false, error: 'Appointment not found.' };
      const conflict = findConflict(target.doctorId, target.patientId, date, time, id);
      if (conflict) return { ok: false, error: conflict.message };
      const patient = store.patients.find((p) => p.id === target.patientId);

      setStore((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === id ? { ...a, date, time, status: 'Scheduled', reminderStatus: 'Pending' } : a
        ),
        activities: [
          makeActivity(
            'appointment',
            'Appointment rescheduled',
            `${patient?.name || target.patientId} moved to ${date} at ${time}.`
          ),
          ...prev.activities,
        ].slice(0, 40),
      }));
      pushToast(`Appointment ${id} rescheduled to ${date} at ${time}.`);
      return { ok: true };
    },
    [findConflict, store.appointments, store.patients, pushToast]
  );

  const updateAppointmentStatus = useCallback(
    (id: string, status: AppointmentStatus, notes?: string) => {
      setStore((prev) => {
        const target = prev.appointments.find((a) => a.id === id);
        const patient = prev.patients.find((p) => p.id === target?.patientId);
        return {
          ...prev,
          appointments: prev.appointments.map((a) =>
            a.id === id ? { ...a, status, ...(notes !== undefined ? { notes } : {}) } : a
          ),
          activities: [
            makeActivity(
              'appointment',
              `Appointment ${status.toLowerCase()}`,
              `${patient?.name || target?.patientId || id} (${id}).`
            ),
            ...prev.activities,
          ].slice(0, 40),
        };
      });
      pushToast(`Appointment marked as ${status}.`, status === 'Cancelled' ? 'info' : 'success');
    },
    [pushToast]
  );

  const updateReminderStatus = useCallback(
    (id: string, reminderStatus: Appointment['reminderStatus'], notify = false) => {
      setStore((prev) => {
        const target = prev.appointments.find((a) => a.id === id);
        const patient = prev.patients.find((p) => p.id === target?.patientId);
        const doctor = prev.doctors.find((d) => d.id === target?.doctorId);
        const nextNotifications =
          notify && target
            ? [
                {
                  id: `NOT-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  title: `Reminder sent to ${patient?.name || target.patientId}`,
                  message: `Upcoming visit with ${doctor?.name || target.doctorId} on ${target.date} at ${target.time}.`,
                  createdAt: new Date().toISOString(),
                  read: false,
                  route: 'reminders' as NavRoute,
                },
                ...prev.notifications,
              ].slice(0, 25)
            : prev.notifications;

        return {
          ...prev,
          appointments: prev.appointments.map((a) => (a.id === id ? { ...a, reminderStatus } : a)),
          notifications: nextNotifications,
          activities: [
            makeActivity(
              'reminder',
              `Reminder ${reminderStatus.toLowerCase()}`,
              `${patient?.name || id} (${target?.date || ''} ${target?.time || ''}).`
            ),
            ...prev.activities,
          ].slice(0, 40),
        };
      });
      pushToast(`Reminder marked as ${reminderStatus}.`);
    },
    [pushToast]
  );

  const sendAllTodayReminders = useCallback(() => {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
      today.getDate()
    ).padStart(2, '0')}`;
    let count = 0;
    setStore((prev) => {
      const pendingToday = prev.appointments.filter(
        (a) => a.date === todayStr && a.status === 'Scheduled' && a.reminderStatus === 'Pending'
      );
      count = pendingToday.length;
      if (count === 0) return prev;
      const pendingIds = new Set(pendingToday.map((a) => a.id));
      return {
        ...prev,
        appointments: prev.appointments.map((a) =>
          pendingIds.has(a.id) ? { ...a, reminderStatus: 'Sent' } : a
        ),
        notifications: [
          {
            id: `NOT-${Date.now()}`,
            title: `${count} appointment reminder(s) sent`,
            message: `In-app reminders dispatched for today's (${todayStr}) scheduled visits.`,
            createdAt: new Date().toISOString(),
            read: false,
            route: 'reminders' as NavRoute,
          },
          ...prev.notifications,
        ].slice(0, 25),
        activities: [
          makeActivity('reminder', 'Batch reminders dispatched', `${count} reminder(s) sent for today.`),
          ...prev.activities,
        ].slice(0, 40),
      };
    });
    if (count > 0) {
      pushToast(`Sent ${count} reminder(s) for today's appointments.`);
    } else {
      pushToast('No pending reminders remaining for today.', 'info');
    }
    return count;
  }, [pushToast]);

  // Insurance
  const addInsurance = useCallback(
    (input: Omit<InsuranceRecord, 'id' | 'updatedAt'>): InsuranceRecord => {
      const record: InsuranceRecord = {
        ...input,
        id: `INS-${Math.floor(3100 + Math.random() * 6800)}`,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      const patient = store.patients.find((p) => p.id === input.patientId);
      setStore((prev) => ({
        ...prev,
        insurance: [record, ...prev.insurance],
        activities: [
          makeActivity(
            'insurance',
            'Insurance record added',
            `${patient?.name || input.patientId} · ${input.provider} (${input.policyNumber}).`
          ),
          ...prev.activities,
        ].slice(0, 40),
      }));
      pushToast(`Insurance policy ${input.policyNumber} added.`);
      return record;
    },
    [store.patients, pushToast]
  );

  const updateInsurance = useCallback(
    (id: string, patch: Partial<Omit<InsuranceRecord, 'id'>>) => {
      setStore((prev) => {
        const target = prev.insurance.find((i) => i.id === id);
        const patient = prev.patients.find((p) => p.id === target?.patientId);
        return {
          ...prev,
          insurance: prev.insurance.map((i) =>
            i.id === id ? { ...i, ...patch, updatedAt: new Date().toISOString().slice(0, 10) } : i
          ),
          activities: [
            makeActivity(
              'insurance',
              'Insurance record updated',
              `${patient?.name || target?.patientId || id} · ${patch.status || target?.provider || ''}`
            ),
            ...prev.activities,
          ].slice(0, 40),
        };
      });
      pushToast('Insurance record updated.');
    },
    [pushToast]
  );

  const deleteInsurance = useCallback(
    (id: string) => {
      setStore((prev) => ({
        ...prev,
        insurance: prev.insurance.filter((i) => i.id !== id),
        activities: [
          makeActivity('insurance', 'Insurance record removed', `Policy record ${id} deleted.`),
          ...prev.activities,
        ].slice(0, 40),
      }));
      pushToast('Insurance record deleted.', 'info');
    },
    [pushToast]
  );

  // Billing
  const createBill = useCallback(
    (input: Omit<Bill, 'id' | 'invoiceNumber'>): Bill => {
      const existingNums = store.bills
        .map((b) => Number(b.invoiceNumber.split('-').pop() || '800'))
        .filter((n) => !Number.isNaN(n));
      const nextNum = String((existingNums.length ? Math.max(...existingNums) : 800) + 1).padStart(4, '0');
      const bill: Bill = {
        ...input,
        id: `BILL-${Date.now().toString().slice(-4)}`,
        invoiceNumber: `INV-2026-${nextNum}`,
      };
      const patient = store.patients.find((p) => p.id === input.patientId);
      setStore((prev) => ({
        ...prev,
        bills: [bill, ...prev.bills],
        activities: [
          makeActivity(
            'billing',
            'Invoice generated',
            `${bill.invoiceNumber} created for ${patient?.name || input.patientId}.`
          ),
          ...prev.activities,
        ].slice(0, 40),
      }));
      pushToast(`Invoice ${bill.invoiceNumber} created.`);
      return bill;
    },
    [store.bills, store.patients, pushToast]
  );

  const updateBill = useCallback(
    (id: string, patch: Partial<Omit<Bill, 'id' | 'invoiceNumber'>>) => {
      setStore((prev) => ({
        ...prev,
        bills: prev.bills.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      }));
      pushToast('Invoice updated.');
    },
    [pushToast]
  );

  const markBillPaid = useCallback(
    (id: string, paymentMethod: NonNullable<Bill['paymentMethod']>, amount?: number) => {
      setStore((prev) => {
        const target = prev.bills.find((b) => b.id === id);
        if (!target) return prev;
        const subtotal = target.items.reduce((s, item) => s + Number(item.amount || 0), 0);
        const taxable = Math.max(subtotal - Number(target.discount || 0), 0);
        const grandTotal = +(taxable + taxable * (Number(target.taxPercent || 0) / 100)).toFixed(2);
        const nextPaid = amount !== undefined ? Math.min(amount, grandTotal) : grandTotal;
        const nextStatus: Bill['status'] = nextPaid >= grandTotal - 0.01 ? 'Paid' : nextPaid > 0 ? 'Partially Paid' : 'Pending';
        const patient = prev.patients.find((p) => p.id === target.patientId);

        return {
          ...prev,
          bills: prev.bills.map((b) =>
            b.id === id ? { ...b, paidAmount: nextPaid, paymentMethod, status: nextStatus } : b
          ),
          activities: [
            makeActivity(
              'billing',
              `Invoice marked ${nextStatus.toLowerCase()}`,
              `${target.invoiceNumber} for ${patient?.name || target.patientId} via ${paymentMethod}.`
            ),
            ...prev.activities,
          ].slice(0, 40),
        };
      });
      pushToast('Payment recorded successfully.');
    },
    [pushToast]
  );

  const deleteBill = useCallback(
    (id: string) => {
      setStore((prev) => {
        const target = prev.bills.find((b) => b.id === id);
        return {
          ...prev,
          bills: prev.bills.filter((b) => b.id !== id),
          activities: [
            makeActivity(
              'billing',
              'Invoice deleted',
              `${target?.invoiceNumber || id} removed from billing ledger.`
            ),
            ...prev.activities,
          ].slice(0, 40),
        };
      });
      pushToast('Invoice deleted.', 'info');
    },
    [pushToast]
  );

  // Documents
  const addDocument = useCallback(
    (input: Omit<AdminDocument, 'id' | 'uploadedAt'>): AdminDocument => {
      const doc: AdminDocument = {
        ...input,
        id: `DOCREC-${Date.now().toString().slice(-5)}`,
        uploadedAt: new Date().toISOString().slice(0, 10),
      };
      const patient = store.patients.find((p) => p.id === input.patientId);
      setStore((prev) => ({
        ...prev,
        documents: [doc, ...prev.documents],
        activities: [
          makeActivity(
            'document',
            'Document uploaded',
            `${doc.title} (${doc.category}) linked to ${patient?.name || input.patientId}.`
          ),
          ...prev.activities,
        ].slice(0, 40),
      }));
      pushToast(`Document "${doc.title}" saved.`);
      return doc;
    },
    [store.patients, pushToast]
  );

  const updateDocument = useCallback(
    (id: string, patch: Partial<Omit<AdminDocument, 'id'>>) => {
      setStore((prev) => ({
        ...prev,
        documents: prev.documents.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      }));
      pushToast('Document updated.');
    },
    [pushToast]
  );

  const deleteDocument = useCallback(
    (id: string) => {
      setStore((prev) => {
        const target = prev.documents.find((d) => d.id === id);
        return {
          ...prev,
          documents: prev.documents.filter((d) => d.id !== id),
          activities: [
            makeActivity('document', 'Document removed', `${target?.title || id} deleted.`),
            ...prev.activities,
          ].slice(0, 40),
        };
      });
      pushToast('Document removed.', 'info');
    },
    [pushToast]
  );

  // Notifications
  const markNotificationRead = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setStore((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const clearNotifications = useCallback(() => {
    setStore((prev) => ({ ...prev, notifications: [] }));
  }, []);

  // Settings
  const updateSettings = useCallback(
    (patch: Partial<ClinicSettings>) => {
      setStore((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
      if (!('demoBannerDismissed' in patch)) {
        pushToast('Settings saved.');
      }
    },
    [pushToast]
  );

  const updateDoctorFee = useCallback(
    (doctorId: string, fee: number) => {
      setStore((prev) => ({
        ...prev,
        doctors: prev.doctors.map((d) =>
          d.id === doctorId ? { ...d, consultationFee: Math.max(0, fee) } : d
        ),
      }));
      pushToast('Consultation fee updated.');
    },
    [pushToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedData();
    setStore(fresh);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    pushToast('Demo dataset restored to initial sample records.', 'info');
  }, [pushToast]);

  const importFullBackup = useCallback(
    (json: string) => {
      try {
        const parsed = JSON.parse(json) as HealthcareDataStore;
        if (!Array.isArray(parsed.patients) || !Array.isArray(parsed.appointments) || !parsed.settings) {
          return { ok: false, error: 'Invalid backup file structure.' };
        }
        setStore(parsed);
        pushToast('Backup imported successfully.');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not parse JSON backup file.' };
      }
    },
    [pushToast]
  );

  return (
    <HealthcareContext.Provider
      value={{
        store,
        activeRoute,
        setActiveRoute,
        toasts,
        pushToast,
        dismissToast,
        addPatient,
        updatePatient,
        deletePatient,
        findConflict,
        bookAppointment,
        rescheduleAppointment,
        updateAppointmentStatus,
        updateReminderStatus,
        sendAllTodayReminders,
        addInsurance,
        updateInsurance,
        deleteInsurance,
        createBill,
        updateBill,
        markBillPaid,
        deleteBill,
        addDocument,
        updateDocument,
        deleteDocument,
        markNotificationRead,
        markAllNotificationsRead,
        clearNotifications,
        updateSettings,
        updateDoctorFee,
        resetDemoData,
        importFullBackup,
        logActivity,
      }}
    >
      {children}
    </HealthcareContext.Provider>
  );
}

export function useHealthcare() {
  const ctx = useContext(HealthcareContext);
  if (!ctx) throw new Error('useHealthcare must be used inside HealthcareProvider');
  return ctx;
}
