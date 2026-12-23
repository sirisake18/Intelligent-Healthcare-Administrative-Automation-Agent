import React, { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, ShieldCheck, X } from 'lucide-react';
import { useHealthcare } from '../context/HealthcareContext';
import { InsuranceRecord, InsuranceStatus } from '../types/healthcare';
import { StatusText } from '../components/StatusText';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatCurrency } from '../utils/formatters';

const STATUS_OPTIONS: InsuranceStatus[] = [
  'Verified',
  'Pending Verification',
  'Rejected',
  'Expired',
];

interface InsuranceFormState {
  patientId: string;
  provider: string;
  policyNumber: string;
  groupNumber: string;
  coverageLimit: string;
  deductible: string;
  expiryDate: string;
  status: InsuranceStatus;
  notes: string;
}

export function InsuranceView() {
  const { store, addInsurance, updateInsurance, deleteInsurance } = useHealthcare();
  const sym = store.settings.currencySymbol || '$';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | InsuranceStatus>('All');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<InsuranceRecord | null>(null);
  const [formError, setFormError] = useState('');
  const [pendingVerify, setPendingVerify] = useState<{
    record: InsuranceRecord;
    nextStatus: InsuranceStatus;
  } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<InsuranceRecord | null>(null);

  const [form, setForm] = useState<InsuranceFormState>({
    patientId: store.patients[0]?.id || '',
    provider: '',
    policyNumber: '',
    groupNumber: '',
    coverageLimit: '100000',
    deductible: '500',
    expiryDate: '2027-12-31',
    status: 'Pending Verification',
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.insurance.filter((ins) => {
      if (statusFilter !== 'All' && ins.status !== statusFilter) return false;
      if (!q) return true;
      const pt = store.patients.find((p) => p.id === ins.patientId);
      return (
        ins.provider.toLowerCase().includes(q) ||
        ins.policyNumber.toLowerCase().includes(q) ||
        ins.patientId.toLowerCase().includes(q) ||
        (pt?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [store.insurance, store.patients, search, statusFilter]);

  const counts = useMemo(
    () => ({
      verified: store.insurance.filter((i) => i.status === 'Verified').length,
      pending: store.insurance.filter((i) => i.status === 'Pending Verification').length,
      attention: store.insurance.filter(
        (i) => i.status === 'Rejected' || i.status === 'Expired'
      ).length,
    }),
    [store.insurance]
  );

  const openCreate = () => {
    setEditing(null);
    setForm({
      patientId: store.patients[0]?.id || '',
      provider: '',
      policyNumber: '',
      groupNumber: '',
      coverageLimit: '100000',
      deductible: '500',
      expiryDate: '2027-12-31',
      status: 'Pending Verification',
      notes: '',
    });
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (rec: InsuranceRecord) => {
    setEditing(rec);
    setForm({
      patientId: rec.patientId,
      provider: rec.provider,
      policyNumber: rec.policyNumber,
      groupNumber: rec.groupNumber,
      coverageLimit: String(rec.coverageLimit),
      deductible: String(rec.deductible),
      expiryDate: rec.expiryDate,
      status: rec.status,
      notes: rec.notes || '',
    });
    setFormError('');
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.patientId || !form.provider.trim() || !form.policyNumber.trim()) {
      setFormError('Patient, provider name, and policy number are required.');
      return;
    }
    const payload = {
      patientId: form.patientId,
      provider: form.provider.trim(),
      policyNumber: form.policyNumber.trim().toUpperCase(),
      groupNumber: form.groupNumber.trim().toUpperCase() || 'GRP-0000',
      coverageLimit: Math.max(0, Number(form.coverageLimit) || 0),
      deductible: Math.max(0, Number(form.deductible) || 0),
      expiryDate: form.expiryDate,
      status: form.status,
      notes: form.notes.trim(),
      verifiedBy: form.status === 'Verified' ? 'Admin Staff' : undefined,
    };
    if (editing) {
      updateInsurance(editing.id, payload);
    } else {
      addInsurance(payload);
    }
    setShowForm(false);
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Insurance Management
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Store provider details, policy numbers, coverage limits, and verification status.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#084FA6] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Insurance Policy
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Verified Policies</div>
          <div className="mt-2 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {counts.verified}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Pending Verification</div>
          <div className="mt-2 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {counts.pending}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Rejected / Expired</div>
          <div className="mt-2 font-display text-2xl font-bold text-red-700 tabular-nums">
            {counts.attention}
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by patient, provider, or policy number..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#0B63CE] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/60 p-1">
          {(['All', ...STATUS_OPTIONS] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'Pending Verification' ? 'Pending' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-6 py-3 font-medium">Patient</th>
                <th className="px-4 py-3 font-medium">Provider & Policy</th>
                <th className="px-4 py-3 font-medium text-right">Coverage Limit</th>
                <th className="px-4 py-3 font-medium">Expiry</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-6 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                    No matching insurance records found.
                  </td>
                </tr>
              ) : (
                filtered.map((ins) => {
                  const pt = store.patients.find((p) => p.id === ins.patientId);
                  return (
                    <tr key={ins.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{pt?.name || ins.patientId}</div>
                        <div className="font-mono text-[11px] text-slate-500">{ins.patientId}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-900">{ins.provider}</div>
                        <div className="font-mono text-xs text-slate-500">
                          {ins.policyNumber} · {ins.groupNumber}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-900 whitespace-nowrap">
                        <div>{formatCurrency(ins.coverageLimit, sym)}</div>
                        <div className="text-[11px] text-slate-500">
                          Ded: {formatCurrency(ins.deductible, sym)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {ins.expiryDate}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusText status={ins.status} />
                        {ins.notes && (
                          <div className="mt-0.5 text-[11px] text-slate-500 max-w-[200px] truncate">
                            {ins.notes}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {ins.status !== 'Verified' && (
                            <button
                              type="button"
                              onClick={() => setPendingVerify({ record: ins, nextStatus: 'Verified' })}
                              title="Mark Verified"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                            >
                              <ShieldCheck className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(ins)}
                            title="Edit Policy"
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0B63CE]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(ins)}
                            title="Delete Policy"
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

      {/* Form Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl animate-panel">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-semibold text-slate-900">
                {editing ? 'Edit Insurance Record' : 'Add Insurance Policy'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">Patient *</label>
                <select
                  value={form.patientId}
                  onChange={(e) => setForm({ ...form, patientId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                >
                  {store.patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.id})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">Insurance Provider *</label>
                <input
                  type="text"
                  value={form.provider}
                  onChange={(e) => setForm({ ...form, provider: e.target.value })}
                  placeholder="e.g., BlueCross Pacific Health"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Policy Number *</label>
                <input
                  type="text"
                  value={form.policyNumber}
                  onChange={(e) => setForm({ ...form, policyNumber: e.target.value })}
                  placeholder="e.g., BCP-12345678"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono focus:border-[#0B63CE] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Group Number</label>
                <input
                  type="text"
                  value={form.groupNumber}
                  onChange={(e) => setForm({ ...form, groupNumber: e.target.value })}
                  placeholder="e.g., GRP-4402"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono focus:border-[#0B63CE] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Coverage Limit</label>
                <input
                  type="number"
                  min={0}
                  value={form.coverageLimit}
                  onChange={(e) => setForm({ ...form, coverageLimit: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-[#0B63CE] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Deductible</label>
                <input
                  type="number"
                  min={0}
                  value={form.deductible}
                  onChange={(e) => setForm({ ...form, deductible: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-[#0B63CE] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Expiry Date</label>
                <input
                  type="date"
                  value={form.expiryDate}
                  onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-[#0B63CE] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Verification Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as InsuranceStatus })}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">Notes</label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Optional verification notes..."
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                />
              </div>

              {formError && (
                <p className="sm:col-span-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 sm:col-span-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#084FA6]"
                >
                  {editing ? 'Save Changes' : 'Add Policy'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Verify Confirm */}
      <ConfirmDialog
        open={Boolean(pendingVerify)}
        title="Confirm insurance verification?"
        description="Confirm that eligibility and policy number have been checked with the provider."
        details={
          pendingVerify
            ? [
                { label: 'Provider', value: pendingVerify.record.provider },
                { label: 'Policy #', value: pendingVerify.record.policyNumber },
                { label: 'New Status', value: pendingVerify.nextStatus },
              ]
            : undefined
        }
        confirmLabel="Mark Verified"
        onCancel={() => setPendingVerify(null)}
        onConfirm={() => {
          if (pendingVerify) {
            updateInsurance(pendingVerify.record.id, {
              status: pendingVerify.nextStatus,
              verifiedBy: 'Admin Staff',
            });
            setPendingVerify(null);
          }
        }}
      />

      {/* Delete Confirm */}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        tone="danger"
        title="Delete insurance record?"
        description="This policy record will be removed from demo storage."
        details={
          pendingDelete
            ? [
                { label: 'Provider', value: pendingDelete.provider },
                { label: 'Policy #', value: pendingDelete.policyNumber },
              ]
            : undefined
        }
        confirmLabel="Delete Record"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            deleteInsurance(pendingDelete.id);
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
}
