import React, { useMemo, useState } from 'react';
import { Search, Plus, Pencil, Trash2, Eye, X, CalendarPlus } from 'lucide-react';
import { useHealthcare } from '../context/HealthcareContext';
import { Gender, Patient } from '../types/healthcare';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { StatusText } from '../components/StatusText';
import { calculateBillTotals, formatCurrency } from '../utils/formatters';

interface PatientFormState {
  name: string;
  age: string;
  gender: Gender;
  contact: string;
  email: string;
  address: string;
  bloodGroup: string;
  emergencyContact: string;
}

const EMPTY_FORM: PatientFormState = {
  name: '',
  age: '',
  gender: 'Female',
  contact: '',
  email: '',
  address: '',
  bloodGroup: 'O+',
  emergencyContact: '',
};

export function PatientsView() {
  const { store, addPatient, updatePatient, deletePatient, setActiveRoute } = useHealthcare();
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<'All' | Gender>('All');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Patient | null>(null);
  const [form, setForm] = useState<PatientFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Patient | null>(null);

  const sym = store.settings.currencySymbol || '$';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.patients.filter((p) => {
      if (genderFilter !== 'All' && p.gender !== genderFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.contact.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q)
      );
    });
  }, [store.patients, search, genderFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setShowForm(true);
  };

  const openEdit = (p: Patient) => {
    setEditing(p);
    setForm({
      name: p.name,
      age: String(p.age),
      gender: p.gender,
      contact: p.contact,
      email: p.email,
      address: p.address,
      bloodGroup: p.bloodGroup,
      emergencyContact: p.emergencyContact,
    });
    setErrors({});
    setShowForm(true);
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (form.name.trim().length < 2) next.name = 'Enter the patient full name (min 2 characters).';
    const ageNum = Number(form.age);
    if (!form.age || Number.isNaN(ageNum) || ageNum < 0 || ageNum > 120) {
      next.age = 'Enter a valid age between 0 and 120.';
    }
    if (form.contact.trim().length < 7) next.contact = 'Enter a valid contact phone number.';
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (form.address.trim().length < 5) next.address = 'Enter the patient residential address.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const payload = {
      name: form.name.trim(),
      age: Number(form.age),
      gender: form.gender,
      contact: form.contact.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
      bloodGroup: form.bloodGroup,
      emergencyContact: form.emergencyContact.trim() || 'Not provided',
    };
    if (editing) {
      updatePatient(editing.id, payload);
      if (selectedPatient?.id === editing.id) {
        setSelectedPatient({ ...editing, ...payload });
      }
    } else {
      addPatient(payload);
    }
    setShowForm(false);
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Patient Registration
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Register patients, generate unique IDs, and manage linked clinic records.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#084FA6] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Register New Patient
        </button>
      </div>

      {/* Registration / Edit Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl animate-panel">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  {editing ? `Edit Patient · ${editing.id}` : 'Register New Patient'}
                </h3>
                <p className="text-xs text-slate-500">
                  {editing
                    ? 'Update demographic and contact details below.'
                    : 'A unique Patient ID (PAT-2026-XXXX) will be generated automatically.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Close form"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">Full Name *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Jordan Patel"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                />
                {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Age *</label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={form.age}
                  onChange={(e) => setForm({ ...form, age: e.target.value })}
                  placeholder="e.g., 36"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-[#0B63CE] focus:outline-none"
                />
                {errors.age && <p className="mt-1 text-xs text-red-600">{errors.age}</p>}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Gender *</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Contact Number *</label>
                <input
                  type="tel"
                  value={form.contact}
                  onChange={(e) => setForm({ ...form, contact: e.target.value })}
                  placeholder="+1 (503) 555-0199"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                />
                {errors.contact && <p className="mt-1 text-xs text-red-600">{errors.contact}</p>}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Email Address</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="patient@example.com"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                />
                {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">Residential Address *</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Street, City, State, ZIP"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                />
                {errors.address && <p className="mt-1 text-xs text-red-600">{errors.address}</p>}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Blood Group</label>
                <select
                  value={form.bloodGroup}
                  onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                >
                  {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Emergency Contact</label>
                <input
                  type="text"
                  value={form.emergencyContact}
                  onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
                  placeholder="Name · Phone number"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                />
              </div>

              <div className="mt-2 flex items-center justify-end gap-2.5 sm:col-span-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#084FA6]"
                >
                  {editing ? 'Save Changes' : 'Register Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, patient ID, phone, or email..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#0B63CE] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/60 p-1 self-start">
          {(['All', 'Female', 'Male', 'Other'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGenderFilter(g)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                genderFilter === g
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Patient Directory Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-6 py-3 font-medium">Patient ID</th>
                <th className="px-4 py-3 font-medium">Patient Name</th>
                <th className="px-4 py-3 font-medium">Age / Gender</th>
                <th className="px-4 py-3 font-medium">Contact</th>
                <th className="px-4 py-3 font-medium">Insurance</th>
                <th className="px-4 py-3 font-medium">Registered</th>
                <th className="px-6 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-sm text-slate-500">
                    No matching patient records found. Try adjusting your search or register a new patient.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const ins = store.insurance.find((i) => i.patientId === p.id);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 font-mono text-xs font-medium text-[#0B63CE] whitespace-nowrap">
                        {p.id}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-900">{p.name}</div>
                        <div className="text-xs text-slate-500 truncate max-w-[220px]">{p.address}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap tabular-nums">
                        {p.age} yrs · {p.gender} · {p.bloodGroup}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                        <div>{p.contact}</div>
                        {p.email && <div className="text-slate-500">{p.email}</div>}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {ins ? (
                          <StatusText status={ins.status} />
                        ) : (
                          <span className="text-xs text-slate-400">None on file</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {p.registeredAt}
                      </td>
                      <td className="px-6 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedPatient(p)}
                            aria-label={`View ${p.name}`}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            aria-label={`Edit ${p.name}`}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0B63CE]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(p)}
                            aria-label={`Delete ${p.name}`}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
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

      {/* Patient Detail Drawer */}
      {selectedPatient && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
          onClick={() => setSelectedPatient(null)}
        >
          <div
            className="h-full w-full max-w-lg overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-xl animate-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="font-mono text-xs text-[#0B63CE]">{selectedPatient.id}</p>
                <h3 className="mt-1 font-display text-xl font-bold text-slate-900">
                  {selectedPatient.name}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedPatient.age} years · {selectedPatient.gender} · Blood Group {selectedPatient.bloodGroup}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPatient(null)}
                aria-label="Close patient details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-5 space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Phone</dt>
                <dd className="text-slate-900">{selectedPatient.contact}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Email</dt>
                <dd className="text-slate-900">{selectedPatient.email || '—'}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Address</dt>
                <dd className="text-right text-slate-900">{selectedPatient.address}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Emergency Contact</dt>
                <dd className="text-right text-slate-900">{selectedPatient.emergencyContact}</dd>
              </div>
            </dl>

            <div className="mt-6 flex items-center gap-2">
              <button
                type="button"
                onClick={() => openEdit(selectedPatient)}
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Edit Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedPatient(null);
                  setActiveRoute('appointments');
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0B63CE] px-3 py-2 text-xs font-medium text-white hover:bg-[#084FA6]"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                Schedule Visit
              </button>
            </div>

            {/* Linked Appointments */}
            <div className="mt-7 border-t border-slate-100 pt-5">
              <h4 className="text-xs font-semibold text-slate-900">Linked Appointments</h4>
              <ul className="mt-2.5 divide-y divide-slate-100 text-xs">
                {store.appointments.filter((a) => a.patientId === selectedPatient.id).length === 0 ? (
                  <li className="py-3 text-slate-500">No appointments recorded.</li>
                ) : (
                  store.appointments
                    .filter((a) => a.patientId === selectedPatient.id)
                    .map((a) => {
                      const doc = store.doctors.find((d) => d.id === a.doctorId);
                      return (
                        <li key={a.id} className="flex items-center justify-between py-2.5 gap-3">
                          <div>
                            <div className="font-medium text-slate-900">
                              {a.date} · {a.time} — {a.department}
                            </div>
                            <div className="text-slate-500">{doc?.name || a.doctorId}</div>
                          </div>
                          <StatusText status={a.status} />
                        </li>
                      );
                    })
                )}
              </ul>
            </div>

            {/* Linked Billing */}
            <div className="mt-5 border-t border-slate-100 pt-5">
              <h4 className="text-xs font-semibold text-slate-900">Linked Invoices</h4>
              <ul className="mt-2.5 divide-y divide-slate-100 text-xs">
                {store.bills.filter((b) => b.patientId === selectedPatient.id).length === 0 ? (
                  <li className="py-3 text-slate-500">No invoices generated.</li>
                ) : (
                  store.bills
                    .filter((b) => b.patientId === selectedPatient.id)
                    .map((b) => {
                      const totals = calculateBillTotals(b);
                      return (
                        <li key={b.id} className="flex items-center justify-between py-2.5 gap-3">
                          <div>
                            <div className="font-mono font-medium text-slate-900">{b.invoiceNumber}</div>
                            <div className="text-slate-500 tabular-nums">
                              Total {formatCurrency(totals.grandTotal, sym)} · Due {formatCurrency(totals.balanceDue, sym)}
                            </div>
                          </div>
                          <StatusText status={b.status} />
                        </li>
                      );
                    })
                )}
              </ul>
            </div>

            {/* Linked Documents */}
            <div className="mt-5 border-t border-slate-100 pt-5">
              <h4 className="text-xs font-semibold text-slate-900">Linked Documents</h4>
              <ul className="mt-2.5 divide-y divide-slate-100 text-xs">
                {store.documents.filter((d) => d.patientId === selectedPatient.id).length === 0 ? (
                  <li className="py-3 text-slate-500">No documents uploaded.</li>
                ) : (
                  store.documents
                    .filter((d) => d.patientId === selectedPatient.id)
                    .map((d) => (
                      <li key={d.id} className="py-2.5">
                        <div className="font-medium text-slate-900">{d.title}</div>
                        <div className="text-slate-500">{d.category} · {d.uploadedAt}</div>
                      </li>
                    ))
                )}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Human Confirmation Dialog for Delete */}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        tone="danger"
        title="Delete patient record?"
        description="This will permanently remove the patient and all linked appointments, insurance records, bills, and documents from demo storage."
        details={
          pendingDelete
            ? [
                { label: 'Patient ID', value: pendingDelete.id },
                { label: 'Name', value: pendingDelete.name },
              ]
            : undefined
        }
        confirmLabel="Confirm Delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            deletePatient(pendingDelete.id);
            if (selectedPatient?.id === pendingDelete.id) setSelectedPatient(null);
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
}
