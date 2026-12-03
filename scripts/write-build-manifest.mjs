import { readFileSync, writeFileSync } from 'node:fs'
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const commit = String(process.env.VITE_BUILD_SHA || '').trim().slice(0, 12) || null
writeFileSync(new URL('../dist/version.json', import.meta.url), JSON.stringify({ version, commit }, null, 2) + '\n')
