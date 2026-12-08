import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'model'], required: true },
    text: { type: String, required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const responseSchema = new mongoose.Schema(
  {
    form: { type: mongoose.Schema.Types.ObjectId, ref: 'Form', required: true, index: true },
    messages: { type: [messageSchema], default: [] },
    answers: { type: Map, of: mongoose.Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ['in_progress', 'completed'], default: 'in_progress' },
    respondentName: { type: String, default: '' },
  },
  // Concurrent saves of the same conversation fail instead of silently losing messages.
  { timestamps: true, optimisticConcurrency: true }
);

export const Response = mongoose.model('Response', responseSchema);
