/** Recolor the bundled Courier symbol without changing its geometry or wordmark. */
export function courierFaviconUrl(logo: string, color: string): string | null {
  const normalized = color.trim().toLowerCase()
  if (!/^#[0-9a-f]{6}$/.test(normalized)) return null
  const symbol = logo.match(/<g id="courier-symbol"[\s\S]*?<\/g>/)?.[0]
  if (!symbol) return null
  const colored = symbol.replace(/(<g\s[^>]*?\bfill=")[^"]*(")/, '$1' + normalized + '$2')
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 -80 760 760">' + colored + '</svg>'
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}

const requests = new WeakMap<Document, { color: string; link?: HTMLLinkElement }>()

/** The tab icon is not part of the document CSS tree. Replace its link, not only its href. */
export function refreshCourierFavicon(logo: string, color: string, doc: Document = document): void {
  const normalized = color.trim().toLowerCase()
  const source = courierFaviconUrl(logo, normalized)
  if (!source) return
  const previous = requests.get(doc)
  if (previous?.color === normalized && (!previous.link || previous.link.isConnected)) return
  const request: { color: string; link?: HTMLLinkElement } = { color: normalized }
  requests.set(doc, request)

  function publish(href: string, type: string) {
    if (requests.get(doc) !== request) return
    const oldLinks = Array.from(doc.head.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'))
    const link = doc.createElement('link')
    link.rel = 'icon'
    link.type = type
    link.href = href
    link.setAttribute('sizes', type === 'image/png' ? '64x64' : 'any')
    doc.head.appendChild(link)
    for (const old of oldLinks) old.remove()
    request.link = link
  }

  // A fresh raster icon avoids SVG favicon refresh/cache differences across browsers.
  const image = doc.createElement('img')
  image.onload = () => {
    if (requests.get(doc) !== request) return
    try {
      const canvas = doc.createElement('canvas')
      canvas.width = canvas.height = 64
      const context = canvas.getContext('2d')
      if (!context) { publish(source, 'image/svg+xml'); return }
      context.drawImage(image, 0, 0, 64, 64)
      const png = canvas.toDataURL('image/png')
      if (!png.startsWith('data:image/png;base64,')) { publish(source, 'image/svg+xml'); return }
      publish(png, 'image/png')
    } catch { publish(source, 'image/svg+xml') }
  }
  image.onerror = () => publish(source, 'image/svg+xml')
  image.src = source
}
