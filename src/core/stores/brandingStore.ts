import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import dholeLogo from '@/assets/dhole-logo.svg?raw'
import { courierFaviconUrl } from '@/core/utils/courierFavicon'

import { ClientBackgroundStorage } from '@/core/utils/clientBackgroundStorage'
import {
  DEFAULT_CLIENT_BRANDING,
  type ClientBrandingSettings,
  type SaveClientBrandingResult,
  type UpdateClientBrandingRequest,
} from '@/core/interfaces/branding'

const CACHE_PREFIX = 'dhole.client-branding.'
const MAX_LOCAL_BACKGROUND_BYTES = 25 * 1024 * 1024

const AUTH_STORAGE_KEYS = {
  clientId: 'auth.clientId',
  clientCode: 'auth.clientCode',
  clientName: 'auth.clientName',
} as const

export interface LocalBackgroundInfo {
  fileName: string
  mimeType: string
  size: number
  updatedAt: string
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function isHexColor(value: string | null | undefined): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim())
}

function normalizeHexColor(value: string | null | undefined): string {
  return isHexColor(value) ? value.trim().toLowerCase() : DEFAULT_CLIENT_BRANDING.primaryColor
}

function hexToRgb(hex: string): string {
  const clean = normalizeHexColor(hex).replace('#', '')
  const red = Number.parseInt(clean.substring(0, 2), 16)
  const green = Number.parseInt(clean.substring(2, 4), 16)
  const blue = Number.parseInt(clean.substring(4, 6), 16)

  return `${red} ${green} ${blue}`
}

function readStorageValue(key: string): string | null {
  const value = localStorage.getItem(key)

  if (!value || value === 'undefined' || value === 'null') {
    return null
  }

  return value
}

function getCurrentClientKey(): string { return 'courier' }

function cacheKey(clientKey: string): string {
  return `${CACHE_PREFIX}${clientKey}`
}

function normalizeSettings(
  input: Partial<ClientBrandingSettings> | null | undefined,
  clientKey = getCurrentClientKey(),
): ClientBrandingSettings {
  return {
    ...DEFAULT_CLIENT_BRANDING,
    ...input,
    clientId: input?.clientId ?? (readStorageValue(AUTH_STORAGE_KEYS.clientId) || null),
    clientCode: input?.clientCode ?? (readStorageValue(AUTH_STORAGE_KEYS.clientCode) || clientKey),
    clientName: input?.clientName ?? readStorageValue(AUTH_STORAGE_KEYS.clientName),
    primaryColor: normalizeHexColor(input?.primaryColor),
    // El fondo nunca forma parte del branding sincronizado. Se guarda únicamente en IndexedDB.
    backgroundImageUrl: null,
    backgroundOverlayOpacity: DEFAULT_CLIENT_BRANDING.backgroundOverlayOpacity,
  }
}

function readCachedSettings(clientKey: string): ClientBrandingSettings | null {
  const raw = localStorage.getItem(cacheKey(clientKey))
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw) as ClientBrandingSettings
    const normalized = normalizeSettings(parsed, clientKey)

    // Migra caches anteriores que podían contener URLs/data URLs de imágenes.
    writeCachedSettings(clientKey, normalized)
    return normalized
  } catch {
    localStorage.removeItem(cacheKey(clientKey))
    return null
  }
}

function writeCachedSettings(clientKey: string, value: ClientBrandingSettings) {
  const cacheValue = normalizeSettings(value, clientKey)
  localStorage.setItem(cacheKey(clientKey), JSON.stringify(cacheValue))
}

function toCssUrl(value: string): string {
  return `url("${value.replace(/["\\\n\r]/g, '')}")`
}

function applyBrandingCssVariables(settings: ClientBrandingSettings) {
  const root = document.documentElement
  const color = normalizeHexColor(settings.primaryColor)

  root.style.setProperty('--dh-primary', color)
  root.style.setProperty('--dh-primary-rgb', hexToRgb(color))

  // The browser tab is outside the CSS tree, so use the same normalized theme color.
  const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  const faviconUrl = courierFaviconUrl(dholeLogo, color)
  if (favicon && faviconUrl && favicon.getAttribute('href') !== faviconUrl) favicon.setAttribute('href', faviconUrl)
}

function applyBackgroundCss(imageUrl: string | null, overlayOpacity: number) {
  const root = document.documentElement
  root.style.setProperty(
    '--dh-client-background-image',
    imageUrl ? toCssUrl(imageUrl) : 'linear-gradient(transparent, transparent)',
  )
  root.style.setProperty(
    '--dh-client-background-overlay-opacity',
    String(clamp(overlayOpacity, 0, 0.95)),
  )
  document.body.classList.toggle('dh-has-client-background', Boolean(imageUrl))
}

export const useBrandingStore = defineStore('branding', () => {
  const settings = ref<ClientBrandingSettings>(normalizeSettings(DEFAULT_CLIENT_BRANDING))
  const loading = ref(false)
  const saving = ref(false)
  const lastLoadFailed = ref(false)
  const lastSaveSynced = ref<boolean | null>(null)

  const localBackgroundUrl = ref<string | null>(null)
  const localBackgroundInfo = ref<LocalBackgroundInfo | null>(null)
  const localBackgroundOverlayOpacity = ref(
    Number(DEFAULT_CLIENT_BRANDING.backgroundOverlayOpacity ?? 0.5),
  )
  const localBackgroundLoading = ref(false)
  let activeObjectUrl: string | null = null

  const clientKey = computed(() => getCurrentClientKey())
  const clientLabel = computed(
    () =>
      settings.value.clientName ||
      settings.value.clientCode ||
      settings.value.clientId ||
      clientKey.value,
  )
  const hasLocalBackground = computed(() => Boolean(localBackgroundUrl.value))

  function revokeActiveObjectUrl() {
    if (activeObjectUrl) {
      URL.revokeObjectURL(activeObjectUrl)
      activeObjectUrl = null
    }
  }

  function setBackgroundFromBlob(blob: Blob, info: LocalBackgroundInfo, overlayOpacity: number) {
    revokeActiveObjectUrl()
    activeObjectUrl = URL.createObjectURL(blob)
    localBackgroundUrl.value = activeObjectUrl
    localBackgroundInfo.value = info
    localBackgroundOverlayOpacity.value = clamp(overlayOpacity, 0, 0.95)
    applyBackgroundCss(activeObjectUrl, localBackgroundOverlayOpacity.value)
  }

  function clearBackgroundState() {
    revokeActiveObjectUrl()
    localBackgroundUrl.value = null
    localBackgroundInfo.value = null
    localBackgroundOverlayOpacity.value = Number(
      DEFAULT_CLIENT_BRANDING.backgroundOverlayOpacity ?? 0.5,
    )
    applyBackgroundCss(null, localBackgroundOverlayOpacity.value)
  }

  function apply(settingsToApply: ClientBrandingSettings) {
    const normalized = normalizeSettings(settingsToApply, clientKey.value)
    settings.value = normalized
    applyBrandingCssVariables(normalized)
    applyBackgroundCss(localBackgroundUrl.value, localBackgroundOverlayOpacity.value)
  }

  function applyCachedOrDefault() {
    const currentKey = clientKey.value
    const cached = readCachedSettings(currentKey)
    apply(cached ?? normalizeSettings(DEFAULT_CLIENT_BRANDING, currentKey))
  }

  async function loadLocalBackground() {
    const currentKey = clientKey.value
    localBackgroundLoading.value = true

    try {
      const record = await ClientBackgroundStorage.get(currentKey)

      if (!record?.blob || !record.mimeType.startsWith('image/')) {
        clearBackgroundState()
        return
      }

      setBackgroundFromBlob(
        record.blob,
        {
          fileName: record.fileName,
          mimeType: record.mimeType,
          size: record.size,
          updatedAt: record.updatedAt,
        },
        record.overlayOpacity,
      )
    } catch {
      clearBackgroundState()
    } finally {
      localBackgroundLoading.value = false
    }
  }

  async function initialize() {
    applyCachedOrDefault()
    await loadCurrentClientBranding()
  }

  async function loadCurrentClientBranding(): Promise<ClientBrandingSettings> {
    const currentKey = clientKey.value
    const cached = readCachedSettings(currentKey)

    if (cached) {
      apply(cached)
    }

    loading.value = true
    lastLoadFailed.value = false

    try {
      const normalized = normalizeSettings(cached ?? DEFAULT_CLIENT_BRANDING, currentKey)
      apply(normalized)
      await loadLocalBackground()
      return normalized
    } finally {
      loading.value = false
    }
  }

  function preview(input: Partial<ClientBrandingSettings>) {
    apply(normalizeSettings({ ...settings.value, ...input }, clientKey.value))
  }

  function resetPreview() {
    const currentKey = clientKey.value
    apply(normalizeSettings(DEFAULT_CLIENT_BRANDING, currentKey))
  }

  function previewLocalBackgroundOverlay(value: number) {
    localBackgroundOverlayOpacity.value = clamp(Number(value), 0, 0.95)
    applyBackgroundCss(localBackgroundUrl.value, localBackgroundOverlayOpacity.value)
  }

  async function persistLocalBackgroundOverlay(value: number) {
    previewLocalBackgroundOverlay(value)
    const currentKey = clientKey.value
    const record = await ClientBackgroundStorage.get(currentKey)
    if (!record) return

    await ClientBackgroundStorage.save({
      ...record,
      overlayOpacity: localBackgroundOverlayOpacity.value,
      updatedAt: new Date().toISOString(),
    })
  }

  async function setLocalBackground(
    file: File,
    overlayOpacity = localBackgroundOverlayOpacity.value,
  ) {
    if (!file.type.startsWith('image/')) {
      throw new Error('El archivo seleccionado no es una imagen válida.')
    }

    if (file.size > MAX_LOCAL_BACKGROUND_BYTES) {
      throw new Error('La imagen supera el límite local de 25 MB.')
    }

    const currentKey = clientKey.value
    const updatedAt = new Date().toISOString()
    const normalizedOverlay = clamp(Number(overlayOpacity), 0, 0.95)

    await ClientBackgroundStorage.save({
      clientKey: currentKey,
      blob: file,
      fileName: file.name,
      mimeType: file.type,
      size: file.size,
      overlayOpacity: normalizedOverlay,
      updatedAt,
    })

    setBackgroundFromBlob(
      file,
      {
        fileName: file.name,
        mimeType: file.type,
        size: file.size,
        updatedAt,
      },
      normalizedOverlay,
    )
  }

  async function removeLocalBackground() {
    await ClientBackgroundStorage.remove(clientKey.value)
    clearBackgroundState()
  }

  async function saveForCurrentClient(
    input: UpdateClientBrandingRequest,
  ): Promise<SaveClientBrandingResult> {
    const currentKey = clientKey.value
    const normalized = normalizeSettings({ ...settings.value, ...input }, currentKey)

    saving.value = true
    lastSaveSynced.value = null
    apply(normalized)
    writeCachedSettings(currentKey, normalized)

    try {
      lastSaveSynced.value = false
      return { synced: false, settings: normalized }
    } finally {
      saving.value = false
    }
  }

  return {
    settings,
    loading,
    saving,
    lastLoadFailed,
    lastSaveSynced,
    clientKey,
    clientLabel,
    localBackgroundUrl,
    localBackgroundInfo,
    localBackgroundOverlayOpacity,
    localBackgroundLoading,
    hasLocalBackground,
    apply,
    applyCachedOrDefault,
    initialize,
    loadCurrentClientBranding,
    loadLocalBackground,
    preview,
    resetPreview,
    previewLocalBackgroundOverlay,
    persistLocalBackgroundOverlay,
    setLocalBackground,
    removeLocalBackground,
    saveForCurrentClient,
  }
})
