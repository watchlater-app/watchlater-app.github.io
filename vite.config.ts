import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { SUPABASE_URL } from './src/project'

// What the finished page may load, and from where. Code that sneaks in can't run, or send anything elsewhere.
const rules = [
  "default-src 'self'",
  `connect-src ${process.env.VITE_SUPABASE_URL ?? SUPABASE_URL}`,
  "img-src 'self' data: https://image.tmdb.org https://www.themoviedb.org",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ')

export default defineConfig({
  // Relative paths, so the build works under any GitHub Pages address.
  base: './',
  plugins: [react(), {
    name: 'page-rules',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: rules }, injectTo: 'head-prepend' }],
  }],
})
