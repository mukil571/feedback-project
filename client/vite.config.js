import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: true, // allow phones on the same Wi-Fi to open QR links
    proxy: { '/api': 'http://localhost:5000' },
  },
});
