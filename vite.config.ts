import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative paths, so the build works under any GitHub Pages address.
export default defineConfig({ base: './', plugins: [react()] })
