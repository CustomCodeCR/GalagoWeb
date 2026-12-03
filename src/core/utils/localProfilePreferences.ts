import type { ProfilePatch, ProfileSection, UserProfileSnapshot } from '../services/userProfileService'

type Preferences = Partial<Record<ProfileSection, ProfilePatch>>
const JOURNAL = 'dhole.auth.profile.pending.v1:'
const DEVICE = 'dhole.courier.device-appearance.v1'
const userKey = (identity: string) => encodeURIComponent(identity.split(':')[0] ?? identity)
const sections: ProfileSection[] = ['theme', 'avatar', 'mascot', 'background', 'locale', 'shortcuts', 'workspace']
function read<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback } catch { return fallback }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage disabled or full */ }
}
export function readPendingProfile(identity: string): Preferences {
  const raw = read<Preferences>(JOURNAL + userKey(identity), {})
  return Object.fromEntries(sections.filter(s => raw?.[s] && typeof raw[s] === 'object' && !Array.isArray(raw[s])).map(s => [s, raw[s]]))
}
export function rememberPendingProfile(identity: string, section: ProfileSection, patch: ProfilePatch) {
  const current = readPendingProfile(identity)
  current[section] = { ...current[section], ...patch }
  write(JOURNAL + userKey(identity), current)
}
export function acknowledgePendingProfile(identity: string, section: ProfileSection, sent: ProfilePatch) {
  const current = readPendingProfile(identity)
  const remaining = { ...current[section] }
  for (const key of Object.keys(sent)) {
    if (JSON.stringify(remaining[key]) === JSON.stringify(sent[key])) delete remaining[key]
  }
  if (Object.keys(remaining).length) current[section] = remaining
  else delete current[section]
  write(JOURNAL + userKey(identity), current)
}
export function mergeLocalPreferences(base: Preferences, overlay: Preferences): Preferences {
  const result = { ...base }
  for (const section of sections) {
    if (overlay[section]) result[section] = { ...result[section], ...overlay[section] }
  }
  return result
}
export function emptyLocalProfile(): UserProfileSnapshot {
  return { preferences: {}, revision: 0, hasAvatar: false, hasMascot: false, hasBackground: false,
    avatarVersion: 0, mascotVersion: 0, backgroundVersion: 0 }
}
// Only non-identifying presentation preferences are visible on the signed-out screen.
export function readDeviceAppearance(): Pick<Preferences, 'theme' | 'locale'> {
  const raw = read<Preferences>(DEVICE, {})
  return { theme: raw?.theme ?? {}, locale: raw?.locale ?? {} }
}
export function rememberDeviceAppearance(preferences: Preferences, replace = false) {
  const theme = preferences.theme
  const locale = preferences.locale
  const existing = replace ? { theme: {}, locale: {} } : readDeviceAppearance()
  const allowed: ProfilePatch = {}
  for (const key of ['mode', 'liquidBlur', 'textColors', 'primaryColor']) {
    if (theme && Object.prototype.hasOwnProperty.call(theme, key)) allowed[key] = theme[key]
  }
  write(DEVICE, { theme: { ...existing.theme, ...allowed }, locale: locale && typeof locale.locale === 'string' ? { locale: locale.locale } : existing.locale })
}
