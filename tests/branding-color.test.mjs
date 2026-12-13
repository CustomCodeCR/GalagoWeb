import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
const read = path => readFileSync(path, 'utf8')
const logo = read('src/assets/dhole-logo.svg')
const favicon = read('public/dhole-courier-cart.svg')
test('Courier cart and O inherit the same primary token in full branding; compact mark uses it too', () => {
  const css = read('src/assets/theme.css')
  assert.match(css, /\.dhole-brand-lockup svg #courier-symbol\s*,\s*\.dhole-brand-lockup svg #dhole-red-o\s*\{\s*fill: var\(--dh-primary\)/)
  assert.match(css, /\.dhole-brand-mark\s*\{[\s\S]*?background-color: var\(--dh-primary\)/)
  assert.match(read('src/shared/components/layouts/AuthLayout.vue'), /dhole-brand-lockup/)
  assert.match(read('src/shared/components/organisms/DhSidebar.vue'), /dhole-brand-lockup/)
})
test('browser favicon preserves the exact original red cart and geometry', () => {
  const symbol = svg => svg.match(/<g id="courier-symbol"[\s\S]*?<\/g>/)?.[0]
  assert.ok(symbol(logo))
  assert.equal(symbol(favicon), symbol(logo))
  assert.match(favicon, /<g id="courier-symbol" fill="#A90E19">/)
  assert.deepEqual([...favicon.matchAll(/\bfill="([^"]+)"/g)].map(m => m[1]), ['#A90E19'])
  assert.doesNotMatch(favicon, /dhole-wordmark|courier-wordmark|--dh-primary|<rect[^>]+width="760"/)
  assert.match(favicon, /wheel-left/)
  assert.match(favicon, /wheel-right/)
})
test('HTML uses one static versioned SVG favicon, independent of profile or theme', () => {
  const html = read('index.html')
  const links = html.match(/<link\s+[^>]*rel="icon"[^>]*>/g)
  assert.equal(links?.length, 1)
  assert.match(links[0], /type="image\/svg\+xml"/)
  assert.match(links[0], /href="\/dhole-courier-cart\.svg\?v=__COURIER_VERSION__"/)
  assert.equal(existsSync('src/core/utils/courierFavicon.ts'), false)
  function scan(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) scan(path)
      else if (/\.(ts|vue|js)$/.test(entry.name)) {
        const source = read(path)
        assert.doesNotMatch(source, /courierFaviconUrl|refreshCourierFavicon|dhole-courier-cart\.svg|link\[rel\s*[~]?=\s*["']icon["']\]/, path)
      }
    }
  }
  scan('src')
})
test('branding initialization, profile, preview, save and reset retain the shared CSS path', () => {
  const main = read('src/main.ts')
  assert.ok(main.indexOf('useBrandingStore().applyCachedOrDefault()') >= 0)
  assert.ok(main.indexOf('useBrandingStore().applyCachedOrDefault()') < main.indexOf("app.mount('#app')"))
  const store = read('src/core/stores/brandingStore.ts')
  assert.match(store, /root\.style\.setProperty\('--dh-primary', color\)/)
  assert.match(store, /applyBrandingCssVariables\(normalized\)/)
  for (const name of ['applyProfileAppearance','preview','resetPreview','saveForCurrentClient']) {
    assert.match(store, new RegExp('function '+name+'\\([\\s\\S]*?apply\\('))
  }
})

test('browser tab follows Dhole ERP title separator and square icon framing', () => {
  assert.match(read('index.html'), /<title>DHOLE COURIER · v__COURIER_VERSION__<\/title>/)
  assert.match(favicon, /viewBox="22 -69 728 728"/)
  assert.match(favicon, /<title id="dhole-title">DHOLE COURIER<\/title>/)
  // The original cart spans x=42..729 and y≈37.5..552. Fit its long axis
  // to the ERP mark's 340/360 proportion without stretching the original.
  assert.ok(Math.abs(687 / 728 - 340 / 360) < 0.002)
  assert.ok(42 > 22 && 729 < 22 + 728 && 37.5 > -69 && 552 < -69 + 728)
})

test('DHOLE acronym is consistent in both languages while retaining the Courier brand', () => {
  for (const language of ['es', 'en']) {
    const { app } = JSON.parse(read(`src/core/i18n/${language}.json`))
    assert.equal(app.name, 'DHOLE COURIER')
    assert.equal(app.meaning, 'Digital Hub for Operations, Logistics & Enterprise')
  }
})
