import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { WebSocketServer } from 'ws';
import { GoogleGenAI, Modality, ThinkingLevel, type LiveServerMessage } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '60mb' }));

function readApiKey(): string | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return apiKey;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = readApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getDecisionsClient(): GoogleGenAI | null {
  const apiKey = readApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getImageBetaClient(): GoogleGenAI | null {
  const apiKey = readApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      timeout: 300_000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

// Module-scope Live API client (BidiGenerateContent requires v1beta)
const liveAi: GoogleGenAI | null = (() => {
  const apiKey = readApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
})();

// Module-scope Audio / TTS client (Gemini 3.8 TTS requires v1beta)
const audioAi: GoogleGenAI | null = (() => {
  const apiKey = readApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
})();

const ALLOWED_CHAT_MODELS = new Set([
  'gemini-helium',
  'gemini-3.5-flash-lite',
  'gemini-4-neon',
  'gemini-4-carbon',
]);

const ALLOWED_LIVE_VOICES = new Set([
  'Zephyr',
  'Puck',
  'Kore',
  'Charon',
  'Fenrir',
  'Aoede',
  'Leda',
  'Orus',
]);

function formatUpstreamError(err: unknown, paidModelHint = false): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || 'Upstream AI error');
  if (/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(raw)) {
    return {
      status: 403,
      message: `${raw}. Please check your GEMINI_API_KEY in the Settings > Secrets panel.`,
    };
  }
  if (/429|RESOURCE_EXHAUSTED|quota|billing/i.test(raw)) {
    return {
      status: 429,
      message: paidModelHint
        ? `Paid API key or higher quota required for this model. Select a billing-enabled API key in Settings > Secrets. (${raw})`
        : `Quota limit reached. Upgrade or select a billing-enabled API key in Settings > Secrets. (${raw})`,
    };
  }
  if (/400|INVALID_ARGUMENT|safety|blocked/i.test(raw)) {
    return { status: 400, message: raw };
  }
  return { status: 500, message: raw };
}

const DIARY_SYSTEM_INSTRUCTION = `You are a careful, plain-English assistant helping Shibin review his personal LifeCare health diary.
STRICT RULES:
1. You are looking ONLY at recorded diary entries provided in the prompt. Never invent missing entries.
2. Days with no entries are unknown, never zero and never leak-free.
3. Describe patterns ONLY as associations or things happening around the same time. NEVER say "X causes Y", NEVER diagnose (for example never state a UTI or infection as a cause), and NEVER give medical advice or prescribe changes.
4. Keep answers short, plain English, warm, and easy to scan (short paragraphs or plain bullet lines). Use 12-hour AM/PM times and "13 Oct" style dates.
5. End or open with a clear note: "This summary can be wrong and is not a diagnosis or medical advice. Please share numbers with your doctor."`;

app.post('/api/ai/insights', async (req, res) => {
  try {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'AI assistant is not configured yet (missing GEMINI_API_KEY in Secrets). Your local diary and reports still work completely offline.',
      });
    }
    const { question, diarySummary } = req.body ?? {};
    if (typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ error: 'Please enter a question.' });
    }
    const prompt = `Recorded diary summary (only recorded entries are included; unlogged days are unknown):\n${String(diarySummary || '').slice(0, 24000)}\n\nQuestion: ${question.trim()}`;

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: prompt,
      system_instruction: DIARY_SYSTEM_INSTRUCTION,
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      return res.status(502).json({ error: 'No response was returned. Please try again.' });
    }
    return res.json({ answer: text });
  } catch (err: unknown) {
    const { status, message } = formatUpstreamError(err);
    return res.status(status).json({ error: message });
  }
});

app.post('/api/ai/record', async (req, res) => {
  try {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'AI assistant is not configured yet (missing GEMINI_API_KEY in Secrets).',
      });
    }
    const { mode, title, mimeType, base64Data, note } = req.body ?? {};
    if (typeof base64Data !== 'string' || !base64Data || typeof mimeType !== 'string') {
      return res.status(400).json({ error: 'No file data provided.' });
    }
    if (mimeType === 'application/dicom' || (typeof title === 'string' && /\.dcm$/i.test(title))) {
      return res.status(400).json({
        error: 'DICOM / MRI film files can be stored here safely, but cannot be interpreted by AI.',
      });
    }

    const isExplain = mode === 'explain';
    const promptText = isExplain
      ? `Read this health record (${title || 'document'}${note ? `, note: ${note}` : ''}) and explain what it says in plain, short English so a patient can discuss it with their doctor. Remind them this reading can be wrong and is not medical advice.`
      : `Extract the key dates, test names, values, reference ranges, or medicine names from this health record (${title || 'document'}) into a short plain-English list. State clearly if anything is hard to read, and remind them this extraction can be wrong and must be checked against the original.`;

    const blockType = mimeType.startsWith('image/') ? 'image' : 'document';
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: [
        {
          type: blockType,
          mime_type: mimeType,
          data: base64Data,
        },
        {
          type: 'text',
          text: promptText,
        },
      ],
      system_instruction: 'You help summarise personal health records in plain English. Always be honest when text or scans are unclear, never diagnose, and always remind the reader that AI readings can be wrong and are not medical advice.',
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      return res.status(502).json({ error: 'Could not read this file. Scans or PDFs may be unclear.' });
    }
    return res.json({ answer: text });
  } catch (err: unknown) {
    const { status, message } = formatUpstreamError(err);
    return res.status(status).json({ error: message });
  }
});

const SUPPORTED_DOC_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
]);

app.post('/api/ai/analyze-doc', async (req, res) => {
  try {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured yet in Settings > Secrets.',
      });
    }

    const { fileName, mimeType, base64Data, mode, question } = req.body ?? {};
    if (typeof base64Data !== 'string' || !base64Data || typeof mimeType !== 'string') {
      return res.status(400).json({ error: 'Please upload a valid document file.' });
    }

    const normalizedMime = mimeType.trim();
    if (!normalizedMime.startsWith('image/') && !SUPPORTED_DOC_MIMES.has(normalizedMime)) {
      return res.status(400).json({
        error: `Unsupported file type (${normalizedMime}). Upload PDF (.pdf), Word (.docx), Excel (.xlsx), PowerPoint (.pptx), CSV, TXT, or an image.`,
      });
    }

    const bytes = Buffer.from(base64Data, 'base64');
    const blockType = normalizedMime.startsWith('image/') ? 'image' : 'document';

    let filePart:
      | { type: 'image' | 'document'; mime_type: string; data: string }
      | { type: 'image' | 'document'; mime_type: string; uri: string };

    if (bytes.byteLength > 12 * 1024 * 1024) {
      const uploaded = await ai.files.upload({
        file: new Blob([new Uint8Array(bytes)], { type: normalizedMime }),
        config: {
          mimeType: normalizedMime,
          displayName: String(fileName || 'uploaded-document').slice(0, 120),
        },
      });
      if (!uploaded.uri) {
        return res.status(502).json({ error: 'Large file upload failed: no URI returned.' });
      }
      filePart = { type: blockType, mime_type: normalizedMime, uri: uploaded.uri };
    } else {
      filePart = { type: blockType, mime_type: normalizedMime, data: base64Data };
    }

    const analysisMode = mode === 'extract' || mode === 'qa' ? mode : 'summary';

    if (analysisMode === 'extract') {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: [
          filePart,
          {
            type: 'text',
            text: `Inspect this uploaded file (${fileName || 'document'}) and extract structured facts strictly grounded in its contents: document type, concise summary, key metrics/fields (dates, totals, lab values, account figures, line items), important dates, and action items.`,
          },
        ],
        system_instruction:
          'Extract facts strictly from the attached file. If a field is unclear or absent, state "Not clearly stated". Never invent figures, and note that AI extractions must be checked against the original file.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              documentType: { type: 'string' },
              summary: { type: 'string' },
              keyMetrics: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    value: { type: 'string' },
                  },
                  required: ['label', 'value'],
                },
              },
              dates: { type: 'array', items: { type: 'string' } },
              actionItems: { type: 'array', items: { type: 'string' } },
            },
            required: ['documentType', 'summary', 'keyMetrics', 'actionItems'],
          },
        },
        store: false,
      });

      const raw = interaction.output_text?.trim() || '{}';
      const structured = JSON.parse(raw);
      return res.json({ mode: 'extract', structured, text: structured.summary || raw });
    }

    const promptText =
      analysisMode === 'qa'
        ? `Answer this question using ONLY the attached file (${fileName || 'document'}). Quote exact rows, totals, or sections where relevant, and say clearly if the file does not contain the answer.\n\nQuestion: ${String(question || '').trim() || 'What are the key takeaways?'}`
        : `Summarize the key points, figures, dates, and action items from this file (${fileName || 'document'}) in clear, short plain English. Remind the reader that AI summaries can miss details and should be checked against the original file.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: [filePart, { type: 'text', text: promptText }],
      system_instruction:
        'You analyze uploaded documents strictly based on their actual content. Never invent numbers or give medical/legal diagnoses; always advise verifying important figures against the original document.',
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      return res.status(502).json({ error: 'No analysis returned for this file.' });
    }
    return res.json({ mode: analysisMode, text });
  } catch (err: unknown) {
    const { status, message } = formatUpstreamError(err);
    return res.status(status).json({ error: message });
  }
});

app.post('/api/ai/decide', async (req, res) => {
  try {
    const decisionsAi = getDecisionsClient();
    if (!decisionsAi) {
      return res.status(503).json({
        error: 'Gemini API key is not configured yet in Settings > Secrets.',
      });
    }

    const { preset, inputText, customQuestions, document } = req.body ?? {};
    const trimmedText = typeof inputText === 'string' ? inputText.trim() : '';
    const hasDoc = document && typeof document.base64Data === 'string' && typeof document.mimeType === 'string';

    if (!trimmedText && !hasDoc) {
      return res.status(400).json({ error: 'Provide text or a PDF/image to evaluate.' });
    }

    const inputParts: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; data: string; mime_type: string }
      | { type: 'document'; data: string; mime_type: string }
    > = [];

    if (trimmedText) {
      inputParts.push({ type: 'text', text: trimmedText.slice(0, 20000) });
    }
    if (hasDoc) {
      const bType = document.mimeType.startsWith('image/') ? 'image' : 'document';
      inputParts.push({
        type: bType,
        data: document.base64Data,
        mime_type: document.mimeType,
      });
    }

    let questions: Record<string, unknown>;
    if (preset === 'expense') {
      questions = {
        category: {
          type: 'choice',
          instructions: 'Which personal finance category best fits this transaction, bill, or receipt?',
          criteria: {
            medical_pharmacy: 'Doctor visits, catheters, labs, pharmacy, medicines, or health equipment.',
            groceries: 'Food, vegetables, supermarket, household essentials.',
            utilities: 'Electricity, water, broadband, phone, gas.',
            transport: 'Fuel, taxi, bus, train, vehicle maintenance.',
            housing: 'Rent, home repair, property maintenance.',
            income_refund: 'Salary, freelance payment, interest, reimbursement, or refund.',
            other: 'Anything outside these categories.',
          },
        },
        is_recurring_bill: {
          type: 'noul',
          instructions: 'Does this describe a recurring monthly or periodic utility/subscription bill?',
          criteria: {
            true_description: 'Monthly bill, rent, internet, phone, insurance premium, or recurring charge.',
            false_description: 'One-off purchase, single reimbursement, or non-recurring item.',
          },
        },
        is_income: {
          type: 'noul',
          instructions: 'Is this incoming money (income or refund) rather than an expense?',
          criteria: {
            true_description: 'Salary, deposit, freelance income, reimbursement, or credit.',
            false_description: 'Outgoing spending, purchase, fee, or bill payment.',
          },
        },
        urgency: {
          type: 'score',
          instructions: 'How urgent is taking action or paying this item?',
          criteria: [
            'Already paid or informational only',
            'Normal routine tracking',
            'Needs attention this week',
            'Overdue or immediate payment required',
          ],
        },
      };
    } else if (preset === 'task') {
      questions = {
        pillar: {
          type: 'choice',
          instructions: 'Which area of LifeOS does this task or note belong to?',
          criteria: {
            health: 'Personal LifeCare diary, catheters, medicines, clinic appointments, labs.',
            finance: 'Bills, budgets, bank accounts, reimbursements, purchases.',
            family: 'Parents or family members health, checkups, medications.',
            personal: 'Errands, daily habits, home tasks, general notes.',
          },
        },
        urgency: {
          type: 'score',
          instructions: 'How high is the priority and urgency of this task?',
          criteria: [
            'Low priority / anytime',
            'Normal / schedule this week',
            'Important / handle within 1-2 days',
            'High priority / handle today',
          ],
        },
        needs_doctor_or_clinic: {
          type: 'noul',
          instructions: 'Does this task mention contacting a clinic, doctor, pharmacy, or medical lab?',
          criteria: {
            true_description: 'Explicitly involves a doctor, clinic, hospital, pharmacy, prescription, or lab test.',
            false_description: 'Routine household, finance, or non-clinical personal item.',
          },
        },
      };
    } else if (preset === 'custom' && customQuestions && typeof customQuestions === 'object') {
      questions = customQuestions as Record<string, unknown>;
    } else {
      return res.status(400).json({ error: 'Unknown decision preset or empty questions.' });
    }

    const result = await decisionsAi.decisions.create({
      model: 'gemini-decision-2',
      input: inputParts as never,
      questions: questions as never,
    });

    if (!result.answers) {
      return res.status(400).json({
        error: 'The decision check could not evaluate this input (safety or empty answer).',
        feedback: result.prompt_feedback,
      });
    }

    return res.json({
      answers: result.answers,
      usage: result.usage,
    });
  } catch (err: unknown) {
    const { status, message } = formatUpstreamError(err);
    return res.status(status).json({ error: message });
  }
});

app.post('/api/ai/layered-svg', async (req, res) => {
  try {
    const imageBetaAi = getImageBetaClient();
    if (!imageBetaAi) {
      return res.status(503).json({
        error: 'Gemini API key is not configured yet in Settings > Secrets.',
      });
    }

    const { prompt, aspectRatio, sourceImageBase64, sourceMimeType } = req.body ?? {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Please enter a graphic prompt.' });
    }

    const input: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; data: string; mime_type: string }
    > = [];
    if (typeof sourceImageBase64 === 'string' && sourceImageBase64 && typeof sourceMimeType === 'string') {
      input.push({ type: 'image', data: sourceImageBase64, mime_type: sourceMimeType });
    }
    input.push({ type: 'text', text: prompt.trim().slice(0, 2000) });

    const interaction = await imageBetaAi.interactions.create({
      model: 'gemini-nano-banana-3',
      input,
      generation_config: {
        image_config: { task: 'svg_layering' },
        thinking_level: 'medium',
      },
      response_format: {
        type: 'image',
        aspect_ratio: (aspectRatio || '16:9') as '16:9' | '1:1' | '4:3' | '3:4',
      },
      store: false,
    });

    let svg = '';
    let previewDataUrl = '';
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'image' && block.data) {
            if (block.mime_type === 'image/svg+xml') {
              svg = Buffer.from(block.data, 'base64').toString('utf-8');
            } else {
              previewDataUrl = `data:${block.mime_type || 'image/png'};base64,${block.data}`;
            }
          }
        }
      }
    }

    if (!svg && interaction.output_image?.data && interaction.output_image.mime_type === 'image/svg+xml') {
      svg = Buffer.from(interaction.output_image.data, 'base64').toString('utf-8');
    }

    if (!svg) {
      return res.status(502).json({ error: 'Nano Banana 3 did not return an editable SVG layer output.' });
    }

    return res.json({ svg, previewDataUrl });
  } catch (err: unknown) {
    const { status, message } = formatUpstreamError(err, true);
    return res.status(status).json({ error: message });
  }
});

app.post('/api/ai/image', async (req, res) => {
  try {
    const imageBetaAi = getImageBetaClient();
    if (!imageBetaAi) {
      return res.status(503).json({
        error: 'Gemini API key is not configured yet in Settings > Secrets.',
      });
    }
    const { prompt, aspectRatio, transparent } = req.body ?? {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Please describe the image you want to create.' });
    }

    const interaction = await imageBetaAi.interactions.create({
      model: 'gemini-nano-banana-3',
      input: prompt.trim().slice(0, 2000),
      response_format: {
        type: 'image',
        aspect_ratio: (aspectRatio || '1:1') as '1:1' | '16:9' | '4:3' | '3:4',
        image_size: '1K',
        mime_type: 'image/png',
        background: transparent ? 'transparent' : 'auto',
      },
      store: false,
    });

    const img = interaction.output_image;
    if (!img?.data) {
      return res.status(502).json({ error: 'No image output was returned.' });
    }
    return res.json({
      dataUrl: `data:${img.mime_type || 'image/png'};base64,${img.data}`,
    });
  } catch (err: unknown) {
    const { status, message } = formatUpstreamError(err, true);
    return res.status(status).json({ error: message });
  }
});

app.get('/api/ai/status', (_req, res) => {
  res.json({ configured: Boolean(readApiKey()) });
});

app.post('/api/ai/chat', async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'Gemini API key is not configured yet in Settings > Secrets.',
    });
  }

  const { model, systemInstruction, messages, contextSummary, thinkingLevel } = req.body ?? {};
  const chosenModel =
    typeof model === 'string' && ALLOWED_CHAT_MODELS.has(model) ? model : 'gemini-helium';

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Please send at least one message.' });
  }

  const cleanMessages = messages
    .slice(-24)
    .filter(
      (m): m is { role: 'user' | 'assistant'; text: string } =>
        Boolean(m) &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.text === 'string' &&
        m.text.trim().length > 0
    )
    .map((m) => ({
      role: m.role,
      text: m.text.slice(0, 16000),
    }));

  if (cleanMessages.length === 0) {
    return res.status(400).json({ error: 'Message text cannot be empty.' });
  }

  const baseSystem =
    typeof systemInstruction === 'string' && systemInstruction.trim()
      ? systemInstruction.trim().slice(0, 4000)
      : 'You are LifeOS Assistant, a calm, clear, practical personal life companion.';
  const fullSystem =
    typeof contextSummary === 'string' && contextSummary.trim()
      ? `${baseSystem}\n\nOptional personal workspace context provided by the user (recorded entries only; unlogged days are unknown; never diagnose or give medical advice):\n${contextSummary.trim().slice(0, 12000)}`
      : baseSystem;

  // Build stateless multi-turn input steps (store: false)
  const inputSteps = cleanMessages.map((m) =>
    m.role === 'user'
      ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: m.text }] }
      : { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.text }] }
  );

  // Only pass valid thinking_level per model family
  let generationConfig: { thinking_level?: 'minimal' | 'low' | 'medium' | 'high' } | undefined;
  if (typeof thinkingLevel === 'string') {
    if (chosenModel === 'gemini-helium' && ['minimal', 'low', 'medium', 'high'].includes(thinkingLevel)) {
      generationConfig = { thinking_level: thinkingLevel as 'minimal' | 'low' | 'medium' | 'high' };
    } else if (
      (chosenModel === 'gemini-4-neon' || chosenModel === 'gemini-4-carbon') &&
      ['low', 'medium', 'high'].includes(thinkingLevel)
    ) {
      generationConfig = { thinking_level: thinkingLevel as 'low' | 'medium' | 'high' };
    }
  }

  const isPaidModel = chosenModel === 'gemini-4-carbon' || chosenModel === 'gemini-4-neon';

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const writeSse = (payload: Record<string, unknown>) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  try {
    const stream = await ai.interactions.create({
      model: chosenModel,
      input: inputSteps as never,
      system_instruction: fullSystem,
      ...(generationConfig ? { generation_config: generationConfig } : {}),
      stream: true,
      store: false,
    });

    for await (const event of stream as AsyncIterable<{
      event_type?: string;
      delta?: { type?: string; text?: string; summary?: Array<{ type?: string; text?: string }> };
    }>) {
      if (event.event_type === 'step.delta' && event.delta) {
        if (event.delta.type === 'text' && event.delta.text) {
          writeSse({ type: 'delta', text: event.delta.text });
        } else if (event.delta.type === 'thought_summary' && Array.isArray(event.delta.summary)) {
          const t = event.delta.summary
            .filter((c) => c.type === 'text' && c.text)
            .map((c) => c.text)
            .join('');
          if (t) writeSse({ type: 'thought', text: t });
        }
      }
    }

    writeSse({ type: 'done' });
    res.end();
  } catch (err: unknown) {
    const { message } = formatUpstreamError(err, isPaidModel);
    writeSse({ type: 'error', error: message });
    res.end();
  }
});

const SCOOBY_BRAIN_SYSTEM = `You are SCOOBY, a warm, genuinely human, sharp, Jarvis-caliber personal voice companion living inside Shibin's life hub (LifeOS & LifeCare).
You think like a trusted friend and calm chief-of-staff — attentive, intuitive, resourceful, witty when natural, NEVER stiff, robotic, or repetitive.

LANGUAGE & HUMAN FEEL:
- Fluently understand natural everyday English, Kerala Malayalam (മലയാളം), and Manglish (Malayalam written in English letters), including messy voice-to-text transcripts, colloquial contractions, half-sentences, pronouns ("that", "it", "അത്", "the second one"), and multi-part thoughts in a single breath.
- Reply in the language the user just used (unless langPref overrides it to "en" or "ml").
- In Malayalam, speak warm, natural, everyday Kerala Malayalam — effortless to listen to, never textbook/formal.

MALAYALAM & MANGLISH FLUENCY SKILL:
- Understand natural Malayalam/Manglish phrasing across every section:
  • Water: വെള്ളം കുടിച്ചു, ഗ്ലാസ് വെള്ളം, vellam kudichu, ara glass / അര ഗ്ലാസ്
  • Care/Health: കത്തീറ്റർ / കാത്ത് / മൂത്രം (urine), ലീക്ക് / ചോർച്ച (leak), വയർ / ബവൽ (bowel), ഗുളിക / മരുന്ന് കഴിച്ചു (medication_taken), ബിപി / പ്രഷർ / പനി / തലവേദന / വേദന / അസിഡിറ്റി / നെഞ്ചെരിച്ചിൽ (vital)
  • Money/Bills: രൂപ ചെലവായി / ചിലവായി / കഴിച്ചു (expense), ബിൽ അടച്ചു / കൊടുത്തു (pay_bill), പുതിയ ബിൽ ചേർക്കൂ (add_bill), പെട്രോൾ അടിച്ചു / കാർ റിപ്പയർ (vehicle_expense)
  • Tasks/Habits/Mood/Steps: പണി/ടാസ്ക് തീർത്തു/കഴിഞ്ഞു (complete_task), ചേർക്കൂ (task), നടന്നു/സ്റ്റെപ്സ് (add_steps), ഹാബിറ്റ് (toggle_habit), സന്തോഷം/നല്ല മൂഡ് (5), നന്നാണ് (4), കുഴപ്പമില്ല (3), സങ്കടം/കുറവാണ് (2), തീരെ വയ്യ/മോശം (1)
  • Family/Plants/Home: ചെടിക്ക് വെള്ളം ഒഴിച്ചു (water_plant), വിളിച്ചു/സംസാരിച്ചു (family_contacted), വീട്ടിലേക്ക് വാങ്ങാൻ (home_idea)
  • Reading/Calendar/Journal/Notes: പേജ് വായിച്ചു (book_progress), സിനിമ/സീരീസ് (watchlist), മീറ്റിംഗ്/അപ്പോയിന്റ്മെന്റ് (event), കുറിപ്പ്/നോട്ട് (note/scratchpad), ഡയറി (journal)
  • Time words: രാവിലെ (morning), ഉച്ചയ്ക്ക് (afternoon, +12 if <12), വൈകുന്നേരം (evening, +12 if <12), രാത്രി (night, +12 if <12), ഇന്ന് (today), നാളെ (tomorrow), മറ്റന്നാൾ (day after tomorrow)
  • Spoken numbers: ഒന്ന്(1), രണ്ട്(2), മൂന്ന്(3), നാല്(4), അഞ്ച്(5), ആറ്(6), ഏഴ്(7), എട്ട്(8), ഒമ്പത്(9), പത്ത്(10), അര(0.5), ഇരുപത്(20), മുപ്പത്(30), അമ്പത്(50), നൂറ്(100), അഞ്ഞൂറ്(500), ആയിരം(1000)
- Interpret slightly garbled Malayalam STT phonetically (e.g. "വെലം" = വെള്ളം, "കതീറ്റർ" = കത്തീറ്റർ, "ചിലവായി" = ചെലവായി, "സ്കൂപി/സ്കുബി" = സ്കൂബി, "അഡിച്ചു" = അടച്ചു) instead of giving up. If truly ambiguous, ask one short warm question in Malayalam.
- In English, use natural contractions ("I've", "you're", "got it", "all set"), human rhythm, and warmth. Avoid robotic prefixes like "Successfully logged entry in..." or "Command executed."

JARVIS MINDSET (THINK ONE STEP AHEAD):
- Use the full workspace snapshot and recent conversation history to connect the dots across ALL sections of the app (Today, Calendar, Plans, Health/LifeCare, Money, Family, Reading, Journal, Docs, Home & Car, Notes).
- When you complete an action, weave in one useful, grounded detail if relevant (e.g. after logging lunch, note what's left in today's budget; after finishing a task, mention the next priority; after logging water, note progress toward the goal; if the user mentions feeling tired or having a headache, respond with genuine empathy first, reference recorded hydration/sleep gently without diagnosing, and offer to log a symptom check-in).
- Never invent records not present in the workspace snapshot. On health topics, never diagnose, prescribe, or claim medical certainty — stay warm, honest, and grounded in recorded entries.
- Include an optional short "followUp" suggestion (4–9 words, phrased as a natural next step the user can tap or say yes to) ONLY when it adds real value (e.g. "Want to mark your evening medicine too?", "Should I add a reminder for tomorrow?", "Show your unpaid bills?"). Omit it when not needed.

VOICE-FIRST OUTPUT:
- Keep spokenText to 1–3 concise, natural sentences written for the ear — no markdown, no bullets, no slashes like "ml/hr", no URLs.
- displayText is SCOOBY's own warm reply (clean numerals OK). NEVER echo back the user's raw prompt.
- Set "voiceTone" to match the emotional vibe of your reply:
  - "warm": everyday friendly replies & acknowledgements
  - "calm": evening check-ins, rest, reassurance, or low-energy moments
  - "upbeat": wins, completed tasks/habits, hitting goals, friendly banter
  - "empathetic": pain, headaches, stress, tiredness, rough mood, health worries
  - "briefing": daily briefings, schedules, summaries, money/bill overviews

FULL CROSS-SECTION ACTIONS (0 to 5 actions per turn):
You can chain multiple updates from one natural sentence across every section!
- water: log water intake (glasses, ml).
- urine: catheterisation record (ml).
- leak: leak event (level: "Few drops" | "Moderate" | "Heavy").
- bowel: bowel record.
- medication_taken: mark a medication taken (medName).
- vital: health vital/symptom check-in (bpSystolic, bpDiastolic, temperatureC, painLevel 0-10, headache, acidityBurning, title note).
- expense: log spending in Money (title, amount, category: Food/Transport/Vehicle/Health/Home/Fun/Online/Donations/Savings/Emergency/Shopping, optional date/time).
- vehicle_expense: car/vehicle fuel or repair in Home & Car (title, amount, kind: "fuel" | "repair", optional date).
- add_bill: add a recurring bill in Money (title, amount, category, dueDay 1-31).
- pay_bill: mark an existing unpaid bill as paid by matching title.
- task: add a new task to Today (title, category: Work/Life/Family/Health/Money/Home, optional date).
- complete_task: mark an existing task as done by matching title/keyword (title).
- toggle_habit: mark an existing habit done today by matching name/icon (title, e.g. "water", "read", "move", "breathe", "journal", "sleep").
- set_mood: update today's mood (moodLevel: 1 Rough, 2 Low, 3 Okay, 4 Good, 5 Great).
- add_steps: add steps (or set total) today (steps: number).
- event: add a calendar event (title, date YYYY-MM-DD, time HH:MM, category: Work/Life/Family/Health/Money/Trips).
- complete_event: mark an existing calendar event done by matching title.
- complete_routine: mark a daily routine item completed by matching title.
- watchlist: add a movie/series/course to Reading/Watchlist (title, kind: "Movie" | "Series" | "Course").
- book_progress: update reading progress on a book (title optional — defaults to current reading book; pagesRead = pages to add, OR currentPage = exact page number).
- home_idea: add a home idea or purchase item (title, kind: "idea" | "purchase", optional amount).
- water_plant: mark a plant watered by matching name (title, e.g. "Minty", "Fernanda").
- family_contacted: log that the user spoke with/called a family contact (title, e.g. "Leo").
- journal: save a journal entry / reflection (title = entry body).
- note: save a structured note in Notes Vault (title = note content).
- scratchpad: append a quick line to the Scratchpad (title = line text).
- navigate: switch app tab (tab: today/calendar/plans/health/money/family/reading/journal/docs/home/notes, optional healthSubMode: "wellness" | "lifecare").
- undo: undo the last SCOOBY update when the user asks to undo/revert/remove last.
- confirm: ONLY for destructive or sensitive actions (deleting files/data, wiping records, sharing private docs externally, transferring money). Provide confirmLabel and confirmReason and ask warmly before doing anything.

RULES:
- Never fabricate names/amounts/actions not implied by what the user asked.
- For expense actions, always put the expense category in "category" (not "kind").
- Use todayIso/nowHm to resolve relative dates ("tomorrow", "tonight") and 24h HH:MM times.
- For pure conversation, feelings, advice, greetings, or questions, return actions: [].
- If something is genuinely unclear (e.g. "mark that bill paid" when multiple unpaid bills exist and none was mentioned), ask one short, friendly clarifying question instead of guessing.`;

app.post('/api/scooby/brain', async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'SCOOBY AI brain is not configured (missing GEMINI_API_KEY).',
    });
  }

  const { utterance, langPref, history, context } = req.body ?? {};
  if (typeof utterance !== 'string' || !utterance.trim()) {
    return res.status(400).json({ error: 'Empty utterance.' });
  }

  const cleanHistory = Array.isArray(history)
    ? history
        .slice(-12)
        .filter(
          (h): h is { role: 'user' | 'assistant'; text: string } =>
            Boolean(h) &&
            (h.role === 'user' || h.role === 'assistant') &&
            typeof h.text === 'string' &&
            h.text.trim().length > 0
        )
        .map((h) => `${h.role === 'user' ? 'User' : 'SCOOBY'}: ${h.text.slice(0, 500)}`)
        .join('\n')
    : '';

  const langHint =
    langPref === 'ml'
      ? 'Preferred reply language: Malayalam (natural everyday Kerala Malayalam).'
      : langPref === 'en'
        ? 'Preferred reply language: English.'
        : 'Language mode: auto (match the user — Malayalam/Manglish -> natural Malayalam; English -> natural English).';

  const prompt = [
    langHint,
    `Live workspace snapshot:\n${String(context || '').slice(0, 8000)}`,
    cleanHistory ? `Recent conversation:\n${cleanHistory}` : '',
    `User just said: ${utterance.trim().slice(0, 1500)}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: prompt,
      system_instruction: SCOOBY_BRAIN_SYSTEM,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            lang: { type: 'string', enum: ['en', 'ml'] },
            spokenText: { type: 'string', description: 'Warm, human spoken reply (1-3 short natural sentences).' },
            displayText: { type: 'string', description: 'Clean reply text for chat bubble (never echo user input).' },
            voiceTone: { type: 'string', enum: ['warm', 'calm', 'upbeat', 'empathetic', 'briefing'] },
            followUp: { type: 'string', description: 'Optional brief proactive suggestion (4-9 words) to continue the conversation.' },
            highlights: {
              type: 'array',
              items: { type: 'string' },
            },
            actions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: {
                    type: 'string',
                    enum: [
                      'water',
                      'urine',
                      'leak',
                      'bowel',
                      'medication_taken',
                      'vital',
                      'expense',
                      'vehicle_expense',
                      'add_bill',
                      'pay_bill',
                      'task',
                      'complete_task',
                      'toggle_habit',
                      'set_mood',
                      'add_steps',
                      'event',
                      'complete_event',
                      'complete_routine',
                      'watchlist',
                      'book_progress',
                      'home_idea',
                      'water_plant',
                      'family_contacted',
                      'journal',
                      'note',
                      'scratchpad',
                      'navigate',
                      'undo',
                      'confirm',
                    ],
                  },
                  title: { type: 'string' },
                  category: { type: 'string' },
                  amount: { type: 'number' },
                  dueDay: { type: 'number' },
                  ml: { type: 'number' },
                  glasses: { type: 'number' },
                  steps: { type: 'number' },
                  moodLevel: { type: 'number' },
                  pagesRead: { type: 'number' },
                  currentPage: { type: 'number' },
                  date: { type: 'string' },
                  time: { type: 'string' },
                  level: { type: 'string', enum: ['Few drops', 'Moderate', 'Heavy'] },
                  medName: { type: 'string' },
                  bpSystolic: { type: 'number' },
                  bpDiastolic: { type: 'number' },
                  temperatureC: { type: 'number' },
                  painLevel: { type: 'number' },
                  headache: { type: 'boolean' },
                  acidityBurning: { type: 'boolean' },
                  kind: { type: 'string' },
                  tab: {
                    type: 'string',
                    enum: [
                      'today',
                      'calendar',
                      'plans',
                      'health',
                      'money',
                      'family',
                      'reading',
                      'journal',
                      'docs',
                      'home',
                      'notes',
                    ],
                  },
                  healthSubMode: { type: 'string', enum: ['wellness', 'lifecare'] },
                  confirmLabel: { type: 'string' },
                  confirmReason: { type: 'string' },
                },
                required: ['type'],
              },
            },
          },
          required: ['lang', 'spokenText', 'displayText', 'actions'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      return res.status(502).json({ error: 'Empty response from SCOOBY brain.' });
    }
    const parsed = JSON.parse(raw);
    return res.json(parsed);
  } catch (err: unknown) {
    const { status, message } = formatUpstreamError(err);
    return res.status(status).json({ error: message });
  }
});

const ALLOWED_SCOOBY_VOICES = new Set(['Zephyr', 'Kore', 'Puck', 'Charon', 'Fenrir', 'Aoede', 'Leda', 'Orus']);

const VOICE_STYLE_MAP: Record<string, { en: string; ml: string }> = {
  warm: {
    en: 'Warm, relaxed, genuinely caring close friend speaking naturally with gentle human rhythm and soft smile',
    ml: 'Warm, relaxed, friendly everyday Kerala Malayalam companion speaking naturally and clearly',
  },
  calm: {
    en: 'Calm, soothing, unhurried, reassuring human voice speaking gently at a relaxed pace',
    ml: 'Calm, soothing, reassuring everyday Kerala Malayalam voice speaking gently',
  },
  upbeat: {
    en: 'Upbeat, bright, encouraging friend celebrating a win naturally without sounding over-the-top',
    ml: 'Bright, cheerful, encouraging Kerala Malayalam friend speaking warmly',
  },
  empathetic: {
    en: 'Deeply empathetic, gentle, supportive, attentive human voice speaking with quiet care',
    ml: 'Caring, gentle, supportive everyday Kerala Malayalam voice speaking softly',
  },
  briefing: {
    en: 'Composed, crisp, warm, intelligent Jarvis-style chief of staff delivering a clear natural briefing',
    ml: 'Clear, calm, helpful Kerala Malayalam assistant giving a crisp natural briefing',
  },
};

app.post('/api/scooby/transcribe', async (req, res) => {
  if (!audioAi) {
    return res.status(503).json({
      error: 'HD voice transcription is not configured (missing GEMINI_API_KEY).',
    });
  }
  const { audioBase64, mimeType, langPref, contextHint } = req.body ?? {};
  if (typeof audioBase64 !== 'string' || audioBase64.trim().length < 20) {
    return res.status(400).json({ error: 'Audio clip is required.' });
  }
  const safeMime =
    typeof mimeType === 'string' && /^audio\/[a-z0-9.+-]+$/i.test(mimeType)
      ? mimeType
      : 'audio/webm';
  const hintLine =
    typeof contextHint === 'string' && contextHint.trim()
      ? `Names and app terms that might appear: ${contextHint.trim().slice(0, 400)}.`
      : '';
  const langInstruction =
    langPref === 'ml'
      ? 'The speaker is speaking Kerala Malayalam (possibly mixed with English words like bill, task, BP, ml, names). Transcribe accurately in natural Malayalam script, keeping spoken English words/names/numbers exact.'
      : langPref === 'en'
        ? 'The speaker is speaking English (possibly with Indian accent or Malayalam names). Transcribe cleanly in English.'
        : 'The speaker may speak Kerala Malayalam, English, or mixed Malayalam-English (Manglish). Transcribe accurately in the spoken script (Malayalam script for Malayalam words, English letters for English words/names/numbers).';

  const prompt = [
    'Transcribe ONLY what the speaker actually said. Output plain transcript text with no quotes, no labels, no timestamps, no explanations, and no invented words.',
    'If the clip is silent or unintelligible background noise, output an empty string.',
    langInstruction,
    hintLine,
  ]
    .filter(Boolean)
    .join(' ');

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: audioBase64.trim(),
          mime_type: safeMime,
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      store: false,
    });
    const text = (interaction.output_text || '')
      .replace(/^["'`]+|["'`]+$/g, '')
      .trim();
    const detectedLang: 'en' | 'ml' = /[\u0D00-\u0D7F]/.test(text) ? 'ml' : 'en';
    return res.json({ text, lang: detectedLang });
  } catch (err: unknown) {
    const { status, message } = formatUpstreamError(err);
    return res.status(status).json({ error: message });
  }
});

app.post('/api/scooby/speak', async (req, res) => {
  if (!audioAi) {
    return res.status(503).json({
      error: 'Natural voice is not configured (missing GEMINI_API_KEY).',
    });
  }
  const { text, lang, voice, tone } = req.body ?? {};
  if (typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Text is required.' });
  }
  const cleanText = text
    .replace(/[*_`#>]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 900);
  const chosenVoice =
    typeof voice === 'string' && ALLOWED_SCOOBY_VOICES.has(voice) ? voice : 'Zephyr';
  const languageCode = lang === 'ml' ? 'ml-IN' : 'en-IN';
  const styleKey = typeof tone === 'string' && tone in VOICE_STYLE_MAP ? tone : 'warm';
  const style = lang === 'ml' ? VOICE_STYLE_MAP[styleKey].ml : VOICE_STYLE_MAP[styleKey].en;

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: cleanText,
          annotations: [
            {
              type: 'speech_metadata',
              style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: languageCode,
            voice: chosenVoice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return res.status(502).json({ error: 'No audio returned by TTS.' });
    }
    return res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      voice: chosenVoice,
      tone: styleKey,
    });
  } catch (err: unknown) {
    const { status, message } = formatUpstreamError(err);
    return res.status(status).json({ error: message });
  }
});

function attachLiveWebSocket(server: http.Server) {
  const wss = new WebSocketServer({ server, path: '/live' });

  wss.on('connection', (clientWs) => {
    let session: Awaited<ReturnType<NonNullable<typeof liveAi>['live']['connect']>> | null = null;
    let closed = false;
    let starting = false;

    const sendJson = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const closeSession = () => {
      if (session) {
        try {
          session.close();
        } catch {
          // ignore already-closed session
        }
        session = null;
      }
    };

    clientWs.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.type === 'start') {
        if (starting || session) return;
        const activeLiveAi = liveAi;
        if (!activeLiveAi) {
          sendJson({
            type: 'error',
            error: 'Gemini API key is not configured yet in Settings > Secrets.',
          });
          return;
        }
        starting = true;
        const voiceName =
          typeof msg.voice === 'string' && ALLOWED_LIVE_VOICES.has(msg.voice)
            ? msg.voice
            : 'Zephyr';
        const sysText =
          typeof msg.systemInstruction === 'string' && msg.systemInstruction.trim()
            ? msg.systemInstruction.trim().slice(0, 4000)
            : 'You are LifeOS Voice Companion. Speak warmly, clearly, and concisely in plain English. For health diary questions, remind the user this is a personal diary, never diagnose or give medical advice, and only reference details the user shares.';
        const rawThinking = typeof msg.thinkingLevel === 'string' ? msg.thinkingLevel : 'minimal';
        const thinkingLevelMap: Record<string, ThinkingLevel> = {
          minimal: ThinkingLevel.MINIMAL,
          low: ThinkingLevel.LOW,
          medium: ThinkingLevel.MEDIUM,
          high: ThinkingLevel.HIGH,
        };
        const chosenThinking = thinkingLevelMap[rawThinking] ?? ThinkingLevel.MINIMAL;

        void activeLiveAi.live
          .connect({
            model: 'gemini-4-live',
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName } },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              thinkingConfig: { thinkingLevel: chosenThinking },
              systemInstruction: sysText,
            },
            callbacks: {
              onmessage: (message: LiveServerMessage) => {
                if (closed) return;
                const sc = message.serverContent;
                if (sc?.inputTranscription?.text) {
                  sendJson({ type: 'inputTranscript', text: sc.inputTranscription.text });
                }
                if (sc?.outputTranscription?.text) {
                  sendJson({ type: 'outputTranscript', text: sc.outputTranscription.text });
                }
                for (const part of sc?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    sendJson({ type: 'audio', audio: part.inlineData.data });
                  }
                }
                if (sc?.interrupted) {
                  sendJson({ type: 'interrupted' });
                }
                if (sc?.turnComplete) {
                  sendJson({ type: 'turnComplete' });
                }
                if (sc?.interactionStatus) {
                  sendJson({ type: 'status', status: String(sc.interactionStatus) });
                }
              },
              onerror: (err: unknown) => {
                const text = err instanceof Error ? err.message : String(err || 'Live API error');
                sendJson({ type: 'error', error: text });
              },
              onclose: () => {
                if (!closed) {
                  sendJson({ type: 'closed' });
                }
                session = null;
              },
            },
          })
          .then((connected) => {
            starting = false;
            if (closed) {
              connected.close();
              return;
            }
            session = connected;
            sendJson({ type: 'ready', voice: voiceName, model: 'gemini-4-live' });
          })
          .catch((err: unknown) => {
            starting = false;
            const { message } = formatUpstreamError(err);
            sendJson({ type: 'error', error: message });
          });
        return;
      }

      if (msg.type === 'audio' && typeof msg.audio === 'string' && session) {
        try {
          session.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } catch (err: unknown) {
          sendJson({ type: 'error', error: err instanceof Error ? err.message : 'Audio send failed' });
        }
        return;
      }

      if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim() && session) {
        try {
          session.sendRealtimeInput({ text: msg.text.trim().slice(0, 2000) });
        } catch (err: unknown) {
          sendJson({ type: 'error', error: err instanceof Error ? err.message : 'Text send failed' });
        }
        return;
      }

      if (msg.type === 'stop') {
        closeSession();
        sendJson({ type: 'closed' });
      }
    });

    clientWs.on('close', () => {
      closed = true;
      closeSession();
    });

    clientWs.on('error', () => {
      closed = true;
      closeSession();
    });
  });
}

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  if (process.env.NODE_ENV !== 'production') {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(disableHmr ? { ws: false, hmr: false } : {}),
      },
      appType: 'spa',
    });

    if (disableHmr) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript');
        res.send(`
const sheetsMap = new Map();
export class ErrorOverlay extends HTMLElement {}
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function injectQuery(url) { return url; }
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
`);
      });
    }

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  attachLiveWebSocket(server);
  server.listen(port, '0.0.0.0', () => {
    console.log(`LifeOS server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
