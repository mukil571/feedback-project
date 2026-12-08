import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { customAlphabet } from 'nanoid';
import { Form, FIELD_TYPES } from '../models/Form.js';
import { Response } from '../models/Response.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { parseInstructions, summarizeResponses } from '../services/gemini.js';
import { answersObject } from '../services/chatEngine.js';

const router = Router();
router.use(requireAuth);

const makeSlug = customAlphabet('abcdefghijkmnpqrstuvwxyz23456789', 10);

const fieldSchema = z.object({
  key: z.string().trim().min(1).max(60).regex(/^[a-z0-9_]+$/, 'Field keys may only use a-z, 0-9 and _'),
  label: z.string().trim().min(1, 'Every field needs a label').max(300),
  type: z.enum(FIELD_TYPES).default('text'),
  options: z.array(z.string().trim().min(1).max(100)).max(20).optional().default([]),
  min: z.number().optional(),
  max: z.number().optional(),
  required: z.boolean().default(true),
});

const formSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().trim().max(1000).optional().default(''),
  instructions: z.string().max(5000).optional().default(''),
  tone: z.string().trim().max(50).optional().default('friendly'),
  isActive: z.boolean().optional(),
  fields: z
    .array(fieldSchema)
    .min(1, 'Add at least one thing to collect')
    .max(30)
    .refine((fs) => new Set(fs.map((f) => f.key)).size === fs.length, 'Field keys must be unique'),
});

const parseSchema = z.object({
  instructions: z.string().trim().min(3, 'Describe what you want to collect').max(5000),
});

async function findOwnedForm(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Form not found');
  const form = await Form.findOne({ _id: req.params.id, owner: req.adminId });
  if (!form) throw new HttpError(404, 'Form not found');
  return form;
}

function normalizeFields(fields) {
  return fields.map((f) => {
    const out = { ...f };
    if (f.type === 'rating') {
      out.min = f.min ?? 1;
      out.max = f.max ?? 5;
      if (out.min >= out.max) throw new HttpError(400, `Rating "${f.label}" needs min below max`);
    }
    if (f.type !== 'choice') out.options = [];
    else if (!f.options?.length) throw new HttpError(400, `Choice "${f.label}" needs at least one option`);
    return out;
  });
}

// Turn plain-text instructions into a draft list of fields (not saved).
router.post('/parse', async (req, res) => {
  const { instructions } = parseSchema.parse(req.body);
  const draft = await parseInstructions(instructions);
  const used = new Set();
  const fields = (draft.fields || []).map((f, i) => {
    let key = String(f.key || `field_${i + 1}`).toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || `field_${i + 1}`;
    while (used.has(key)) key = `${key}_${i + 1}`;
    used.add(key);
    return {
      key,
      label: String(f.label || key),
      type: FIELD_TYPES.includes(f.type) ? f.type : 'text',
      options: Array.isArray(f.options) ? f.options.map(String) : [],
      ...(f.type === 'rating' ? { min: f.min ?? 1, max: f.max ?? 5 } : {}),
      required: f.required !== false,
    };
  });
  res.json({ title: draft.title || '', description: draft.description || '', fields });
});

router.get('/', async (req, res) => {
  const forms = await Form.find({ owner: req.adminId }).sort({ createdAt: -1 }).lean();
  const counts = await Response.aggregate([
    { $match: { form: { $in: forms.map((f) => f._id) } } },
    { $group: { _id: { form: '$form', status: '$status' }, n: { $sum: 1 } } },
  ]);
  const byForm = {};
  for (const c of counts) {
    const k = String(c._id.form);
    byForm[k] ??= { total: 0, completed: 0, inProgress: 0 };
    byForm[k].total += c.n;
    if (c._id.status === 'completed') byForm[k].completed += c.n;
    else byForm[k].inProgress += c.n;
  }
  res.json({
    forms: forms.map((f) => ({ ...f, stats: byForm[String(f._id)] || { total: 0, completed: 0, inProgress: 0 } })),
  });
});

router.post('/', async (req, res) => {
  const data = formSchema.parse(req.body);
  const form = await Form.create({ ...data, fields: normalizeFields(data.fields), owner: req.adminId, slug: makeSlug() });
  res.status(201).json({ form });
});

router.get('/:id', async (req, res) => {
  const form = await findOwnedForm(req);
  res.json({ form });
});

router.patch('/:id', async (req, res) => {
  const form = await findOwnedForm(req);
  const data = formSchema.partial().parse(req.body);
  if (data.fields) data.fields = normalizeFields(data.fields);
  form.set(data);
  await form.save();
  res.json({ form });
});

router.delete('/:id', async (req, res) => {
  const form = await findOwnedForm(req);
  await Response.deleteMany({ form: form._id });
  await form.deleteOne();
  res.json({ ok: true });
});

router.get('/:id/responses', async (req, res) => {
  const form = await findOwnedForm(req);
  const responses = await Response.find({ form: form._id }).sort({ createdAt: -1 }).lean();
  res.json({ responses });
});

router.delete('/:id/responses/:responseId', async (req, res) => {
  const form = await findOwnedForm(req);
  if (!mongoose.isValidObjectId(req.params.responseId)) throw new HttpError(404, 'Response not found');
  const out = await Response.deleteOne({ _id: req.params.responseId, form: form._id });
  if (!out.deletedCount) throw new HttpError(404, 'Response not found');
  res.json({ ok: true });
});

function csvCell(v) {
  if (v === undefined || v === null) return '';
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // guard against spreadsheet formula injection
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

router.get('/:id/export.csv', async (req, res) => {
  const form = await findOwnedForm(req);
  const responses = await Response.find({ form: form._id }).sort({ createdAt: 1 }).lean();
  const header = ['submitted_at', 'status', ...form.fields.map((f) => f.label)];
  const lines = [header.map(csvCell).join(',')];
  for (const r of responses) {
    const a = r.answers || {};
    lines.push([r.updatedAt?.toISOString(), r.status, ...form.fields.map((f) => a[f.key])].map(csvCell).join(','));
  }
  const filename = `${form.title.replace(/[^a-z0-9]+/gi, '_').slice(0, 50) || 'responses'}.csv`;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send('﻿' + lines.join('\n'));
});

router.post('/:id/summary', async (req, res) => {
  const form = await findOwnedForm(req);
  const responses = await Response.find({ form: form._id, status: 'completed' }).sort({ createdAt: -1 }).limit(200);
  if (!responses.length) throw new HttpError(400, 'No completed responses to summarise yet');
  const rows = responses.map((r) => answersObject(r));
  const summary = await summarizeResponses({ form, rows });
  res.json({ summary, basedOn: rows.length });
});

export default router;
