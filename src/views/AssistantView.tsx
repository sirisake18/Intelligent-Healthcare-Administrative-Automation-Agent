import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { useHealthcare } from '../context/HealthcareContext';
import { AssistantActionProposal, AssistantMessage } from '../types/healthcare';
import { runStandardAssistant } from '../utils/standardAssistant';
import { getRelativeDate } from '../data/seedData';
import { calculateBillTotals } from '../utils/formatters';
import { DoctorAvatar } from '../components/DoctorAvatar';

const QUICK_PROMPTS = [
  'Find available Cardiology slots today',
  'Book an appointment for Aarav Sharma with Dr. Chen tomorrow at 10:00',
  'Show pending bills and balances',
  'Check insurance verification status',
  'Show upcoming appointment reminders',
  'What are clinic visiting hours and fees?',
];

function formatSimpleMarkdown(text: string) {
  return text.split('\n').map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={i} className={line.trim() === '' ? 'h-2' : 'leading-relaxed'}>
        {parts.map((part, j) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={j} className="font-semibold text-slate-900">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <React.Fragment key={j}>{part}</React.Fragment>;
        })}
      </p>
    );
  });
}

export function AssistantView() {
  const {
    store,
    bookAppointment,
    addPatient,
    markBillPaid,
    updateReminderStatus,
    updateInsurance,
    setActiveRoute,
    logActivity,
  } = useHealthcare();

  const [engine, setEngine] = useState<'standard' | 'gemini'>('standard');
  const [geminiAvailable, setGeminiAvailable] = useState<boolean | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      engine: 'standard',
      timestamp: new Date().toISOString(),
      text: `Hello! I am **MediAdmin AI**, your administrative automation assistant for **${store.settings.clinicName}**.\n\nI can help find open appointment slots, draft bookings (with conflict checks), review pending bills, check insurance statuses, dispatch reminders, and share clinic information. For safety, I always ask for your **explicit confirmation** before making any changes.`,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((data) => {
        if (typeof data?.geminiConfigured === 'boolean') {
          setGeminiAvailable(data.geminiConfigured);
        }
      })
      .catch(() => setGeminiAvailable(false));
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const buildClinicContext = () => {
    const today = getRelativeDate(0);
    return {
      today,
      settings: {
        clinicName: store.settings.clinicName,
        address: store.settings.address,
        phone: store.settings.phone,
        email: store.settings.email,
        visitingHours: store.settings.visitingHours,
        currencySymbol: store.settings.currencySymbol,
      },
      doctors: store.doctors.map((d) => ({
        id: d.id,
        name: d.name,
        department: d.department,
        room: d.room,
        fee: d.consultationFee,
        workingHours: d.workingHours,
      })),
      patients: store.patients.map((p) => ({
        id: p.id,
        name: p.name,
        age: p.age,
        gender: p.gender,
      })),
      appointments: store.appointments.slice(0, 30).map((a) => ({
        id: a.id,
        patientId: a.patientId,
        doctorId: a.doctorId,
        department: a.department,
        date: a.date,
        time: a.time,
        status: a.status,
        reminderStatus: a.reminderStatus,
      })),
      pendingBills: store.bills
        .filter((b) => b.status !== 'Paid')
        .map((b) => ({
          id: b.id,
          invoiceNumber: b.invoiceNumber,
          patientId: b.patientId,
          status: b.status,
          balanceDue: calculateBillTotals(b).balanceDue,
        })),
      insurance: store.insurance.map((i) => ({
        id: i.id,
        patientId: i.patientId,
        provider: i.provider,
        policyNumber: i.policyNumber,
        status: i.status,
      })),
    };
  };

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || sending) return;

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!promptText) setInput('');
    setSending(true);

    if (engine === 'standard') {
      const result = runStandardAssistant(text, store);
      const replyMsg: AssistantMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        engine: 'standard',
        text: result.reply,
        timestamp: new Date().toISOString(),
        proposal: result.proposal,
        proposalStatus: result.proposal ? 'pending' : undefined,
      };
      setMessages((prev) => [...prev, replyMsg]);
      setSending(false);
      return;
    }

    // Gemini server-side mode
    try {
      const resp = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          context: buildClinicContext(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            engine: 'gemini',
            timestamp: new Date().toISOString(),
            error: true,
            text: data?.error || 'Could not reach the Gemini assistant endpoint.',
          },
        ]);
      } else {
        const proposal = data?.proposal as AssistantActionProposal | null;
        setMessages((prev) => [
          ...prev,
          {
            id: `g-${Date.now()}`,
            role: 'assistant',
            engine: 'gemini',
            timestamp: new Date().toISOString(),
            text: String(data?.reply || 'Done.'),
            proposal: proposal || undefined,
            proposalStatus: proposal ? 'pending' : undefined,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          engine: 'gemini',
          timestamp: new Date().toISOString(),
          error: true,
          text: 'Network error communicating with /api/assistant. You can switch to Standard Assistant mode for offline demo use.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleConfirmProposal = (msgId: string, proposal: AssistantActionProposal) => {
    if (proposal.kind === 'navigate') {
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, proposalStatus: 'confirmed' } : m))
      );
      setActiveRoute(proposal.payload.route);
      return;
    }

    let resultNote = '';
    if (proposal.kind === 'book_appointment') {
      const res = bookAppointment({
        patientId: proposal.payload.patientId,
        doctorId: proposal.payload.doctorId,
        department: proposal.payload.department,
        date: proposal.payload.date,
        time: proposal.payload.time,
        reason: proposal.payload.reason,
      });
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `conf-err-${Date.now()}`,
            role: 'assistant',
            text: `Could not complete booking: ${res.error}`,
            timestamp: new Date().toISOString(),
            error: true,
          },
        ]);
        setMessages((prev) =>
          prev.map((m) => (m.id === msgId ? { ...m, proposalStatus: 'cancelled' } : m))
        );
        return;
      }
      resultNote = `Confirmed and saved appointment **${res.appointment?.id}** for ${proposal.payload.patientName} on ${proposal.payload.date} at ${proposal.payload.time}.`;
    } else if (proposal.kind === 'register_patient') {
      const pt = addPatient(proposal.payload);
      resultNote = `Registered **${pt.name}** with generated ID **${pt.id}**.`;
    } else if (proposal.kind === 'mark_bill_paid') {
      markBillPaid(proposal.payload.billId, proposal.payload.paymentMethod);
      resultNote = `Invoice **${proposal.payload.invoiceNumber}** has been marked Paid via ${proposal.payload.paymentMethod}.`;
    } else if (proposal.kind === 'send_reminder') {
      updateReminderStatus(proposal.payload.appointmentId, 'Sent', true);
      resultNote = `In-app reminder dispatched to **${proposal.payload.patientName}** for ${proposal.payload.date} at ${proposal.payload.time}.`;
    } else if (proposal.kind === 'verify_insurance') {
      updateInsurance(proposal.payload.insuranceId, {
        status: proposal.payload.newStatus,
        verifiedBy: 'Admin Staff (via Assistant)',
      });
      resultNote = `Insurance policy **${proposal.payload.policyNumber}** updated to **${proposal.payload.newStatus}**.`;
    }

    logActivity('assistant', 'Assistant action confirmed', proposal.summary);
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId ? { ...m, proposalStatus: 'confirmed' as const } : m)),
      {
        id: `done-${Date.now()}`,
        role: 'assistant',
        engine,
        timestamp: new Date().toISOString(),
        text: resultNote,
      },
    ]);
  };

  const handleCancelProposal = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, proposalStatus: 'cancelled' } : m))
    );
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        engine,
        timestamp: new Date().toISOString(),
        text: `Conversation cleared. How can I assist with scheduling, patient records, insurance, reminders, or billing today?`,
      },
    ]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            AI Appointment & Admin Assistant
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Administrative workflow helper only — not intended for medical advice or diagnosis.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setEngine('standard')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                engine === 'standard'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Standard Assistant
            </button>
            <button
              type="button"
              onClick={() => setEngine('gemini')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                engine === 'gemini'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Gemini AI
            </button>
          </div>
          <button
            type="button"
            onClick={handleResetChat}
            title="Clear conversation"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Chat Column */}
        <section className="flex h-[600px] flex-col rounded-xl border border-slate-200 bg-white lg:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-600">
            <span>
              Mode:{' '}
              <strong className="text-slate-900">
                {engine === 'standard'
                  ? 'Standard Assistant (Built-in, No API Key Required)'
                  : 'Gemini AI (Server-side /api/assistant)'}
              </strong>
            </span>
            {engine === 'gemini' && geminiAvailable === false && (
              <span className="text-amber-700 font-medium">Server key not detected</span>
            )}
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-4 p-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm ${
                    msg.role === 'user'
                      ? 'bg-[#0B63CE] text-white'
                      : msg.error
                        ? 'border border-red-200 bg-red-50 text-red-800'
                        : 'border border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="space-y-1">{formatSimpleMarkdown(msg.text)}</div>

                  {msg.error && engine === 'gemini' && (
                    <button
                      type="button"
                      onClick={() => setEngine('standard')}
                      className="mt-2.5 text-xs font-semibold text-red-900 underline"
                    >
                      Switch to Standard Assistant (works without API key)
                    </button>
                  )}

                  {/* Human Confirmation Proposal Card */}
                  {msg.proposal && (
                    <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3.5 text-slate-800">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                        {msg.proposalStatus === 'confirmed' ? (
                          <>
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            <span>Action Confirmed</span>
                          </>
                        ) : msg.proposalStatus === 'cancelled' ? (
                          <>
                            <XCircle className="h-4 w-4 text-slate-400" />
                            <span className="text-slate-500">Action Cancelled</span>
                          </>
                        ) : (
                          <>
                            <Clock className="h-4 w-4 text-[#0B63CE]" />
                            <span>Human Confirmation Required</span>
                          </>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600">{msg.proposal.summary}</p>
                      {msg.proposalStatus === 'pending' && (
                        <div className="mt-3 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleConfirmProposal(msg.id, msg.proposal!)}
                            className="inline-flex items-center gap-1.5 rounded-md bg-[#0B63CE] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#084FA6]"
                          >
                            {msg.proposal.kind === 'navigate' ? (
                              <>
                                Open {msg.proposal.payload.label}
                                <ArrowRight className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              'Confirm Action'
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancelProposal(msg.id)}
                            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                  Processing administrative request...
                </div>
              </div>
            )}
          </div>

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about available slots, bookings, billing, insurance, or clinic hours..."
              className="flex-1 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0B63CE] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B63CE] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#084FA6] disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </form>
        </section>

        {/* Right Helpful Sidebar */}
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900">Try Sample Prompts</h3>
            <p className="mt-0.5 text-xs text-slate-500">Click any request to test automated workflows</p>
            <div className="mt-3 space-y-2">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs text-slate-700 hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#084FA6] transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900">On-Duty Physicians</h3>
            <ul className="mt-3 divide-y divide-slate-100">
              {store.doctors.slice(0, 4).map((doc) => (
                <li key={doc.id} className="flex items-center gap-3 py-2.5">
                  <DoctorAvatar doctor={doc} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-slate-900">{doc.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {doc.department} · {doc.room}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#0B63CE]" />
            <p className="leading-relaxed">
              This assistant automates routine administrative tasks only. Medical diagnosis, prescriptions, and clinical triage are strictly outside scope.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
