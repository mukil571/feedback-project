import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: { GEMINI_MOCK: 'true', JWT_SECRET: 'test-secret', PUBLIC_RATE_LIMIT: '1000', AUTH_RATE_LIMIT: '1000' },
    hookTimeout: 120000,
    testTimeout: 30000,
    fileParallelism: false,
  },
});
