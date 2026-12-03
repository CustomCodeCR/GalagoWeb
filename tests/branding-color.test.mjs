import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { courierFaviconUrl, refreshCourierFavicon } from '../src/core/utils/courierFavicon.ts'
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
  assert.match(store, /refreshCourierFavicon\(dholeLogo, color\)/)
  assert.match(store, /applyBrandingCssVariables\(normalized\)/)
  assert.match(store, /function preview\([\s\S]*?apply\(/)
  assert.match(store, /function applyCachedOrDefault\([\s\S]*?apply\(/)
  assert.match(store, /function resetPreview\([\s\S]*?apply\(/)
})

test('tab favicon replaces the actual icon link with a fresh PNG; last selected color wins', () => {
  const images = []
  const links = []
  const staticIcon = { isConnected: true, remove() { this.isConnected = false } }
  links.push(staticIcon)
  let drawn = ''
  const doc = {
    head: {
      querySelectorAll: () => links.filter(l => l.isConnected),
      appendChild(link) { link.isConnected = true; links.push(link) },
    },
    createElement(tag) {
      if (tag === 'img') { const img = {}; images.push(img); return img }
      if (tag === 'canvas') return {
        getContext: () => ({ drawImage(img) { drawn = img.src } }),
        toDataURL: () => 'data:image/png;base64,' + Buffer.from(drawn).toString('base64'),
      }
      return { setAttribute(k, v) { this[k] = v }, remove() { this.isConnected = false } }
    },
  }
  refreshCourierFavicon(logo, '#00875a', doc)
  refreshCourierFavicon(logo, '#2563eb', doc)
  images[1].onload()
  images[0].onload()
  const active = () => links.filter(l => l.isConnected)
  assert.equal(active().length, 1)
  assert.equal(staticIcon.isConnected, false)
  assert.equal(active()[0].type, 'image/png')
  assert.match(decodeURIComponent(Buffer.from(active()[0].href.split(',')[1], 'base64').toString()), /fill="#2563eb"/)
  const blue = active()[0]
  refreshCourierFavicon(logo, '#2563eb', doc)
  assert.equal(images.length, 2)
  refreshCourierFavicon(logo, '#a90e19', doc)
  images[2].onload()
  assert.equal(blue.isConnected, false)
  assert.equal(active().length, 1)
  assert.match(decodeURIComponent(Buffer.from(active()[0].href.split(',')[1], 'base64').toString()), /fill="#a90e19"/)
  refreshCourierFavicon(logo, '#ffaa00', doc)
  images[3].onerror()
  assert.equal(active().length, 1)
  assert.equal(active()[0].type, 'image/svg+xml')
  assert.match(decodeURIComponent(active()[0].href), /fill="#ffaa00"/)
})
test('branding initializes before app mount and applies profile, preview and reset via one path', () => {
  const main = read('src/main.ts')
  assert.ok(main.indexOf('useBrandingStore().applyCachedOrDefault()') >= 0)
  assert.ok(main.indexOf('useBrandingStore().applyCachedOrDefault()') < main.indexOf("app.mount('#app')"))
  const store = read('src/core/stores/brandingStore.ts')
  assert.match(store, /function applyProfileAppearance\([\s\S]*?apply\(/)
  assert.match(store, /function saveForCurrentClient\([\s\S]*?apply\(/)
})
