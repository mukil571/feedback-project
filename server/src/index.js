import mongoose from 'mongoose';
import { config } from './config.js';
import { createApp } from './app.js';

async function main() {
  let uri = config.mongoUri;
  if (uri === 'memory') {
    // Throwaway database for quick local trials (data is lost on restart).
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    uri = mongod.getUri('feedback');
    console.warn('Using an in-memory MongoDB: data will be lost when the server stops.');
  }
  await mongoose.connect(uri);
  console.log('Connected to MongoDB');
  if (config.geminiMock) console.warn('GEMINI_API_KEY not set (or GEMINI_MOCK=true): using the mock AI.');
  createApp().listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`));
}

main().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
