import { HealthcareProvider, useHealthcare } from './context/HealthcareContext';
import { AppShell } from './components/AppShell';
import { DashboardView } from './views/DashboardView';
import { PatientsView } from './views/PatientsView';
import { AppointmentsView } from './views/AppointmentsView';
import { AssistantView } from './views/AssistantView';
import { RemindersView } from './views/RemindersView';
import { InsuranceView } from './views/InsuranceView';
import { BillingView } from './views/BillingView';
import { DocumentsView } from './views/DocumentsView';
import { ReportsView } from './views/ReportsView';
import { SettingsView } from './views/SettingsView';

function WorkspaceRouter() {
  const { activeRoute } = useHealthcare();

  switch (activeRoute) {
    case 'patients':
      return <PatientsView />;
    case 'appointments':
      return <AppointmentsView />;
    case 'assistant':
      return <AssistantView />;
    case 'reminders':
      return <RemindersView />;
    case 'insurance':
      return <InsuranceView />;
    case 'billing':
      return <BillingView />;
    case 'documents':
      return <DocumentsView />;
    case 'reports':
      return <ReportsView />;
    case 'settings':
      return <SettingsView />;
    case 'dashboard':
    default:
      return <DashboardView />;
  }
}

export default function App() {
  return (
    <HealthcareProvider>
      <AppShell>
        <WorkspaceRouter />
      </AppShell>
    </HealthcareProvider>
  );
}
