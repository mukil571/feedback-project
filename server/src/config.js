import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/feedback',
  jwtSecret: process.env.JWT_SECRET || 'dev-insecure-secret-change-me',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  // When true (or when no API key is set) a deterministic stub replaces Gemini.
  geminiMock: process.env.GEMINI_MOCK === 'true' || !process.env.GEMINI_API_KEY,
  isProd: process.env.NODE_ENV === 'production',
  // Secure cookies need HTTPS. Defaults to on in production; set COOKIE_SECURE=false for plain http.
  cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : process.env.NODE_ENV === 'production',
  maxTurnsPerResponse: Number(process.env.MAX_TURNS) || 40,
  maxMessageLength: 2000,
};

if (config.isProd && config.jwtSecret === 'dev-insecure-secret-change-me') {
  throw new Error('JWT_SECRET must be set in production');
}
