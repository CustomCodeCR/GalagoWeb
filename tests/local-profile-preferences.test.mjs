import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { rememberPendingProfile, readPendingProfile, acknowledgePendingProfile, mergeLocalPreferences, emptyLocalProfile, rememberDeviceAppearance, readDeviceAppearance } from '../src/core/utils/localProfilePreferences.ts'
const data = new Map()
globalThis.localStorage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
test('pending preferences survive reload and session renewal; isolate users and preserve newer edits', () => {
  data.clear()
  rememberPendingProfile('alice:s1','theme',{ primaryColor:'#00875a', mode:'dark' })
  rememberPendingProfile('alice:s1','theme',{ primaryColor:'#2563eb' })
  acknowledgePendingProfile('alice:s1','theme',{ primaryColor:'#00875a', mode:'dark' })
  assert.deepEqual(readPendingProfile('alice:s2'), {theme:{primaryColor:'#2563eb'}})
  assert.deepEqual(readPendingProfile('bob:s1'), {})
  const base = emptyLocalProfile()
  assert.equal(mergeLocalPreferences(base.preferences,readPendingProfile('alice:s2')).theme.primaryColor,'#2563eb')
  acknowledgePendingProfile('alice:s2','theme',{primaryColor:'#2563eb'})
  assert.deepEqual(readPendingProfile('alice:s3'),{})
})
test('all seven preference sections persist; login remembers only appearance and language', () => {
  data.clear()
  for (const section of ['theme','avatar','mascot','background','locale','shortcuts','workspace']) rememberPendingProfile('alice:s1',section,{value:section})
  assert.equal(Object.keys(readPendingProfile('alice:s2')).length,7)
  rememberDeviceAppearance({theme:{primaryColor:'#00875a',mode:'dark',textColors:{dark:'#ffffff'},secret:'no'},locale:{locale:'en'},avatar:{photo:'private'},mascot:{name:'private'},background:{fileName:'private'}})
  rememberDeviceAppearance({theme:{liquidBlur:32}})
  assert.deepEqual(readDeviceAppearance(),{theme:{primaryColor:'#00875a',mode:'dark',textColors:{dark:'#ffffff'},liquidBlur:32},locale:{locale:'en'}})
  assert.ok(!JSON.stringify(readDeviceAppearance()).includes('private'))
})
test('save path journals before network; startup restores cached data and keeps fixed favicon', () => {
  const read = p => readFileSync(p,'utf8')
  const service = read('src/core/services/userProfileService.ts')
  assert.match(service,/rememberPendingProfile\(identity, section, copy\)[\s\S]*?cacheLocalProfilePatch\(identity, section, copy\)[\s\S]*?schedule\(200\)/)
  assert.match(service,/await writeSection\(section, patch\)[\s\S]*?acknowledgePendingProfile\(identity, section, patch\)/)
  assert.match(read('src/main.ts'),/cachedProfileWithPending\(identity\)/)
  assert.match(read('src/core/composables/useUserProfileSync.ts'),/readDeviceAppearance\(\)/)
  assert.match(read('src/core/utils/clientBackgroundStorage.ts'),/transaction.oncomplete/)
  assert.match(read('public/dhole-courier-cart.svg'),/fill="#A90E19"/)
})

test('successful image writes store binary data with provisional version, then reconcile server revision', () => {
  const read = p => readFileSync(p,'utf8')
  const service = read('src/core/services/userProfileService.ts')
  assert.match(service,/await request\('\/images\/' \+ kind, 'PUT', blob, blob.type\)[\s\S]*?await cacheLocalProfileImage\(identity, kind, blob\)/)
  assert.match(service,/await request\('\/images\/' \+ kind, 'DELETE'\)[\s\S]*?await cacheLocalProfileImage\(identity, kind, null\)/)
  assert.match(read('src/core/utils/userProfileCache.ts'),/const provisionalVersion = -1[\s\S]*?await writeCachedProfileImage[\s\S]*?writeCachedProfile/)
  assert.match(read('src/core/composables/useUserProfileSync.ts'),/avatarVersion = mascotVersion = backgroundVersion = -2/)
})
test('a full profile snapshot replaces prior signed-out appearance rather than leaking other account settings', () => {
  data.clear()
  rememberDeviceAppearance({theme:{primaryColor:'#00875a',mode:'dark'},locale:{locale:'en'}})
  rememberDeviceAppearance({theme:{mode:'light'}},true)
  assert.deepEqual(readDeviceAppearance(),{theme:{mode:'light'},locale:{}})
})
