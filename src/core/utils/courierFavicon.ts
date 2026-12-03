/** Recolor the bundled Courier symbol without changing its geometry or wordmark. */
export function courierFaviconUrl(logo: string, color: string): string | null {
  const normalized = color.trim().toLowerCase()
  if (!/^#[0-9a-f]{6}$/.test(normalized)) return null
  const symbol = logo.match(/<g id="courier-symbol"[\s\S]*?<\/g>/)?.[0]
  if (!symbol) return null
  const colored = symbol.replace(/(<g\s[^>]*?\bfill=")[^"]*(")/, '$1' + normalized + '$2')
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -80 760 760">' + colored + '</svg>'
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}
