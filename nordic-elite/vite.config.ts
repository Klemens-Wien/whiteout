import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { packModel } from './tools/packModel.ts'

/** Packs the copied models as JSON so that every static host serves them (src/render/gltf.ts reads them) and the athletes stay small. */
const packModels = (): Plugin => ({ name: 'pack-models', apply: 'build', closeBundle() { const d = 'dist/assets/models/'; for (const f of readdirSync(d)) if (f.endsWith('.glb')) { writeFileSync(`${d}${f}.json`, JSON.stringify(packModel(readFileSync(d + f)))); unlinkSync(d + f) } } })

export default defineConfig({
  base: './',
  plugins: [react(), packModels()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1800, assetsInlineLimit: 0 },
  server: { port: 5190, strictPort: true },
  preview: { port: 5191, strictPort: true },
})
