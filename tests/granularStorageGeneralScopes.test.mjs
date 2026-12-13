import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const client = readFileSync(new URL('../src/core/services/storageService.ts', import.meta.url), 'utf8')
test('general storage actions are independently guarded', () => {
  assert.match(client, /create: 'dhole\.storage\.files\.create'/)
  assert.match(client, /download: 'dhole\.storage\.files\.download'/)
  assert.match(client, /assertStorageScope\(GENERAL_STORAGE_SCOPES\.create, 'POST'/)
  assert.match(client, /assertStorageScope\(GENERAL_STORAGE_SCOPES\.download, 'GET'/)
})
