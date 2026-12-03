import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { normalizeWebBuild, requiresWebUpdate, webBuildKey } from '../src/core/version/webBuildUpdate.ts'
const installed = { version: '0.2.0', commit: '111111111111' }
test('new releases and rebuilt releases are detected', () => {
  assert.equal(requiresWebUpdate(installed, { version: '0.2.1', commit: '222222222222' }), true)
  assert.equal(requiresWebUpdate(installed, { version: '0.2.0', commit: '222222222222' }), true)
  assert.equal(requiresWebUpdate(installed, installed), false)
  assert.equal(requiresWebUpdate(installed, { version: '0.2.0' }), false)
})
test('rollback is recognized as a different deployed build; invalid manifests do not trigger', () => {
  assert.equal(requiresWebUpdate(installed, { version: '0.1.3' }), true)
  for (const value of [null, '<html>', {}, { version: 'latest' }]) {
    assert.equal(normalizeWebBuild(value), null)
    assert.equal(requiresWebUpdate(installed, value), false)
  }
})
test('dismissal key identifies each build and the same build has a stable key', () => {
  assert.equal(webBuildKey(installed), webBuildKey({...installed}))
  assert.notEqual(webBuildKey(installed), webBuildKey({...installed, commit: '222222222222'}))
})
test('the update dialog is globally mounted for authenticated users and reconciles on reconnect', () => {
  const app = readFileSync('src/App.vue', 'utf8')
  const dialog = readFileSync('src/shared/components/containers/DholeVersionUpdateDialog.vue', 'utf8')
  assert.match(app, /<DholeVersionUpdateDialog v-if="auth.isAuthenticated/)
  assert.match(dialog, /dhole:notification:realtime-connected/)
  assert.match(dialog, /dhole:notification:received/)
  assert.match(dialog, /60_000/)
  assert.match(dialog, /dismissedKey/)
  assert.match(dialog, /cache: 'no-store'/)
})
