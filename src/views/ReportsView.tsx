import { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import { useHealthcare } from '../context/HealthcareContext';
import { calculateBillTotals, exportToCsv, formatCurrency } from '../utils/formatters';

const INS_COLORS: Record<string, string> = {
  Verified: '#15803D',
  'Pending Verification': '#D97706',
  Rejected: '#DC2626',
  Expired: '#64748B',
};

export function ReportsView() {
  const { store, pushToast } = useHealthcare();
  const sym = store.settings.currencySymbol || '$';

  const ageData = useMemo(() => {
    const buckets = [
      { range: '0–17', count: 0 },
      { range: '18–35', count: 0 },
      { range: '36–50', count: 0 },
      { range: '51–65', count: 0 },
      { range: '66+', count: 0 },
    ];
    store.patients.forEach((p) => {
      if (p.age <= 17) buckets[0].count++;
      else if (p.age <= 35) buckets[1].count++;
      else if (p.age <= 50) buckets[2].count++;
      else if (p.age <= 65) buckets[3].count++;
      else buckets[4].count++;
    });
    return buckets;
  }, [store.patients]);

  const deptRevenue = useMemo(() => {
    const map = new Map<string, number>();
    store.bills.forEach((b) => {
      const appt = store.appointments.find((a) => a.id === b.appointmentId);
      const dept = appt?.department || 'General Admin';
      map.set(dept, (map.get(dept) || 0) + calculateBillTotals(b).grandTotal);
    });
    return Array.from(map.entries())
      .map(([department, total]) => ({ department, total: +total.toFixed(2) }))
      .sort((a, b) => b.total - a.total);
  }, [store.bills, store.appointments]);

  const insuranceBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    store.insurance.forEach((i) => {
      counts.set(i.status, (counts.get(i.status) || 0) + 1);
    });
    return Array.from(counts.entries()).map(([status, value]) => ({ status, value }));
  }, [store.insurance]);

  const statusBreakdown = useMemo(() => {
    const scheduled = store.appointments.filter((a) => a.status === 'Scheduled').length;
    const completed = store.appointments.filter((a) => a.status === 'Completed').length;
    const cancelled = store.appointments.filter((a) => a.status === 'Cancelled').length;
    return [
      { status: 'Scheduled', count: scheduled },
      { status: 'Completed', count: completed },
      { status: 'Cancelled', count: cancelled },
    ];
  }, [store.appointments]);

  const totalCollected = store.bills.reduce((s, b) => s + calculateBillTotals(b).paidAmount, 0);
  const totalOutstanding = store.bills.reduce((s, b) => s + calculateBillTotals(b).balanceDue, 0);

  const exportPatients = () => {
    exportToCsv(
      'mediadmin_patients.csv',
      ['Patient ID', 'Name', 'Age', 'Gender', 'Blood Group', 'Contact', 'Email', 'Address', 'Registered'],
      store.patients.map((p) => [p.id, p.name, p.age, p.gender, p.bloodGroup, p.contact, p.email, p.address, p.registeredAt])
    );
    pushToast('Patients CSV exported.');
  };

  const exportAppointments = () => {
    exportToCsv(
      'mediadmin_appointments.csv',
      ['Appointment ID', 'Date', 'Time', 'Patient ID', 'Doctor ID', 'Department', 'Status', 'Reminder', 'Reason'],
      store.appointments.map((a) => [a.id, a.date, a.time, a.patientId, a.doctorId, a.department, a.status, a.reminderStatus, a.reason])
    );
    pushToast('Appointments CSV exported.');
  };

  const exportBilling = () => {
    exportToCsv(
      'mediadmin_billing.csv',
      ['Invoice #', 'Patient ID', 'Issued', 'Due', 'Grand Total', 'Paid', 'Balance Due', 'Status', 'Method'],
      store.bills.map((b) => {
        const t = calculateBillTotals(b);
        return [b.invoiceNumber, b.patientId, b.issuedDate, b.dueDate, t.grandTotal, t.paidAmount, t.balanceDue, b.status, b.paymentMethod || ''];
      })
    );
    pushToast('Billing CSV exported.');
  };

  const exportInsurance = () => {
    exportToCsv(
      'mediadmin_insurance.csv',
      ['Record ID', 'Patient ID', 'Provider', 'Policy #', 'Group #', 'Limit', 'Deductible', 'Expiry', 'Status'],
      store.insurance.map((i) => [i.id, i.patientId, i.provider, i.policyNumber, i.groupNumber, i.coverageLimit, i.deductible, i.expiryDate, i.status])
    );
    pushToast('Insurance CSV exported.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Administrative Reports
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Operational analytics and downloadable CSV exports across all clinic modules.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Printer className="h-4 w-4" />
          Print Report
        </button>
      </div>

      {/* Export Controls */}
      <section className="no-print rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-semibold text-slate-900">Export Data (CSV)</h3>
        <div className="mt-3 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={exportPatients}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#084FA6]"
          >
            <Download className="h-3.5 w-3.5" /> Patients CSV
          </button>
          <button
            type="button"
            onClick={exportAppointments}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#084FA6]"
          >
            <Download className="h-3.5 w-3.5" /> Appointments CSV
          </button>
          <button
            type="button"
            onClick={exportBilling}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#084FA6]"
          >
            <Download className="h-3.5 w-3.5" /> Billing CSV
          </button>
          <button
            type="button"
            onClick={exportInsurance}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#084FA6]"
          >
            <Download className="h-3.5 w-3.5" /> Insurance CSV
          </button>
        </div>
      </section>

      {/* Financial Snapshot */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Revenue Collected</div>
          <div className="mt-2 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {formatCurrency(totalCollected, sym)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Receivables Pending</div>
          <div className="mt-2 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {formatCurrency(totalOutstanding, sym)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Documents Stored</div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {store.documents.length}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">Billed Revenue by Department</h3>
          <p className="text-xs text-slate-500">Grand totals grouped by linked appointment department</p>
          <div className="mt-5 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptRevenue} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="department"
                  width={110}
                  tick={{ fill: '#334155', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v) => formatCurrency(Number(v), sym)}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                />
                <Bar dataKey="total" fill="#0B63CE" radius={[0, 4, 4, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">Insurance Verification Breakdown</h3>
          <p className="text-xs text-slate-500">Current status distribution across active policy records</p>
          <div className="mt-4 h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={insuranceBreakdown}
                  dataKey="value"
                  nameKey="status"
                  innerRadius={50}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {insuranceBreakdown.map((entry) => (
                    <Cell key={entry.status} fill={INS_COLORS[entry.status] || '#64748B'} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-2 grid grid-cols-2 gap-2 text-xs">
            {insuranceBreakdown.map((entry) => (
              <li key={entry.status} className="flex items-center justify-between text-slate-700">
                <span className="inline-flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: INS_COLORS[entry.status] || '#64748B' }}
                  />
                  {entry.status === 'Pending Verification' ? 'Pending' : entry.status}
                </span>
                <span className="font-mono font-medium tabular-nums">{entry.value}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">Patient Age Demographics</h3>
          <p className="text-xs text-slate-500">Distribution of registered demo patients by age bracket</p>
          <div className="mt-5 h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ageData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="range" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} width={28} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                <Bar dataKey="count" fill="#3B82F6" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">Appointment Status Summary</h3>
          <p className="text-xs text-slate-500">Count of scheduled, completed, and cancelled visits</p>
          <div className="mt-5 h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="status" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} width={28} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                <Bar dataKey="count" fill="#0B63CE" radius={[4, 4, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
