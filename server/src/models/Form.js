import mongoose from 'mongoose';

export const FIELD_TYPES = ['text', 'rating', 'choice', 'yesno', 'number'];

const fieldSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    type: { type: String, enum: FIELD_TYPES, default: 'text' },
    options: { type: [String], default: [] },
    min: { type: Number },
    max: { type: Number },
    required: { type: Boolean, default: true },
  },
  { _id: false }
);

const formSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    instructions: { type: String, default: '' },
    fields: { type: [fieldSchema], default: [] },
    tone: { type: String, default: 'friendly' },
    slug: { type: String, required: true, unique: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Form = mongoose.model('Form', formSchema);
