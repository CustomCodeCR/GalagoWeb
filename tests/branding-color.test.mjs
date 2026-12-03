import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { courierFaviconUrl } from '../src/core/utils/courierFavicon.ts'
const read = path => readFileSync(path, 'utf8')
const logo = read('src/assets/dhole-logo.svg')
test('Courier cart and O inherit the same primary token in full branding; compact mark uses it too', () => {
  const css = read('src/assets/theme.css')
  assert.match(css, /\.dhole-brand-lockup svg #courier-symbol\s*,\s*\.dhole-brand-lockup svg #dhole-red-o\s*\{\s*fill: var\(--dh-primary\)/)
  assert.match(css, /\.dhole-brand-mark\s*\{[\s\S]*?background-color: var\(--dh-primary\)/)
  assert.match(read('src/shared/components/layouts/AuthLayout.vue'), /dhole-brand-lockup/)
  assert.match(read('src/shared/components/organisms/DhSidebar.vue'), /dhole-brand-lockup/)
})
test('favicon is the original cart only, recolored from the selected primary hex', () => {
  for (const color of ['#00875a', '#FFAA00', '#fc2800', '#2563eb']) {
    const uri = courierFaviconUrl(logo, color)
    assert.ok(uri?.startsWith('data:image/svg+xml,'))
    const svg = decodeURIComponent(uri.split(',')[1])
    assert.ok(svg.includes('fill="' + color.toLowerCase() + '"'))
    assert.doesNotMatch(svg, /dhole-wordmark|courier-wordmark/)
    assert.match(svg, /wheel-left/)
    assert.match(svg, /wheel-right/)
    const original = logo.match(/<g id="courier-symbol"[\s\S]*?<\/g>/)[0]
    assert.equal(svg.match(/<g id="courier-symbol"[\s\S]*?<\/g>/)[0].replace(/fill="[^"]+"/, 'fill="COLOR"'), original.replace(/fill="[^"]+"/, 'fill="COLOR"'))
  }
  assert.equal(courierFaviconUrl(logo, 'red'), null)
  assert.equal(courierFaviconUrl(logo, '#123456" onload="alert(1)'), null)
  assert.equal(courierFaviconUrl('<svg/>', '#123456'), null)
})
test('favicon follows preview, save, reset and cached initialization through the shared branding apply path', () => {
  const store = read('src/core/stores/brandingStore.ts')
  assert.match(store, /courierFaviconUrl\(dholeLogo, color\)/)
  assert.match(store, /applyBrandingCssVariables\(normalized\)/)
  assert.match(store, /function preview\([\s\S]*?apply\(/)
  assert.match(store, /function applyCachedOrDefault\([\s\S]*?apply\(/)
  assert.match(store, /function resetPreview\([\s\S]*?apply\(/)
})
