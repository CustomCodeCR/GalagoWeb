import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
test('Courier password change instructions are localized and do not refer to ERP', () => {
  for (const locale of ['es', 'en']) {
    const copy = JSON.parse(read('src/core/i18n/' + locale + '.json')).auth.temporaryPassword
    assert.match(copy.subtitle, /DHOLE COURIER/)
    assert.doesNotMatch(copy.subtitle, /DHOLE ERP/)
    assert.equal(copy.steps.length, 3)
    assert.match(copy.steps[2], /DHOLE COURIER/)
  }
  const form = read('src/views/ChangeTemporaryPasswordView.vue')
  for (let index = 0; index < 3; index++) assert.ok(form.includes('auth.temporaryPassword.steps[' + index + ']'))
  assert.match(form, /AuthService\.changeOwnPassword/)
  assert.match(form, /authStore\.logout\(\)/)
  assert.match(read('src/core/router/index.ts'), /auth\.mustChangePassword/)
})
