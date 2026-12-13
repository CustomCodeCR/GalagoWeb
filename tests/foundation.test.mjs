import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
const read = p => readFileSync(p,'utf8')
test('no ERP business modules or legacy router', () => {
  assert.equal(existsSync('src/modules'), false)
  const routes = read('src/core/router/index.ts')
  assert.doesNotMatch(routes, /\/pricing|\/crm|\/srm|\/operations/)
})
test('version and brand match', () => {
  const pkg = JSON.parse(read('package.json'))
  assert.equal(pkg.version, JSON.parse(read('public/version.json')).version)
  assert.equal(pkg.version, JSON.parse(read('release-manifest.json')).components.GalagoWeb.version)
  assert.match(read('src/assets/dhole-logo.svg'), /DHOLE COURIER/)
  assert.equal(read('src/assets/dhole-logo.svg'), read('public/dhole-courier.svg'))
})
test('original shared primitives exist', () => {
  for (const p of ['atoms/DhButton.vue','atoms/DhMultiSelect.vue','molecules/DhDataTable.vue','organisms/DhModal.vue','organisms/DhSidebar.vue']) assert.ok(existsSync('src/shared/components/'+p))
})

test('Courier uses the existing Traefik host listener, not another host port', () => {
  const compose = read('compose.yml')
  assert.doesNotMatch(compose, /^\s*ports:/m)
  assert.match(compose, /courier\.logisticacastrofallas\.com/)
  assert.match(compose, /traefik\.http\.services\.galago-courier\.loadbalancer\.server\.port=80/)
  assert.match(read('nginx.conf'), /http:\/\/api-gateway:8080/)
})

test('ingress waits for health and verifies actual Traefik host', () => {
  assert.match(read('Dockerfile'), /HEALTHCHECK --interval=5s/)
  assert.match(read('scripts/wait-for-ingress.sh'), /State.Health.Status/)
  assert.match(read('scripts/wait-for-ingress.sh'), /Host: \$host/)
  assert.match(read('.github/workflows/deploy.yml'), /host="\$name.invalid"/)
})

test('Courier restores base settings and independent branding', () => {
  const routes = read('src/core/router/index.ts')
  for (const path of ['settings/appearance','settings/shortcuts','settings/version-notifications']) assert.ok(routes.includes(path))
  assert.match(read('index.html'), /dhole-courier-cart\.svg/)
  assert.match(read('index.html'), /DHOLE COURIER · v__COURIER_VERSION__/)
  const cart = read('public/dhole-courier-cart.svg')
  assert.match(cart, /courier-symbol/)
  assert.doesNotMatch(cart, /dhole-wordmark|courier-wordmark/)
  assert.match(JSON.parse(read('src/core/i18n/es.json')).app.meaning, /Digital Hub for Operations, Logistics & Enterprise/)
  assert.doesNotMatch(read('src/core/stores/brandingStore.ts'), /ClientBrandingService/)
  assert.doesNotMatch(read('src/shared/components/organisms/DhTopbar.vue'), /NotificationsService\.markAllInboxRead/)
})


test('Courier uses the shared Auth profile and private invalidations before filtering courier events', () => {
  const api=read('src/core/services/userProfileService.ts')
  const sync=read('src/core/composables/useUserProfileSync.ts')
  const rt=read('src/core/realtime/notificationRealtime.ts')
  assert.match(api, /\/api\/auth\/profile\/me/)
  assert.ok(sync.includes('currentProfileIdentity() !== identity'))
  assert.ok(sync.includes('branding.resetProfileAppearance()'))
  assert.ok(sync.includes('dhole:notification:realtime-connected'))
  assert.ok(rt.indexOf("notification.notificationType === 'system.user-profile.changed'") < rt.indexOf('if (!isCourierNotification'))
  assert.ok(rt.includes('notification.userId?.toLowerCase() !== auth.userId?.toLowerCase()'))
  assert.ok(read('src/core/stores/brandingStore.ts').includes("uploadProfileImage('background', file)"))
  assert.ok(read('src/core/stores/avatarMascotStore.ts').includes('await uploadProfileImage(kind, image)'))
  assert.ok(read('nginx.conf').includes('client_max_body_size 25m'))
})


test('Profile uses owner-keyed cache and revisioned binary images without periodic database polling', () => {
  const readProfileFile = p => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8')
  const cache = readProfileFile('core/utils/userProfileCache.ts')
  const sync = readProfileFile('core/composables/useUserProfileSync.ts')
  const service = readProfileFile('core/services/userProfileService.ts')
  assert.ok(cache.includes("identity.split(':')[0]"))
  assert.ok(cache.includes('localStorage.setItem(ownerKey(identity)'))
  assert.ok(cache.includes('record?.fileName === String(version)'))
  assert.ok(cache.includes('ClientBackgroundStorage.save'))
  assert.ok(sync.includes('cacheOnly ? cached.snapshot : await readUserProfile()'))
  assert.ok(sync.includes('if (cacheOnly) return undefined'))
  assert.ok(sync.includes('dhole:notification:realtime-connected'))
  assert.ok(!sync.includes('setInterval('))
  assert.ok(service.includes('invalidateCachedProfile(identity)'))
})
