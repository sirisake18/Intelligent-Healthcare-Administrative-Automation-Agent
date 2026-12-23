import React, { useRef, useState } from 'react';
import { Save, RotateCcw, Download, Upload } from 'lucide-react';
import { useHealthcare } from '../context/HealthcareContext';
import { CLINIC_BANNER_URL } from '../data/seedData';
import { downloadTextFile } from '../utils/formatters';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DoctorAvatar } from '../components/DoctorAvatar';

export function SettingsView() {
  const {
    store,
    updateSettings,
    updateDoctorFee,
    resetDemoData,
    importFullBackup,
    pushToast,
  } = useHealthcare();

  const [form, setForm] = useState(store.settings);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      clinicName: form.clinicName.trim() || store.settings.clinicName,
      address: form.address.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      visitingHours: form.visitingHours.trim(),
      taxPercent: Math.max(0, Math.min(50, Number(form.taxPercent) || 0)),
      currencySymbol: form.currencySymbol.trim() || '$',
      reminderLeadHours: Number(form.reminderLeadHours) || 24,
      autoNotifyOnBooking: form.autoNotifyOnBooking,
    });
  };

  const handleExportBackup = () => {
    downloadTextFile(
      `mediadmin_backup_${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(store, null, 2),
      'application/json'
    );
    pushToast('Full JSON backup downloaded.');
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const res = importFullBackup(content);
      if (!res.ok) {
        pushToast(res.error || 'Import failed.', 'error');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Settings & Demo Data
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Configure facility details shown on invoices, consultation fees, and local demonstration data.
        </p>
      </div>

      {/* Facility Visual Banner */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="relative h-44 w-full bg-slate-100">
          <img
            src={CLINIC_BANNER_URL}
            alt="Modern outpatient clinic reception lobby"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent" />
          <div className="absolute bottom-4 left-5 right-5 text-white">
            <h3 className="font-display text-xl font-bold">{store.settings.clinicName}</h3>
            <p className="text-xs text-slate-200">{store.settings.visitingHours}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Clinic Profile Form */}
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2 space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-900">Hospital / Clinic Profile</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Facility Name</label>
              <input
                type="text"
                value={form.clinicName}
                onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Admin Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Address</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Visiting Hours</label>
              <input
                type="text"
                value={form.visitingHours}
                onChange={(e) => setForm({ ...form, visitingHours: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Default Tax Rate (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                step="0.5"
                value={form.taxPercent}
                onChange={(e) => setForm({ ...form, taxPercent: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-[#0B63CE] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Currency Symbol</label>
              <input
                type="text"
                maxLength={4}
                value={form.currencySymbol}
                onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 pt-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.autoNotifyOnBooking}
              onChange={(e) => setForm({ ...form, autoNotifyOnBooking: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-[#0B63CE]"
            />
            Automatically add in-app notification when new appointments are booked
          </label>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#084FA6]"
            >
              <Save className="h-4 w-4" />
              Save Settings
            </button>
          </div>
        </form>

        {/* Demo Data Controls */}
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">Demo Data Management</h3>
            <p className="text-xs leading-relaxed text-slate-600">
              All records are stored in your browser's local storage so the demo works immediately without login or paid services.
            </p>
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
                Export JSON Backup
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Upload className="h-4 w-4" />
                Import JSON Backup
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => handleImportFile(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
              >
                <RotateCcw className="h-4 w-4" />
                Reset Sample Data
              </button>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-sm font-semibold text-slate-900">Privacy & Disclaimer</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              MediAdmin AI is a college demonstration application showcasing administrative workflow automation with fictional patient data. It is not certified for real PHI storage or clinical diagnosis.
            </p>
          </section>
        </div>
      </div>

      {/* Physician Consultation Fees */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="text-base font-semibold text-slate-900">Physician Consultation Fees</h3>
          <p className="text-xs text-slate-500">Used when generating invoices directly from appointments</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-6 py-3 font-medium">Physician</th>
                <th className="px-4 py-3 font-medium">Department</th>
                <th className="px-4 py-3 font-medium">Room & Hours</th>
                <th className="px-6 py-3 text-right font-medium">Fee ({store.settings.currencySymbol})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {store.doctors.map((doc) => (
                <tr key={doc.id}>
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-3">
                      <DoctorAvatar doctor={doc} size="sm" />
                      <div>
                        <div className="text-sm font-medium text-slate-900">{doc.name}</div>
                        <div className="text-xs text-slate-500">{doc.specialty}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">{doc.department}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {doc.room} · {doc.workingHours}
                  </td>
                  <td className="px-6 py-3 text-right">
                    <input
                      type="number"
                      min={0}
                      value={doc.consultationFee}
                      onChange={(e) => updateDoctorFee(doc.id, Number(e.target.value) || 0)}
                      className="w-24 rounded-lg border border-slate-200 px-2.5 py-1.5 text-right font-mono text-xs tabular-nums focus:border-[#0B63CE] focus:outline-none"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={confirmReset}
        tone="danger"
        title="Reset all demo data?"
        description="This will replace your current patients, appointments, insurance records, bills, documents, and settings with the original fictional sample dataset."
        confirmLabel="Reset Data"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetDemoData();
          setConfirmReset(false);
        }}
      />
    </div>
  );
}
