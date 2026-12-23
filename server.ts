import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '1mb' }));

// Initialize Gemini SDK lazily when API key is configured
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(getGeminiClient()),
  });
});

app.post('/api/assistant', async (req, res) => {
  const { message, history, context } = req.body ?? {};
  if (!message || typeof message !== 'string' || !message.trim()) {
    res.status(400).json({ error: 'Please provide a non-empty message.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets, or switch to the Standard Assistant mode (works instantly with no API key).',
      code: 'KEY_NOT_CONFIGURED',
    });
    return;
  }

  try {
    const systemInstruction = `You are MediAdmin AI, an intelligent healthcare ADMINISTRATIVE automation assistant for ${
      context?.settings?.clinicName || 'Cedar Wellness Outpatient Center'
    }.

STRICT SAFETY & SCOPE RULES:
1. You handle ONLY administrative workflows: patient registration, appointment scheduling, finding available slots, reminders, insurance status, billing inquiries, documents, and clinic information.
2. NEVER provide medical diagnoses, prescribe medications, interpret symptoms, or give clinical advice. If asked a medical question, politely explain you are an administrative assistant only and suggest booking a consultation with a doctor.
3. All data below is fictional demo data.
4. For important write actions (booking an appointment, registering a patient, marking a bill paid, sending a reminder, verifying insurance), NEVER claim the action is already executed. Instead, return a structured "proposal" object so the human staff member can review and click Confirm.
5. Keep replies clear, concise, professional, and grounded strictly in the provided clinic context.

LIVE CLINIC CONTEXT (JSON):
${JSON.stringify(context ?? {}, null, 2)}
`;

    const trimmedHistory = Array.isArray(history)
      ? history.slice(-8).map((m: { role?: string; text?: string }) =>
          m.role === 'user'
            ? {
                type: 'user_input' as const,
                content: [{ type: 'text' as const, text: String(m.text ?? '') }],
              }
            : {
                type: 'model_output' as const,
                content: [{ type: 'text' as const, text: String(m.text ?? '') }],
              }
        )
      : [];

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      store: false,
      input:
        trimmedHistory.length > 0
          ? [
              ...trimmedHistory,
              {
                type: 'user_input' as const,
                content: [{ type: 'text' as const, text: message.trim() }],
              },
            ]
          : message.trim(),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: {
              type: 'string',
              description: 'Helpful, concise plain-language response for hospital admin staff.',
            },
            proposalKind: {
              type: 'string',
              description:
                'One of: none, book_appointment, register_patient, mark_bill_paid, send_reminder, verify_insurance, navigate',
            },
            proposalSummary: {
              type: 'string',
              description: 'Short 1-sentence human confirmation summary when proposalKind is not none.',
            },
            patientId: { type: 'string' },
            patientName: { type: 'string' },
            doctorId: { type: 'string' },
            doctorName: { type: 'string' },
            department: { type: 'string' },
            date: { type: 'string' },
            time: { type: 'string' },
            reason: { type: 'string' },
            billId: { type: 'string' },
            invoiceNumber: { type: 'string' },
            amount: { type: 'number' },
            paymentMethod: { type: 'string' },
            appointmentId: { type: 'string' },
            insuranceId: { type: 'string' },
            provider: { type: 'string' },
            policyNumber: { type: 'string' },
            newStatus: { type: 'string' },
            route: { type: 'string' },
            routeLabel: { type: 'string' },
          },
          required: ['reply', 'proposalKind'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Received an empty response from Gemini API.' });
      return;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(raw);
    } catch {
      res.json({ reply: raw, proposal: null });
      return;
    }

    let proposal: Record<string, unknown> | null = null;
    const kind = parsed.proposalKind;
    if (kind && kind !== 'none') {
      if (kind === 'book_appointment' && parsed.patientId && parsed.doctorId && parsed.date && parsed.time) {
        proposal = {
          kind: 'book_appointment',
          summary: String(parsed.proposalSummary || `Book ${parsed.patientName} with ${parsed.doctorName} on ${parsed.date} at ${parsed.time}`),
          payload: {
            patientId: String(parsed.patientId),
            patientName: String(parsed.patientName || ''),
            doctorId: String(parsed.doctorId),
            doctorName: String(parsed.doctorName || ''),
            department: String(parsed.department || ''),
            date: String(parsed.date),
            time: String(parsed.time),
            reason: String(parsed.reason || 'Outpatient consultation'),
          },
        };
      } else if (kind === 'mark_bill_paid' && parsed.billId) {
        proposal = {
          kind: 'mark_bill_paid',
          summary: String(parsed.proposalSummary || `Mark invoice ${parsed.invoiceNumber} as Paid`),
          payload: {
            billId: String(parsed.billId),
            invoiceNumber: String(parsed.invoiceNumber || ''),
            patientName: String(parsed.patientName || ''),
            amount: Number(parsed.amount || 0),
            paymentMethod: String(parsed.paymentMethod || 'Card'),
          },
        };
      } else if (kind === 'send_reminder' && parsed.appointmentId) {
        proposal = {
          kind: 'send_reminder',
          summary: String(parsed.proposalSummary || `Send reminder for appointment ${parsed.appointmentId}`),
          payload: {
            appointmentId: String(parsed.appointmentId),
            patientName: String(parsed.patientName || ''),
            date: String(parsed.date || ''),
            time: String(parsed.time || ''),
            doctorName: String(parsed.doctorName || ''),
          },
        };
      } else if (kind === 'verify_insurance' && parsed.insuranceId) {
        proposal = {
          kind: 'verify_insurance',
          summary: String(parsed.proposalSummary || `Update insurance status to ${parsed.newStatus || 'Verified'}`),
          payload: {
            insuranceId: String(parsed.insuranceId),
            patientName: String(parsed.patientName || ''),
            provider: String(parsed.provider || ''),
            policyNumber: String(parsed.policyNumber || ''),
            newStatus: String(parsed.newStatus || 'Verified'),
          },
        };
      } else if (kind === 'navigate' && parsed.route) {
        proposal = {
          kind: 'navigate',
          summary: String(parsed.proposalSummary || `Open ${parsed.routeLabel || parsed.route}`),
          payload: {
            route: String(parsed.route),
            label: String(parsed.routeLabel || parsed.route),
          },
        };
      }
    }

    res.json({
      reply: String(parsed.reply || 'Done.'),
      proposal,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unexpected server error calling Gemini API.';
    const status = msg.includes('403') || msg.includes('API_KEY') ? 403 : msg.includes('429') ? 429 : 500;
    res.status(status).json({ error: msg });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MediAdmin AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
