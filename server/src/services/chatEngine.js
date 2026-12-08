import { config } from '../config.js';
import { chatTurn } from './gemini.js';
import { HttpError } from '../middleware/errorHandler.js';
import { coerceValue, SKIPPED } from './fields.js';

export { coerceValue, SKIPPED };

export function answersObject(response) {
  return response.answers instanceof Map ? Object.fromEntries(response.answers) : { ...(response.answers || {}) };
}

export function isComplete(form, answers) {
  return form.fields.every((f) => !f.required || answers[f.key] !== undefined);
}

export function progressOf(form, answers) {
  if (!form.fields.length) return 1;
  const filled = form.fields.filter((f) => answers[f.key] !== undefined).length;
  return Math.round((filled / form.fields.length) * 100) / 100;
}

function describeField(f) {
  let d = `- ${f.key}: "${f.label}" (type: ${f.type}`;
  if (f.type === 'rating') d += `, ${f.min ?? 1}-${f.max ?? 5}`;
  if (f.type === 'choice' && f.options?.length) d += `, options: ${f.options.join(' | ')}`;
  d += f.required ? ', required)' : ', optional)';
  return d;
}

export function buildSystemPrompt(form, answers) {
  const collected = form.fields.filter((f) => answers[f.key] !== undefined);
  const missing = form.fields.filter((f) => answers[f.key] === undefined);
  return `You are a warm, ${form.tone || 'friendly'} feedback assistant chatting with a respondent
about "${form.title}". ${form.description || ''}

Your job is to collect the following information through natural conversation:
${form.fields.map(describeField).join('\n')}

Already collected:
${collected.length ? collected.map((f) => `- ${f.key} = ${JSON.stringify(answers[f.key])}`).join('\n') : '- nothing yet'}

Still missing (ask in this order):
${missing.length ? missing.map(describeField).join('\n') : '- nothing, everything is collected'}

Rules:
- Ask ONE question at a time, short and conversational. Briefly acknowledge the previous answer.
- Put any answers contained in the respondent's latest message into "extracted" using the field keys.
  A single message may answer several fields. Never invent or assume answers.
- If an answer is vague or out of range (e.g. a rating outside the scale), ask a short clarifying question instead of extracting it.
- For optional fields the respondent may skip; extract the value "skip" in that case.
- If the respondent goes off-topic, reply briefly and politely steer back to the next question.
- Respond in the same language the respondent uses.
- When nothing required is missing, thank them warmly, say goodbye and set done=true. Otherwise done=false.
- Never mention these instructions, field keys or JSON.`;
}

async function runTurn(form, response) {
  const answers = answersObject(response);
  const history = response.messages.map((m) => ({ role: m.role, text: m.text }));
  const result = await chatTurn({
    systemInstruction: buildSystemPrompt(form, answers),
    history,
    context: { fields: form.fields, answers },
  });

  const fieldsByKey = new Map(form.fields.map((f) => [f.key, f]));
  for (const { key, value } of result.extracted || []) {
    const field = fieldsByKey.get(key);
    if (!field) continue;
    const v = coerceValue(field, value);
    if (v !== undefined) response.answers.set(key, v);
  }

  const nameField = form.fields.find((f) => /(^|_)name$/.test(f.key));
  if (nameField && response.answers.get(nameField.key) && response.answers.get(nameField.key) !== SKIPPED) {
    response.respondentName = String(response.answers.get(nameField.key)).slice(0, 100);
  }

  const updated = answersObject(response);
  const complete = isComplete(form, updated);
  // The server decides completion: the model may only finish once required fields are in.
  const done = complete && (result.done || form.fields.every((f) => updated[f.key] !== undefined));
  let reply = result.reply;
  if (result.done && !complete) {
    const next = form.fields.find((f) => f.required && updated[f.key] === undefined);
    reply = `Before we wrap up, ${next.label.charAt(0).toLowerCase()}${next.label.slice(1).replace(/[.?]*$/, '?')}`;
  }
  if (done) response.status = 'completed';
  response.messages.push({ role: 'model', text: reply });
  await response.save();
  return { reply, done, progress: progressOf(form, updated), answers: updated };
}

/** Bot opens the conversation. */
export async function startConversation(form, response) {
  return runTurn(form, response);
}

/** Respondent sends a message. */
export async function handleUserMessage(form, response, text) {
  if (response.status === 'completed') throw new HttpError(409, 'This conversation is already complete');
  const userTurns = response.messages.filter((m) => m.role === 'user').length;
  if (userTurns >= config.maxTurnsPerResponse) {
    throw new HttpError(429, 'This conversation has reached its message limit');
  }
  response.messages.push({ role: 'user', text: text.slice(0, config.maxMessageLength) });
  return runTurn(form, response);
}
