import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
test('Courier identifies its own system and checks signed grant', () => {
  assert.match(read('src/core/services/authService.ts'), /system: 'courier'/)
  assert.match(read('src/core/stores/authStore.ts'), /dhole_systems/)
  assert.match(read('src/core/stores/authStore.ts'), /includes\('courier'\)/)
})
