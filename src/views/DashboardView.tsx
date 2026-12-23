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
import {
  ArrowRight,
  Users,
  CalendarCheck2,
  CalendarClock,
  ReceiptText,
  CheckCircle2,
} from 'lucide-react';
import { useHealthcare } from '../context/HealthcareContext';
import { getRelativeDate } from '../data/seedData';
import { calculateBillTotals, formatCurrency, formatRelativeTime } from '../utils/formatters';
import { StatusText } from '../components/StatusText';
import { DoctorAvatar } from '../components/DoctorAvatar';

const CHART_COLORS = ['#0B63CE', '#3B82F6', '#0EA5E9', '#6366F1', '#14B8A6', '#64748B'];

export function DashboardView() {
  const { store, setActiveRoute, updateAppointmentStatus } = useHealthcare();
  const today = getRelativeDate(0);
  const sym = store.settings.currencySymbol || '$';

  const stats = useMemo(() => {
    const todayAppts = store.appointments.filter((a) => a.date === today && a.status !== 'Cancelled');
    const upcomingAppts = store.appointments.filter((a) => a.date >= today && a.status === 'Scheduled');
    const completedAppts = store.appointments.filter((a) => a.status === 'Completed');
    const pendingBills = store.bills.filter((b) => b.status !== 'Paid');
    const pendingBalance = pendingBills.reduce(
      (sum, b) => sum + calculateBillTotals(b).balanceDue,
      0
    );
    const collectedRevenue = store.bills.reduce(
      (sum, b) => sum + calculateBillTotals(b).paidAmount,
      0
    );
    return {
      totalPatients: store.patients.length,
      todayCount: todayAppts.length,
      upcomingCount: upcomingAppts.length,
      completedCount: completedAppts.length,
      pendingBillsCount: pendingBills.length,
      pendingBalance,
      collectedRevenue,
    };
  }, [store.appointments, store.bills, store.patients, today]);

  // 7-day appointment chart centered around today (-3 to +3)
  const weeklyData = useMemo(() => {
    const days: { date: string; label: string; Scheduled: number; Completed: number; Cancelled: number }[] = [];
    for (let offset = -3; offset <= 3; offset++) {
      const dateStr = getRelativeDate(offset);
      const d = new Date();
      d.setDate(d.getDate() + offset);
      const label = offset === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' });
      const matching = store.appointments.filter((a) => a.date === dateStr);
      days.push({
        date: dateStr,
        label,
        Scheduled: matching.filter((a) => a.status === 'Scheduled').length,
        Completed: matching.filter((a) => a.status === 'Completed').length,
        Cancelled: matching.filter((a) => a.status === 'Cancelled').length,
      });
    }
    return days;
  }, [store.appointments]);

  const deptData = useMemo(() => {
    const counts = new Map<string, number>();
    store.appointments.forEach((a) => {
      if (a.status !== 'Cancelled') {
        counts.set(a.department, (counts.get(a.department) || 0) + 1);
      }
    });
    return Array.from(counts.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [store.appointments]);

  const todayList = useMemo(
    () =>
      store.appointments
        .filter((a) => a.date === today)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [store.appointments, today]
  );

  const kpis = [
    {
      label: 'Total Patients',
      value: String(stats.totalPatients),
      sub: 'Registered records',
      icon: Users,
      route: 'patients' as const,
    },
    {
      label: "Today's Appointments",
      value: String(stats.todayCount),
      sub: today,
      icon: CalendarCheck2,
      route: 'appointments' as const,
    },
    {
      label: 'Upcoming Appointments',
      value: String(stats.upcomingCount),
      sub: 'Scheduled ahead',
      icon: CalendarClock,
      route: 'appointments' as const,
    },
    {
      label: 'Pending Bills',
      value: String(stats.pendingBillsCount),
      sub: `${formatCurrency(stats.pendingBalance, sym)} due`,
      icon: ReceiptText,
      route: 'billing' as const,
    },
    {
      label: 'Completed Visits',
      value: String(stats.completedCount),
      sub: `${formatCurrency(stats.collectedRevenue, sym)} collected`,
      icon: CheckCircle2,
      route: 'reports' as const,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Overview Heading & Primary Quick Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Administrative Overview
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {store.settings.clinicName} · Daily operations, schedules, billing, and assistant workflows.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveRoute('assistant')}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Open AI Assistant
          </button>
          <button
            type="button"
            onClick={() => setActiveRoute('patients')}
            className="rounded-lg bg-[#0B63CE] px-4 py-2 text-sm font-medium text-white hover:bg-[#084FA6] transition-colors whitespace-nowrap"
          >
            Register Patient
          </button>
        </div>
      </div>

      {/* 5-Column KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => setActiveRoute(kpi.route)}
              className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-[#93C5FD]"
            >
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">{kpi.label}</span>
                <Icon className="h-4 w-4 text-[#0B63CE]" />
              </div>
              <div className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {kpi.value}
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                <span className="tabular-nums truncate">{kpi.sub}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 text-[#0B63CE]" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Weekly Appointment Activity */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Appointment Volume (7 Days)</h3>
              <p className="text-xs text-slate-500">Scheduled, completed, and cancelled visits centered on today</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#0B63CE]" /> Scheduled
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" /> Completed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" /> Cancelled
              </span>
            </div>
          </div>
          <div className="mt-5 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={28}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Scheduled" fill="#0B63CE" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="Completed" fill="#15803D" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="Cancelled" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Department Breakdown */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">Visits by Department</h3>
          <p className="text-xs text-slate-500">Active non-cancelled appointments</p>
          <div className="mt-4 h-[180px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={deptData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {deptData.map((entry, idx) => (
                    <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-2 space-y-1.5 text-xs">
            {deptData.map((item, idx) => (
              <li key={item.name} className="flex items-center justify-between text-slate-700">
                <span className="inline-flex items-center gap-2 truncate">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                  />
                  {item.name}
                </span>
                <span className="font-mono font-medium tabular-nums text-slate-900">{item.value}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Bottom Grid: Today's Schedule + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Today's Schedule</h3>
              <p className="text-xs text-slate-500">{today} · {todayList.length} appointment(s)</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveRoute('appointments')}
              className="text-xs font-medium text-[#0B63CE] hover:underline whitespace-nowrap"
            >
              Manage all
            </button>
          </div>
          <div className="overflow-x-auto">
            {todayList.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-slate-500">
                No appointments scheduled for today yet.
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-6 py-3 font-medium">Time</th>
                    <th className="px-4 py-3 font-medium">Patient</th>
                    <th className="px-4 py-3 font-medium">Physician</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {todayList.map((appt) => {
                    const patient = store.patients.find((p) => p.id === appt.patientId);
                    const doctor = store.doctors.find((d) => d.id === appt.doctorId);
                    return (
                      <tr key={appt.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3.5 font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                          {appt.time}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-900">{patient?.name || appt.patientId}</div>
                          <div className="text-xs text-slate-500 truncate max-w-[200px]">{appt.reason}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            {doctor && <DoctorAvatar doctor={doctor} size="sm" />}
                            <div>
                              <div className="text-xs font-medium text-slate-900">{doctor?.name || appt.doctorId}</div>
                              <div className="text-xs text-slate-500">{appt.department}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusText status={appt.status} />
                        </td>
                        <td className="px-6 py-3.5 text-right whitespace-nowrap">
                          {appt.status === 'Scheduled' ? (
                            <button
                              type="button"
                              onClick={() => updateAppointmentStatus(appt.id, 'Completed')}
                              className="text-xs font-medium text-[#0B63CE] hover:underline"
                            >
                              Mark completed
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Recent Activities */}
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-6 py-4">
            <h3 className="text-base font-semibold text-slate-900">Recent Activities</h3>
            <p className="text-xs text-slate-500">Live log of administrative updates</p>
          </div>
          <ul className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto">
            {store.activities.slice(0, 8).map((act) => (
              <li key={act.id} className="px-6 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-900">{act.title}</span>
                  <span className="shrink-0 text-[11px] text-slate-400 tabular-nums">
                    {formatRelativeTime(act.timestamp)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{act.detail}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
