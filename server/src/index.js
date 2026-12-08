import mongoose from 'mongoose';
import { config } from './config.js';
import { createApp } from './app.js';

async function main() {
  await mongoose.connect(config.mongoUri);
  console.log('Connected to MongoDB');
  if (config.geminiMock) console.warn('GEMINI_API_KEY not set (or GEMINI_MOCK=true): using the mock AI.');
  createApp().listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`));
}

main().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
