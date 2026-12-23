import { TIME_SLOTS, getRelativeDate } from '../data/seedData';
import {
  AssistantActionProposal,
  HealthcareDataStore,
} from '../types/healthcare';
import { calculateBillTotals, formatCurrency } from './formatters';

export interface StandardAssistantResult {
  reply: string;
  proposal?: AssistantActionProposal;
}

function getAvailableSlots(store: HealthcareDataStore, doctorId: string, date: string): string[] {
  const booked = new Set(
    store.appointments
      .filter((a) => a.doctorId === doctorId && a.date === date && a.status !== 'Cancelled')
      .map((a) => a.time)
  );
  return TIME_SLOTS.filter((slot) => !booked.has(slot));
}

export function runStandardAssistant(
  rawInput: string,
  store: HealthcareDataStore
): StandardAssistantResult {
  const text = rawInput.trim();
  const q = text.toLowerCase();
  const today = getRelativeDate(0);
  const tomorrow = getRelativeDate(1);
  const targetDate = q.includes('tomorrow') ? tomorrow : today;
  const dateLabel = targetDate === tomorrow ? `tomorrow (${tomorrow})` : `today (${today})`;
  const sym = store.settings.currencySymbol || '$';

  // Medical safety guard
  const medicalKeywords = [
    'diagnos',
    'symptom',
    'chest pain',
    'fever',
    'prescription',
    'dosage',
    'medication should i',
    'what medicine',
    'treatment for',
    'is it cancer',
    'shortness of breath',
  ];
  if (medicalKeywords.some((kw) => q.includes(kw))) {
    return {
      reply:
        'I am an administrative assistant only and cannot provide medical diagnoses, symptom assessments, or clinical advice. For medical concerns, please consult a qualified physician directly or seek urgent care if it is an emergency.\n\nIf you would like, I can help schedule a consultation appointment with an available department doctor.',
      proposal: {
        kind: 'navigate',
        summary: 'Open Appointments to schedule a consultation',
        payload: { route: 'appointments', label: 'Appointments' },
      },
    };
  }

  // Detect referenced department / doctor
  const matchedDoctor = store.doctors.find(
    (d) =>
      q.includes(d.name.toLowerCase()) ||
      q.includes(d.name.toLowerCase().replace('dr. ', '')) ||
      q.includes(d.department.toLowerCase())
  );

  // Detect referenced patient
  const matchedPatient = store.patients.find(
    (p) =>
      q.includes(p.name.toLowerCase()) ||
      q.includes(p.name.split(' ')[0].toLowerCase()) ||
      q.includes(p.id.toLowerCase())
  );

  // 1. Booking request
  if (q.includes('book') || q.includes('schedule') || q.includes('make an appointment')) {
    const doc = matchedDoctor || store.doctors[0];
    const patient = matchedPatient || store.patients[0];
    const openSlots = getAvailableSlots(store, doc.id, targetDate);

    // Check if user requested a specific time
    const timeMatch = text.match(/\b(\d{1,2}):(\d{2})\b/);
    let chosenTime = openSlots[0] || '';
    let conflictWarning = '';
    if (timeMatch) {
      const normalized = `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`;
      if (openSlots.includes(normalized)) {
        chosenTime = normalized;
      } else {
        conflictWarning = `Note: ${doc.name} is already booked or unavailable at ${normalized} on ${targetDate}, so I selected the nearest open slot (${chosenTime}) instead.\n\n`;
      }
    }

    if (!chosenTime) {
      return {
        reply: `${doc.name} (${doc.department}) has no open slots left ${dateLabel}. Try checking tomorrow (${tomorrow}) or another department.`,
      };
    }

    return {
      reply: `${conflictWarning}I checked ${doc.name}'s live schedule for ${dateLabel} and found ${openSlots.length} open slot(s). I have prepared a booking draft for **${patient.name}** with **${doc.name}** (${doc.department}) on **${targetDate} at ${chosenTime}**.\n\nPlease review the details below and click Confirm to save it to the schedule.`,
      proposal: {
        kind: 'book_appointment',
        summary: `Book ${patient.name} with ${doc.name} on ${targetDate} at ${chosenTime}`,
        payload: {
          patientId: patient.id,
          patientName: patient.name,
          doctorId: doc.id,
          doctorName: doc.name,
          department: doc.department,
          date: targetDate,
          time: chosenTime,
          reason: `Scheduled via AI Assistant (${doc.department} consultation)`,
        },
      },
    };
  }

  // 2. Availability / slots inquiry
  if (q.includes('slot') || q.includes('availab') || q.includes('free time') || q.includes('open')) {
    if (matchedDoctor) {
      const slots = getAvailableSlots(store, matchedDoctor.id, targetDate);
      if (slots.length === 0) {
        return {
          reply: `${matchedDoctor.name} (${matchedDoctor.department}) is fully booked ${dateLabel}.`,
        };
      }
      const nextPatient = store.patients[0];
      return {
        reply: `**${matchedDoctor.name}** (${matchedDoctor.department}, ${matchedDoctor.room}) has **${slots.length} open slots** ${dateLabel}:\n\n${slots.slice(0, 8).join(', ')}\n\nConsultation fee: ${formatCurrency(matchedDoctor.consultationFee, sym)}. Would you like me to reserve the earliest slot (${slots[0]}) for ${nextPatient.name}?`,
        proposal: {
          kind: 'book_appointment',
          summary: `Reserve ${slots[0]} on ${targetDate} with ${matchedDoctor.name} for ${nextPatient.name}`,
          payload: {
            patientId: nextPatient.id,
            patientName: nextPatient.name,
            doctorId: matchedDoctor.id,
            doctorName: matchedDoctor.name,
            department: matchedDoctor.department,
            date: targetDate,
            time: slots[0],
            reason: `${matchedDoctor.department} consultation`,
          },
        },
      };
    }

    const lines = store.doctors.map((d) => {
      const slots = getAvailableSlots(store, d.id, targetDate);
      return `• **${d.name}** (${d.department}): ${slots.length} open — next: ${slots.slice(0, 3).join(', ') || 'None'}`;
    });
    return {
      reply: `Here is doctor availability for ${dateLabel}:\n\n${lines.join('\n')}\n\nTell me a department, doctor, and patient name to draft a booking.`,
    };
  }

  // 3. Pending bills / billing inquiry
  if (q.includes('bill') || q.includes('invoice') || q.includes('payment') || q.includes('revenue')) {
    const unpaid = store.bills.filter((b) => b.status !== 'Paid');
    if (unpaid.length === 0) {
      return {
        reply: 'All current patient invoices are paid in full. There are no pending balances.',
      };
    }
    const targetBill = matchedPatient
      ? unpaid.find((b) => b.patientId === matchedPatient.id) || unpaid[0]
      : unpaid[0];
    const targetPatient = store.patients.find((p) => p.id === targetBill.patientId);
    const totalPending = unpaid.reduce((s, b) => s + calculateBillTotals(b).balanceDue, 0);

    const list = unpaid
      .map((b) => {
        const p = store.patients.find((pt) => pt.id === b.patientId);
        const t = calculateBillTotals(b);
        return `• **${b.invoiceNumber}** — ${p?.name || b.patientId}: ${formatCurrency(t.balanceDue, sym)} due (${b.status})`;
      })
      .join('\n');

    return {
      reply: `There are currently **${unpaid.length} unpaid invoice(s)** totaling **${formatCurrency(totalPending, sym)}** in balance due:\n\n${list}\n\nIf payment has been collected for ${targetBill.invoiceNumber}, you can confirm marking it paid below.`,
      proposal: {
        kind: 'mark_bill_paid',
        summary: `Mark ${targetBill.invoiceNumber} (${targetPatient?.name || targetBill.patientId}) paid in full (${formatCurrency(calculateBillTotals(targetBill).balanceDue, sym)})`,
        payload: {
          billId: targetBill.id,
          invoiceNumber: targetBill.invoiceNumber,
          patientName: targetPatient?.name || targetBill.patientId,
          amount: calculateBillTotals(targetBill).balanceDue,
          paymentMethod: 'Card',
        },
      },
    };
  }

  // 4. Insurance inquiry
  if (q.includes('insurance') || q.includes('policy') || q.includes('verify')) {
    const pendingIns = store.insurance.filter(
      (i) => i.status === 'Pending Verification' || i.status === 'Rejected'
    );
    const summaryLines = store.insurance.map((ins) => {
      const p = store.patients.find((pt) => pt.id === ins.patientId);
      return `• **${p?.name || ins.patientId}** — ${ins.provider} (${ins.policyNumber}): ${ins.status}`;
    });

    if (pendingIns.length > 0) {
      const target = matchedPatient
        ? pendingIns.find((i) => i.patientId === matchedPatient.id) || pendingIns[0]
        : pendingIns[0];
      const targetPt = store.patients.find((p) => p.id === target.patientId);
      return {
        reply: `**${pendingIns.length} insurance policy record(s)** need staff attention:\n\n${summaryLines.join('\n')}\n\nReady to mark **${targetPt?.name || target.patientId}**'s ${target.provider} policy as Verified? Confirm below after checking eligibility.`,
        proposal: {
          kind: 'verify_insurance',
          summary: `Verify ${targetPt?.name || target.patientId}'s ${target.provider} policy (${target.policyNumber})`,
          payload: {
            insuranceId: target.id,
            patientName: targetPt?.name || target.patientId,
            provider: target.provider,
            policyNumber: target.policyNumber,
            newStatus: 'Verified',
          },
        },
      };
    }

    return {
      reply: `All insurance policies are currently reviewed:\n\n${summaryLines.join('\n')}`,
    };
  }

  // 5. Reminders inquiry
  if (q.includes('remind') || q.includes('notification') || q.includes('upcoming')) {
    const upcoming = store.appointments
      .filter((a) => a.status === 'Scheduled' && a.date >= today)
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

    if (upcoming.length === 0) {
      return { reply: 'There are no upcoming scheduled appointments requiring reminders.' };
    }

    const unsent = upcoming.filter((a) => a.reminderStatus === 'Pending');
    const lines = upcoming.slice(0, 5).map((a) => {
      const p = store.patients.find((pt) => pt.id === a.patientId);
      const d = store.doctors.find((dr) => dr.id === a.doctorId);
      return `• **${a.date} at ${a.time}** — ${p?.name || a.patientId} with ${d?.name || a.doctorId} (${a.reminderStatus})`;
    });

    const first = unsent[0] || upcoming[0];
    const pFirst = store.patients.find((pt) => pt.id === first.patientId);
    const dFirst = store.doctors.find((dr) => dr.id === first.doctorId);

    return {
      reply: `There are **${upcoming.length} upcoming appointment(s)** (${unsent.length} reminder pending):\n\n${lines.join('\n')}\n\nConfirm below to send an in-app reminder to **${pFirst?.name || first.patientId}**.`,
      proposal: {
        kind: 'send_reminder',
        summary: `Send in-app reminder to ${pFirst?.name || first.patientId} for ${first.date} at ${first.time}`,
        payload: {
          appointmentId: first.id,
          patientName: pFirst?.name || first.patientId,
          date: first.date,
          time: first.time,
          doctorName: dFirst?.name || first.doctorId,
        },
      },
    };
  }

  // 6. Patient lookup / registration
  if (q.includes('register') || q.includes('new patient') || q.includes('add patient')) {
    return {
      reply:
        'To register a new patient, we collect their full name, age, gender, phone number, email, address, blood group, and emergency contact. A unique Patient ID is generated automatically upon saving.\n\nClick below to open the Patient Registration form.',
      proposal: {
        kind: 'navigate',
        summary: 'Open Patient Registration form',
        payload: { route: 'patients', label: 'Patient Registration' },
      },
    };
  }

  if (q.includes('patient') && matchedPatient) {
    const ptAppts = store.appointments.filter((a) => a.patientId === matchedPatient.id);
    const ptIns = store.insurance.find((i) => i.patientId === matchedPatient.id);
    const ptBills = store.bills.filter((b) => b.patientId === matchedPatient.id);
    const due = ptBills.reduce((s, b) => s + calculateBillTotals(b).balanceDue, 0);
    return {
      reply: `**Patient Summary — ${matchedPatient.name}** (${matchedPatient.id})\n\n• Age / Gender: ${matchedPatient.age} · ${matchedPatient.gender} · Blood: ${matchedPatient.bloodGroup}\n• Contact: ${matchedPatient.contact}\n• Appointments: ${ptAppts.length} total (${ptAppts.filter((a) => a.status === 'Scheduled').length} upcoming)\n• Insurance: ${ptIns ? `${ptIns.provider} (${ptIns.status})` : 'No policy on file'}\n• Outstanding Balance: ${formatCurrency(due, sym)}`,
    };
  }

  // 7. Hospital info / hours / departments / doctors / fees
  if (
    q.includes('hour') ||
    q.includes('address') ||
    q.includes('location') ||
    q.includes('contact') ||
    q.includes('phone') ||
    q.includes('department') ||
    q.includes('doctor') ||
    q.includes('fee') ||
    q.includes('info')
  ) {
    const docs = store.doctors
      .map(
        (d) =>
          `• **${d.name}** — ${d.department} (${d.room}) · ${formatCurrency(d.consultationFee, sym)} · ${d.workingHours}`
      )
      .join('\n');
    return {
      reply: `**${store.settings.clinicName}**\n\n• Address: ${store.settings.address}\n• Phone: ${store.settings.phone}\n• Email: ${store.settings.email}\n• Visiting Hours: ${store.settings.visitingHours}\n\n**Departments & Physicians:**\n${docs}`,
    };
  }

  // Default helpful menu
  return {
    reply: `I can help automate your daily administrative workflows at **${store.settings.clinicName}**. Currently you have **${store.patients.length} patients**, **${store.appointments.filter((a) => a.date === today && a.status !== 'Cancelled').length} appointments today**, and **${store.bills.filter((b) => b.status !== 'Paid').length} unpaid invoices**.\n\nTry asking:\n• "Find available Cardiology slots today"\n• "Book an appointment for Aarav Sharma with Dr. Chen tomorrow at 10:00"\n• "Show pending bills and balances"\n• "Check insurance verification status"\n• "Send reminder for upcoming appointments"\n• "What are visiting hours and department fees?"`,
  };
}
