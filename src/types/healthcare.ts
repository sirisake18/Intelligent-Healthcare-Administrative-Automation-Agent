export type NavRoute =
  | 'dashboard'
  | 'patients'
  | 'appointments'
  | 'assistant'
  | 'reminders'
  | 'insurance'
  | 'billing'
  | 'documents'
  | 'reports'
  | 'settings';

export type Gender = 'Female' | 'Male' | 'Other';

export interface Patient {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  contact: string;
  email: string;
  address: string;
  bloodGroup: string;
  emergencyContact: string;
  registeredAt: string;
}

export interface Doctor {
  id: string;
  name: string;
  department: string;
  specialty: string;
  avatarUrl?: string;
  initials: string;
  room: string;
  consultationFee: number;
  availableDays: string[];
  workingHours: string;
}

export type AppointmentStatus = 'Scheduled' | 'Completed' | 'Cancelled';

export interface Appointment {
  id: string;
  patientId: string;
  doctorId: string;
  department: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm (24h)
  reason: string;
  status: AppointmentStatus;
  reminderStatus: 'Pending' | 'Sent' | 'Acknowledged';
  createdAt: string;
  notes?: string;
}

export type InsuranceStatus =
  | 'Verified'
  | 'Pending Verification'
  | 'Rejected'
  | 'Expired';

export interface InsuranceRecord {
  id: string;
  patientId: string;
  provider: string;
  policyNumber: string;
  groupNumber: string;
  coverageLimit: number;
  deductible: number;
  expiryDate: string;
  status: InsuranceStatus;
  verifiedBy?: string;
  updatedAt: string;
  notes?: string;
}

export interface BillLineItem {
  id: string;
  description: string;
  category: 'Consultation' | 'Laboratory' | 'Radiology' | 'Medication' | 'Procedure' | 'Administrative';
  amount: number;
}

export type BillStatus = 'Paid' | 'Pending' | 'Partially Paid';

export interface Bill {
  id: string;
  invoiceNumber: string;
  patientId: string;
  appointmentId?: string;
  issuedDate: string;
  dueDate: string;
  items: BillLineItem[];
  discount: number;
  taxPercent: number;
  paidAmount: number;
  paymentMethod?: 'Card' | 'Insurance' | 'Cash' | 'Bank Transfer' | 'UPI';
  status: BillStatus;
  notes?: string;
}

export type DocumentCategory =
  | 'Patient Registration'
  | 'Insurance Card / Claim'
  | 'Consent Form'
  | 'Billing Receipt'
  | 'Lab Admin Order'
  | 'ID Proof';

export interface AdminDocument {
  id: string;
  patientId: string;
  title: string;
  category: DocumentCategory;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  uploadedAt: string;
  tags: string[];
  dataUrl?: string; // stored for small files (< 300KB) for in-app preview
  notes?: string;
}

export interface ActivityItem {
  id: string;
  type: 'patient' | 'appointment' | 'insurance' | 'billing' | 'document' | 'reminder' | 'assistant' | 'system';
  title: string;
  detail: string;
  timestamp: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  route?: NavRoute;
}

export interface ClinicSettings {
  clinicName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  visitingHours: string;
  emergencyLine: string;
  taxPercent: number;
  currencySymbol: string;
  reminderLeadHours: number;
  autoNotifyOnBooking: boolean;
  demoBannerDismissed: boolean;
}

export type AssistantActionProposal =
  | {
      kind: 'book_appointment';
      summary: string;
      payload: {
        patientId: string;
        patientName: string;
        doctorId: string;
        doctorName: string;
        department: string;
        date: string;
        time: string;
        reason: string;
      };
    }
  | {
      kind: 'register_patient';
      summary: string;
      payload: {
        name: string;
        age: number;
        gender: Gender;
        contact: string;
        email: string;
        address: string;
        bloodGroup: string;
        emergencyContact: string;
      };
    }
  | {
      kind: 'mark_bill_paid';
      summary: string;
      payload: {
        billId: string;
        invoiceNumber: string;
        patientName: string;
        amount: number;
        paymentMethod: 'Card' | 'Insurance' | 'Cash' | 'Bank Transfer' | 'UPI';
      };
    }
  | {
      kind: 'send_reminder';
      summary: string;
      payload: {
        appointmentId: string;
        patientName: string;
        date: string;
        time: string;
        doctorName: string;
      };
    }
  | {
      kind: 'verify_insurance';
      summary: string;
      payload: {
        insuranceId: string;
        patientName: string;
        provider: string;
        policyNumber: string;
        newStatus: InsuranceStatus;
      };
    }
  | {
      kind: 'navigate';
      summary: string;
      payload: {
        route: NavRoute;
        label: string;
      };
    };

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  engine?: 'standard' | 'gemini';
  proposal?: AssistantActionProposal;
  proposalStatus?: 'pending' | 'confirmed' | 'cancelled';
  error?: boolean;
}

export interface HealthcareDataStore {
  patients: Patient[];
  doctors: Doctor[];
  appointments: Appointment[];
  insurance: InsuranceRecord[];
  bills: Bill[];
  documents: AdminDocument[];
  activities: ActivityItem[];
  notifications: AppNotification[];
  settings: ClinicSettings;
}
