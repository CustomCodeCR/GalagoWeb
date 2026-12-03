import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
const version: string = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({ plugins: [vue(), tailwindcss(), { name: 'courier-version-title', transformIndexHtml(html) { return html.replaceAll('__COURIER_VERSION__', version) } }], resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } } })
