// All calls to Google Gemini live here so the rest of the app (and tests) can
// treat AI as a plain async function. When GEMINI_MOCK=true or no API key is
// configured, a deterministic stub is used so the app still works end to end.
import { GoogleGenAI } from '@google/genai';
import { config } from '../config.js';
import { coerceValue } from './fields.js';

let client;
function getClient() {
  if (!client) client = new GoogleGenAI({ apiKey: config.geminiApiKey, apiVersion: 'v1beta' });
  return client;
}

async function generateJson({ systemInstruction, contents, schema, temperature = 0.4 }) {
  let res;
  try {
    res = await getClient().models.generateContent({
      model: config.geminiModel,
      contents,
      config: {
        systemInstruction,
        temperature,
        responseMimeType: 'application/json',
        responseJsonSchema: schema,
      },
    });
  } catch (err) {
    console.error('Gemini request failed:', err?.status || '', err?.message);
    const status = Number(err?.status);
    const message = status === 429
      ? 'The AI is busy right now, please try again in a moment'
      : 'The AI service is unavailable right now, please try again';
    throw Object.assign(new Error(message), { status: status === 429 ? 429 : 502 });
  }
  const text = res.text || '{}';
  try {
    return JSON.parse(text);
  } catch {
    throw Object.assign(new Error('AI returned an invalid response'), { status: 502 });
  }
}

// ---------------------------------------------------------------- parse form
const FIELD_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'A short title for the feedback form' },
    description: { type: 'string', description: 'One sentence shown to respondents' },
    fields: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string', description: 'snake_case identifier, unique' },
          label: { type: 'string', description: 'What is being collected, as a short question' },
          type: { type: 'string', enum: ['text', 'rating', 'choice', 'yesno', 'number'] },
          options: { type: 'array', items: { type: 'string' } },
          min: { type: 'number' },
          max: { type: 'number' },
          required: { type: 'boolean' },
        },
        required: ['key', 'label', 'type', 'required'],
      },
    },
  },
  required: ['title', 'description', 'fields'],
};

const PARSE_SYSTEM = `You turn an admin's plain-language description of the feedback they want
into a structured list of fields a chatbot will collect from respondents.
- One field per distinct piece of information. Keep the admin's order.
- type "rating" for scales (set min/max, default 1-5), "yesno" for yes/no, "choice" when
  the admin lists options (fill options), "number" for numeric answers, else "text".
- required is true unless the admin says optional.
- keys are unique snake_case. Labels are concise questions.`;

export async function parseInstructions(instructions) {
  if (config.geminiMock) return mockParse(instructions);
  return generateJson({
    systemInstruction: PARSE_SYSTEM,
    contents: [{ role: 'user', parts: [{ text: instructions }] }],
    schema: FIELD_SCHEMA,
    temperature: 0.2,
  });
}

// ---------------------------------------------------------------- chat turn
const TURN_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string', description: 'The next chat message to show the respondent' },
    extracted: {
      type: 'array',
      description: 'Answers found in the respondent\'s latest message',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          value: { type: 'string', description: 'The answer, as text (numbers as digits, yes/no as "yes"/"no")' },
        },
        required: ['key', 'value'],
      },
    },
    done: { type: 'boolean', description: 'True when everything required has been collected and you said goodbye' },
  },
  required: ['reply', 'extracted', 'done'],
};

/**
 * @param {object} p
 * @param {string} p.systemInstruction  prompt built by chatEngine
 * @param {{role:'user'|'model', text:string}[]} p.history
 * @param {object} p.context  { fields, answers } used by the mock
 */
export async function chatTurn({ systemInstruction, history, context }) {
  if (config.geminiMock) return mockChatTurn(history, context);
  const contents = [
    { role: 'user', parts: [{ text: '[The respondent opened the chat link.]' }] },
    ...history.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
  ];
  // Gemini expects the last turn to be from the user.
  if (history.length && history[history.length - 1].role === 'model') {
    contents.push({ role: 'user', parts: [{ text: '[continue]' }] });
  }
  const out = await generateJson({ systemInstruction, contents, schema: TURN_SCHEMA, temperature: 0.6 });
  return {
    reply: String(out.reply || '').trim() || 'Sorry, could you say that again?',
    extracted: Array.isArray(out.extracted) ? out.extracted : [],
    done: Boolean(out.done),
  };
}

// ---------------------------------------------------------------- summary
const SUMMARY_SCHEMA = {
  type: 'object',
  properties: {
    overview: { type: 'string' },
    sentiment: { type: 'string', enum: ['positive', 'mixed', 'negative', 'neutral'] },
    themes: { type: 'array', items: { type: 'string' } },
    suggestions: { type: 'array', items: { type: 'string' } },
  },
  required: ['overview', 'sentiment', 'themes', 'suggestions'],
};

export async function summarizeResponses({ form, rows }) {
  if (config.geminiMock) {
    return {
      overview: `${rows.length} response(s) collected for "${form.title}". (Mock summary: set GEMINI_API_KEY for real AI insights.)`,
      sentiment: 'neutral',
      themes: form.fields.map((f) => f.label).slice(0, 3),
      suggestions: [],
    };
  }
  const text = JSON.stringify({
    form: form.title,
    fields: form.fields.map((f) => ({ key: f.key, label: f.label })),
    responses: rows,
  });
  return generateJson({
    systemInstruction:
      'You analyse feedback survey results. Summarise the overall picture, the overall sentiment, the recurring themes and concrete improvement suggestions. Be specific and concise; base everything only on the data.',
    contents: [{ role: 'user', parts: [{ text }] }],
    schema: SUMMARY_SCHEMA,
    temperature: 0.3,
  });
}

// ---------------------------------------------------------------- mock mode
function slugify(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'field';
}

export function mockParse(instructions) {
  const parts = instructions
    .split(/\n|;|,(?![^()]*\))/)
    .map((s) => s.replace(/^\s*(\d+[.)]|[-*•])\s*/, '').trim())
    .filter((s) => s.length > 2);
  const used = new Set();
  const fields = parts.map((p) => {
    const lower = p.toLowerCase();
    let key = slugify(p.replace(/^(ask|collect|get)\s+(for\s+)?(their|the)?\s*/i, ''));
    while (used.has(key)) key += '_2';
    used.add(key);
    const field = { key, label: p.charAt(0).toUpperCase() + p.slice(1), type: 'text', required: !/optional/.test(lower) };
    if (/rate|rating|scale|score|out of/.test(lower)) {
      const m = lower.match(/(\d+)\s*(?:-|to)\s*(\d+)/);
      Object.assign(field, { type: 'rating', min: m ? +m[1] : 1, max: m ? +m[2] : 5 });
    } else if (/recommend|yes\/no|yes or no|would they|did they|do they/.test(lower)) {
      field.type = 'yesno';
    } else if (/\bage\b|how many|number of/.test(lower)) {
      field.type = 'number';
    }
    return field;
  });
  return { title: 'Feedback', description: 'We would love to hear your thoughts.', fields };
}

function questionFor(field) {
  const base = field.label.replace(/[.?]*$/, '');
  if (field.type === 'rating') return `${base}? (${field.min ?? 1}-${field.max ?? 5})`;
  if (field.type === 'yesno') return `${base}? (yes/no)`;
  if (field.type === 'choice' && field.options?.length) return `${base}? Options: ${field.options.join(', ')}`;
  return `${base}?`;
}

function mockChatTurn(history, { fields, answers }) {
  const missing = fields.filter((f) => answers[f.key] === undefined);
  const last = history[history.length - 1];
  const extracted = [];
  let remaining = missing;
  let retry = false;
  if (last?.role === 'user' && missing.length) {
    if (coerceValue(missing[0], last.text) !== undefined) {
      extracted.push({ key: missing[0].key, value: last.text.trim() });
      remaining = missing.slice(1);
    } else {
      retry = true;
    }
  }
  if (!remaining.length) {
    return { reply: 'Thank you so much for your feedback! You can close this page now.', extracted, done: true };
  }
  const greeting = history.length === 0
    ? 'Hi there! Thanks for taking a moment to share your feedback. '
    : retry ? "Sorry, I didn't quite catch that. " : 'Got it, thanks! ';
  return { reply: greeting + questionFor(remaining[0]), extracted, done: false };
}
