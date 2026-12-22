import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Option 2 runs beside option 1: its own ports so both can be open at once.
const API = process.env.VITE_API_PROXY || 'http://127.0.0.1:8010';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5175,
    proxy: {
      '/api': API,
      '/media': API,
    },
  },
  build: {
    // The robot's per-frame tracking data is a large lazy chunk by design.
    chunkSizeWarningLimit: 900,
  },
});
