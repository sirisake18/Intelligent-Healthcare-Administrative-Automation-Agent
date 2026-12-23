import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Download,
  CheckCircle2,
  Trash2,
  Printer,
  X,
  Eye,
} from 'lucide-react';
import { useHealthcare } from '../context/HealthcareContext';
import { Bill, BillLineItem, BillStatus } from '../types/healthcare';
import {
  calculateBillTotals,
  downloadTextFile,
  formatCurrency,
  generateInvoiceHtml,
} from '../utils/formatters';
import { getRelativeDate } from '../data/seedData';
import { StatusText } from '../components/StatusText';
import { ConfirmDialog } from '../components/ConfirmDialog';

const ITEM_CATEGORIES: BillLineItem['category'][] = [
  'Consultation',
  'Laboratory',
  'Radiology',
  'Medication',
  'Procedure',
  'Administrative',
];

const PAYMENT_METHODS: NonNullable<Bill['paymentMethod']>[] = [
  'Card',
  'Insurance',
  'Cash',
  'Bank Transfer',
  'UPI',
];

export function BillingView() {
  const { store, createBill, markBillPaid, deleteBill } = useHealthcare();
  const sym = store.settings.currencySymbol || '$';
  const today = getRelativeDate(0);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | BillStatus>('All');
  const [showCreate, setShowCreate] = useState(false);
  const [previewBill, setPreviewBill] = useState<Bill | null>(null);
  const [payingBill, setPayingBill] = useState<Bill | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<NonNullable<Bill['paymentMethod']>>('Card');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [pendingDelete, setPendingDelete] = useState<Bill | null>(null);

  // Create Bill State
  const [patientId, setPatientId] = useState(store.patients[0]?.id || '');
  const [dueDate, setDueDate] = useState(getRelativeDate(14));
  const [discount, setDiscount] = useState('0');
  const [taxPercent, setTaxPercent] = useState(String(store.settings.taxPercent));
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<BillLineItem[]>([
    {
      id: 'item-1',
      description: 'General Consultation Fee',
      category: 'Consultation',
      amount: 150,
    },
  ]);
  const [formError, setFormError] = useState('');

  const summary = useMemo(() => {
    let billed = 0;
    let collected = 0;
    let outstanding = 0;
    store.bills.forEach((b) => {
      const t = calculateBillTotals(b);
      billed += t.grandTotal;
      collected += t.paidAmount;
      outstanding += t.balanceDue;
    });
    return {
      billed,
      collected,
      outstanding,
      pendingCount: store.bills.filter((b) => b.status !== 'Paid').length,
    };
  }, [store.bills]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.bills
      .filter((b) => (statusFilter === 'All' ? true : b.status === statusFilter))
      .filter((b) => {
        if (!q) return true;
        const pt = store.patients.find((p) => p.id === b.patientId);
        return (
          b.invoiceNumber.toLowerCase().includes(q) ||
          b.patientId.toLowerCase().includes(q) ||
          (pt?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.issuedDate.localeCompare(a.issuedDate));
  }, [store.bills, store.patients, search, statusFilter]);

  const draftTotals = calculateBillTotals({
    items,
    discount: Number(discount) || 0,
    taxPercent: Number(taxPercent) || 0,
    paidAmount: 0,
  });

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}-${prev.length}`,
        description: '',
        category: 'Laboratory',
        amount: 0,
      },
    ]);
  };

  const handleUpdateItem = (id: string, patch: Partial<BillLineItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== id) : prev));
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) {
      setFormError('Please select a patient.');
      return;
    }
    const validItems = items.filter((i) => i.description.trim() && Number(i.amount) > 0);
    if (validItems.length === 0) {
      setFormError('Add at least one charge line item with a description and amount greater than 0.');
      return;
    }
    createBill({
      patientId,
      issuedDate: today,
      dueDate,
      items: validItems.map((i) => ({ ...i, description: i.description.trim(), amount: Number(i.amount) })),
      discount: Math.max(0, Number(discount) || 0),
      taxPercent: Math.max(0, Number(taxPercent) || 0),
      paidAmount: 0,
      status: 'Pending',
      notes: notes.trim() || undefined,
    });
    setShowCreate(false);
    setFormError('');
    setNotes('');
    setDiscount('0');
    setItems([
      { id: `item-${Date.now()}`, description: 'General Consultation Fee', category: 'Consultation', amount: 150 },
    ]);
  };

  const handleDownloadInvoice = (bill: Bill) => {
    const pt = store.patients.find((p) => p.id === bill.patientId);
    const html = generateInvoiceHtml(bill, pt, store.settings);
    downloadTextFile(`${bill.invoiceNumber}.html`, html, 'text/html;charset=utf-8');
  };

  const openPayModal = (bill: Bill) => {
    const totals = calculateBillTotals(bill);
    setPayingBill(bill);
    setPaymentMethod('Card');
    setPaymentAmount(String(totals.grandTotal));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Billing & Invoices
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Generate itemized patient bills, track payment status, and download professional invoices.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setPatientId(store.patients[0]?.id || '');
            setTaxPercent(String(store.settings.taxPercent));
            setFormError('');
            setShowCreate(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#084FA6] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Generate New Bill
        </button>
      </div>

      {/* Revenue Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Billed</div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(summary.billed, sym)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Collected</div>
          <div className="mt-2 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {formatCurrency(summary.collected, sym)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Outstanding Balance</div>
          <div className="mt-2 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {formatCurrency(summary.outstanding, sym)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Unpaid Invoices</div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {summary.pendingCount}
          </div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by invoice number or patient name..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#0B63CE] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/60 p-1 self-start">
          {(['All', 'Pending', 'Partially Paid', 'Paid'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Ledger Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-6 py-3 font-medium">Invoice #</th>
                <th className="px-4 py-3 font-medium">Patient</th>
                <th className="px-4 py-3 font-medium">Issued / Due</th>
                <th className="px-4 py-3 font-medium text-right">Total</th>
                <th className="px-4 py-3 font-medium text-right">Balance Due</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-6 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-sm text-slate-500">
                    No matching invoices found.
                  </td>
                </tr>
              ) : (
                filtered.map((bill) => {
                  const pt = store.patients.find((p) => p.id === bill.patientId);
                  const totals = calculateBillTotals(bill);
                  return (
                    <tr key={bill.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 font-mono text-xs font-medium text-[#0B63CE] whitespace-nowrap">
                        {bill.invoiceNumber}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{pt?.name || bill.patientId}</div>
                        <div className="text-xs text-slate-500">{bill.items.length} line item(s)</div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        <div>{bill.issuedDate}</div>
                        <div className="text-[11px] text-slate-400">Due {bill.dueDate}</div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrency(totals.grandTotal, sym)}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                          totals.balanceDue > 0 ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatCurrency(totals.balanceDue, sym)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusText status={bill.status} />
                      </td>
                      <td className="px-6 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewBill(bill)}
                            title="Preview Invoice"
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadInvoice(bill)}
                            title="Download Invoice"
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0B63CE]"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          {bill.status !== 'Paid' && (
                            <button
                              type="button"
                              onClick={() => openPayModal(bill)}
                              title="Record Payment"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPendingDelete(bill)}
                            title="Delete Invoice"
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

      {/* Generate Bill Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl animate-panel">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-semibold text-slate-900">Generate Patient Invoice</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Patient *</label>
                  <select
                    value={patientId}
                    onChange={(e) => setPatientId(e.target.value)}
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
                  <label className="block text-xs font-medium text-slate-700">Due Date *</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-[#0B63CE] focus:outline-none"
                  />
                </div>
              </div>

              {/* Line Items */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-800">Charges & Line Items</label>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="text-xs font-medium text-[#0B63CE] hover:underline"
                  >
                    + Add charge
                  </button>
                </div>
                <div className="space-y-2">
                  {items.map((item) => (
                    <div key={item.id} className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-center">
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => handleUpdateItem(item.id, { description: e.target.value })}
                        placeholder="Charge description"
                        className="sm:col-span-5 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                      />
                      <select
                        value={item.category}
                        onChange={(e) =>
                          handleUpdateItem(item.id, {
                            category: e.target.value as BillLineItem['category'],
                          })
                        }
                        className="sm:col-span-3 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                      >
                        {ITEM_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={item.amount}
                        onChange={(e) =>
                          handleUpdateItem(item.id, { amount: Number(e.target.value) })
                        }
                        className="sm:col-span-3 rounded-lg border border-slate-200 px-3 py-2 text-right font-mono text-sm tabular-nums focus:border-[#0B63CE] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        disabled={items.length === 1}
                        aria-label="Remove item"
                        className="sm:col-span-1 flex justify-center rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Discount ({sym})</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#0B63CE] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Tax (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step="0.5"
                    value={taxPercent}
                    onChange={(e) => setTaxPercent(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#0B63CE] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Invoice Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional administrative notes..."
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                />
              </div>

              {/* Live Calculation Summary */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm space-y-1">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatCurrency(draftTotals.subtotal, sym)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">-{formatCurrency(draftTotals.discount, sym)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Tax ({taxPercent || 0}%)</span>
                  <span className="font-mono tabular-nums">{formatCurrency(draftTotals.taxAmount, sym)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
                  <span>Grand Total</span>
                  <span className="font-mono tabular-nums">{formatCurrency(draftTotals.grandTotal, sym)}</span>
                </div>
              </div>

              {formError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#084FA6]"
                >
                  Save Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {payingBill && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl animate-panel">
            <h3 className="text-base font-semibold text-slate-900">
              Record Payment · {payingBill.invoiceNumber}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Confirm total amount paid and payment method to update the ledger.
            </p>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as NonNullable<Bill['paymentMethod']>)
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0B63CE] focus:outline-none"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Total Paid Amount ({sym})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums focus:border-[#0B63CE] focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayingBill(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  markBillPaid(payingBill.id, paymentMethod, Number(paymentAmount) || 0);
                  setPayingBill(null);
                }}
                className="rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#084FA6]"
              >
                Confirm Payment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Preview Modal */}
      {previewBill && (() => {
        const pt = store.patients.find((p) => p.id === previewBill.patientId);
        const t = calculateBillTotals(previewBill);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
          >
            <div className="print-only-card max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-8 shadow-xl animate-panel">
              <div className="flex items-start justify-between border-b border-slate-200 pb-5">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0B63CE]">
                    {store.settings.clinicName}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">{store.settings.address}</p>
                  <p className="text-xs text-slate-500">
                    {store.settings.phone} · {store.settings.email}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500">Invoice</div>
                  <div className="font-mono text-base font-bold text-slate-900">
                    {previewBill.invoiceNumber}
                  </div>
                  <div className="mt-1">
                    <StatusText status={previewBill.status} />
                  </div>
                </div>
              </div>

              <div className="mt-5 flex justify-between text-xs">
                <div>
                  <div className="text-slate-500">Bill To</div>
                  <div className="mt-1 text-sm font-semibold text-slate-900">
                    {pt?.name || previewBill.patientId}
                  </div>
                  <div className="font-mono text-slate-500">{previewBill.patientId}</div>
                  <div className="text-slate-600">{pt?.contact}</div>
                </div>
                <div className="text-right space-y-1">
                  <div>
                    <span className="text-slate-500">Issued: </span>
                    <span className="font-mono font-medium text-slate-900">{previewBill.issuedDate}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Due: </span>
                    <span className="font-mono font-medium text-slate-900">{previewBill.dueDate}</span>
                  </div>
                  {previewBill.paymentMethod && (
                    <div>
                      <span className="text-slate-500">Method: </span>
                      <span className="font-medium text-slate-900">{previewBill.paymentMethod}</span>
                    </div>
                  )}
                </div>
              </div>

              <table className="mt-6 w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Description</th>
                    <th className="px-3 py-2.5 font-medium">Category</th>
                    <th className="px-3 py-2.5 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewBill.items.map((it) => (
                    <tr key={it.id}>
                      <td className="px-3 py-2.5 text-slate-900">{it.description}</td>
                      <td className="px-3 py-2.5 text-slate-500">{it.category}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                        {formatCurrency(it.amount, sym)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="ml-auto mt-5 max-w-[240px] space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="font-mono tabular-nums">{formatCurrency(t.subtotal, sym)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Discount</span>
                  <span className="font-mono tabular-nums">-{formatCurrency(t.discount, sym)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Tax ({previewBill.taxPercent}%)</span>
                  <span className="font-mono tabular-nums">{formatCurrency(t.taxAmount, sym)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                  <span>Grand Total</span>
                  <span className="font-mono tabular-nums">{formatCurrency(t.grandTotal, sym)}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Paid</span>
                  <span className="font-mono tabular-nums">{formatCurrency(t.paidAmount, sym)}</span>
                </div>
                <div className="flex justify-between font-semibold text-amber-700">
                  <span>Balance Due</span>
                  <span className="font-mono tabular-nums">{formatCurrency(t.balanceDue, sym)}</span>
                </div>
              </div>

              <div className="no-print mt-7 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadInvoice(previewBill)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B63CE] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#084FA6]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewBill(null)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Delete Confirm */}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        tone="danger"
        title="Delete invoice?"
        description="This invoice will be permanently removed from the billing ledger."
        details={
          pendingDelete
            ? [{ label: 'Invoice #', value: pendingDelete.invoiceNumber }]
            : undefined
        }
        confirmLabel="Delete Invoice"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            deleteBill(pendingDelete.id);
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
}
