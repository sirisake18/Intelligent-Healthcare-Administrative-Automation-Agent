import { Bill, ClinicSettings, Patient } from '../types/healthcare';

export function calculateBillTotals(bill: Pick<Bill, 'items' | 'discount' | 'taxPercent' | 'paidAmount'>) {
  const subtotal = bill.items.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const discount = Math.min(Math.max(Number(bill.discount || 0), 0), subtotal);
  const taxable = Math.max(subtotal - discount, 0);
  const taxAmount = +(taxable * (Number(bill.taxPercent || 0) / 100)).toFixed(2);
  const grandTotal = +(taxable + taxAmount).toFixed(2);
  const paidAmount = Math.min(Math.max(Number(bill.paidAmount || 0), 0), grandTotal);
  const balanceDue = +Math.max(grandTotal - paidAmount, 0).toFixed(2);
  return { subtotal, discount, taxAmount, grandTotal, paidAmount, balanceDue };
}

export function formatCurrency(amount: number, symbol = '$'): string {
  const val = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
}

export function formatDateShort(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelativeTime(timestamp: string): string {
  const now = Date.now();
  const then = new Date(timestamp).getTime();
  const diffMin = Math.floor((now - then) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  return `${diffDay}d ago`;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number | undefined)[][]): void {
  const escapeCell = (value: string | number | undefined) => {
    const str = String(value ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');
  downloadTextFile(filename, csv, 'text/csv;charset=utf-8;');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function generateInvoiceHtml(bill: Bill, patient: Patient | undefined, settings: ClinicSettings): string {
  const totals = calculateBillTotals(bill);
  const sym = settings.currencySymbol || '$';
  const rowsHtml = bill.items
    .map(
      (item) => `
      <tr>
        <td style="padding:12px 10px;border-bottom:1px solid #e2e8f0;color:#0f172a;">${escapeHtml(item.description)}</td>
        <td style="padding:12px 10px;border-bottom:1px solid #e2e8f0;color:#475569;">${escapeHtml(item.category)}</td>
        <td style="padding:12px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;color:#0f172a;">${formatCurrency(item.amount, sym)}</td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Invoice ${escapeHtml(bill.invoiceNumber)}</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;padding:32px;margin:0;">
  <div style="max-width:740px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:36px;">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0b63ce;padding-bottom:20px;margin-bottom:24px;">
      <div>
        <h1 style="margin:0;font-size:22px;color:#0b63ce;">${escapeHtml(settings.clinicName)}</h1>
        <p style="margin:4px 0 0;font-size:13px;color:#475569;">${escapeHtml(settings.address)}</p>
        <p style="margin:2px 0 0;font-size:13px;color:#475569;">${escapeHtml(settings.phone)} · ${escapeHtml(settings.email)}</p>
      </div>
      <div style="text-align:right;">
        <div style="font-size:12px;color:#64748b;letter-spacing:0.05em;">INVOICE</div>
        <div style="font-size:18px;font-weight:700;font-family:monospace;margin-top:4px;">${escapeHtml(bill.invoiceNumber)}</div>
        <div style="font-size:12px;color:#475569;margin-top:6px;">Status: <strong>${escapeHtml(bill.status)}</strong></div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;margin-bottom:28px;font-size:13px;">
      <div>
        <div style="color:#64748b;margin-bottom:4px;">Bill To</div>
        <div style="font-weight:600;font-size:15px;">${escapeHtml(patient?.name || 'Patient Record')}</div>
        <div style="color:#475569;font-family:monospace;margin-top:2px;">ID: ${escapeHtml(bill.patientId)}</div>
        <div style="color:#475569;margin-top:2px;">${escapeHtml(patient?.contact || '')}</div>
        <div style="color:#475569;margin-top:2px;">${escapeHtml(patient?.address || '')}</div>
      </div>
      <div style="text-align:right;">
        <div><span style="color:#64748b;">Issued:</span> <strong style="font-family:monospace;">${escapeHtml(bill.issuedDate)}</strong></div>
        <div style="margin-top:4px;"><span style="color:#64748b;">Due:</span> <strong style="font-family:monospace;">${escapeHtml(bill.dueDate)}</strong></div>
        ${bill.paymentMethod ? `<div style="margin-top:4px;"><span style="color:#64748b;">Payment Method:</span> <strong>${escapeHtml(bill.paymentMethod)}</strong></div>` : ''}
      </div>
    </div>

    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:24px;">
      <thead>
        <tr style="background:#f1f5f9;">
          <th style="padding:10px;text-align:left;color:#334155;">Description</th>
          <th style="padding:10px;text-align:left;color:#334155;">Category</th>
          <th style="padding:10px;text-align:right;color:#334155;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div style="margin-left:auto;max-width:280px;font-size:13px;">
      <div style="display:flex;justify-content:space-between;padding:4px 0;"><span style="color:#64748b;">Subtotal</span><span style="font-family:monospace;">${formatCurrency(totals.subtotal, sym)}</span></div>
      <div style="display:flex;justify-content:space-between;padding:4px 0;"><span style="color:#64748b;">Discount</span><span style="font-family:monospace;">-${formatCurrency(totals.discount, sym)}</span></div>
      <div style="display:flex;justify-content:space-between;padding:4px 0;"><span style="color:#64748b;">Tax (${bill.taxPercent}%)</span><span style="font-family:monospace;">${formatCurrency(totals.taxAmount, sym)}</span></div>
      <div style="display:flex;justify-content:space-between;padding:10px 0 6px;border-top:1px solid #cbd5e1;font-weight:700;font-size:15px;"><span>Grand Total</span><span style="font-family:monospace;">${formatCurrency(totals.grandTotal, sym)}</span></div>
      <div style="display:flex;justify-content:space-between;padding:4px 0;"><span style="color:#15803d;">Amount Paid</span><span style="font-family:monospace;color:#15803d;">${formatCurrency(totals.paidAmount, sym)}</span></div>
      <div style="display:flex;justify-content:space-between;padding:4px 0;font-weight:600;"><span style="color:${totals.balanceDue > 0 ? '#b45309' : '#15803d'};">Balance Due</span><span style="font-family:monospace;color:${totals.balanceDue > 0 ? '#b45309' : '#15803d'};">${formatCurrency(totals.balanceDue, sym)}</span></div>
    </div>

    ${bill.notes ? `<p style="margin-top:24px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:12px;color:#475569;"><strong>Notes:</strong> ${escapeHtml(bill.notes)}</p>` : ''}

    <p style="margin-top:28px;font-size:11px;color:#64748b;text-align:center;">
      Demonstration invoice generated by MediAdmin AI using fictional sample data. Not a real medical billing document.
    </p>
  </div>
</body>
</html>`;
}
