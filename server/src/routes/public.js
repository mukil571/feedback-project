import { Router } from 'express';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { Form } from '../models/Form.js';
import { Response } from '../models/Response.js';
import { HttpError } from '../middleware/errorHandler.js';
import { config } from '../config.js';
import { answersObject, handleUserMessage, progressOf, startConversation } from '../services/chatEngine.js';

const router = Router();

const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: Number(process.env.PUBLIC_RATE_LIMIT) || 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many messages, please slow down a little' },
});

const messageSchema = z.object({
  text: z.string().trim().min(1, 'Message is empty').max(config.maxMessageLength, 'Message is too long'),
});

async function activeForm(slug) {
  const form = await Form.findOne({ slug });
  if (!form) throw new HttpError(404, 'This feedback link does not exist');
  if (!form.isActive) throw new HttpError(410, 'This feedback form is no longer accepting responses');
  return form;
}

function publicView(form) {
  return { title: form.title, description: form.description, slug: form.slug, fieldCount: form.fields.length };
}

router.get('/forms/:slug', async (req, res) => {
  const form = await activeForm(req.params.slug);
  res.json({ form: publicView(form) });
});

router.post('/forms/:slug/start', limiter, async (req, res) => {
  const form = await activeForm(req.params.slug);
  const response = await Response.create({ form: form._id });
  try {
    const turn = await startConversation(form, response);
    res.status(201).json({ responseId: response._id, reply: turn.reply, done: turn.done, progress: turn.progress });
  } catch (err) {
    await Response.deleteOne({ _id: response._id });
    throw err;
  }
});

async function loadConversation(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Conversation not found');
  const response = await Response.findById(req.params.id);
  if (!response) throw new HttpError(404, 'Conversation not found');
  const form = await Form.findById(response.form);
  if (!form || form.slug !== req.params.slug) throw new HttpError(404, 'Conversation not found');
  return { form, response };
}

// Resume a conversation after a page refresh.
router.get('/forms/:slug/responses/:id', async (req, res) => {
  const { form, response } = await loadConversation(req);
  res.json({
    messages: response.messages.map((m) => ({ role: m.role, text: m.text })),
    done: response.status === 'completed',
    progress: progressOf(form, answersObject(response)),
  });
});

router.post('/forms/:slug/responses/:id/messages', limiter, async (req, res) => {
  const { text } = messageSchema.parse(req.body);
  const { form, response } = await loadConversation(req);
  if (!form.isActive) throw new HttpError(410, 'This feedback form is no longer accepting responses');
  const turn = await handleUserMessage(form, response, text);
  res.json({ reply: turn.reply, done: turn.done, progress: turn.progress });
});

export default router;
