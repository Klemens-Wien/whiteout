import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1800, assetsInlineLimit: 0 },
  server: { port: 5190, strictPort: true },
  preview: { port: 5191, strictPort: true },
})
