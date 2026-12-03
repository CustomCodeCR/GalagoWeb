import type { RequestOptions } from '@/core/api/interfaces/requestOptions'
import type { Endpoint } from '@/core/composables/endpoints'
import { fetchClient, replaceEndpointParams } from '@/core/api/fetchConfig'
import { createUuid } from '@/core/utils/id'

type PathParams = Record<string, string>


const IDEMPOTENCY_REUSE_MS = 30 * 60 * 1000
const recentIdempotencyKeys = new Map<string, { key: string; expiresAt: number }>()

function requestBodyFingerprint(body: unknown, isFormData?: boolean): string | null {
  if (body === undefined) return ''

  if (typeof FormData !== 'undefined' && body instanceof FormData) {
    const entries: string[] = []
    for (const [name, value] of body.entries()) {
      if (typeof value === 'string') {
        entries.push(`${name}=text:${value}`)
        continue
      }

      entries.push(
        `${name}=file:${value.name}:${value.size}:${value.type}:${value.lastModified}`,
      )
    }
    return entries.join('&')
  }

  if (isFormData) return null

  try {
    return JSON.stringify(body)
  } catch {
    return null
  }
}

function resolveIdempotencyKey(
  endpoint: Endpoint,
  finalPath: string,
  body: unknown,
  isFormData?: boolean,
  explicitKey?: string,
) {
  if (String(endpoint.method).toUpperCase() !== 'POST') return null
  const cleanPath = finalPath.split('?', 1)[0] ?? finalPath
  if (!cleanPath.startsWith('/api/courier/')) return null

  const supplied = explicitKey?.trim()
  if (supplied) return supplied

  const fingerprintBody = requestBodyFingerprint(body, isFormData)
  if (fingerprintBody == null) return createUuid()

  const now = Date.now()
  for (const [fingerprint, entry] of recentIdempotencyKeys) {
    if (entry.expiresAt <= now) recentIdempotencyKeys.delete(fingerprint)
  }

  const fingerprint = `${finalPath}\n${fingerprintBody}`
  const existing = recentIdempotencyKeys.get(fingerprint)
  if (existing && existing.expiresAt > now) return existing.key

  const key = createUuid()
  recentIdempotencyKeys.set(fingerprint, { key, expiresAt: now + IDEMPOTENCY_REUSE_MS })
  return key
}

export async function callEndpoint<TResponse, TBody = unknown>(
  endpoint: Endpoint,
  args?: {
    params?: PathParams
    body?: TBody
    isFormData?: boolean
    extraHeaders?: Record<string, string>
    idempotencyKey?: string
    credentials?: RequestCredentials
  },
): Promise<TResponse> {
  const finalPath = args?.params ? replaceEndpointParams(endpoint.path, args.params) : endpoint.path
  // Preserve the commercial validity chosen by Pricing, including historical dates.
  const normalizedBody = args?.body

  const headers: Record<string, string> = {
    ...(endpoint.headers ?? {}),
    ...(args?.extraHeaders ?? {}),
  }
  const hasIdempotencyHeader = Object.keys(headers).some(
    (name) => name.toLowerCase() === 'idempotency-key',
  )
  const idempotencyKey = hasIdempotencyHeader
    ? null
    : resolveIdempotencyKey(
        endpoint,
        finalPath,
        normalizedBody,
        args?.isFormData,
        args?.idempotencyKey,
      )
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey

  const options: RequestOptions = {
    method: endpoint.method,
    headers,
    ...(normalizedBody !== undefined ? { body: normalizedBody } : {}),
    ...(args?.isFormData ? { isFormData: true } : {}),
    ...(args?.credentials ? { credentials: args.credentials } : {}),
  }

  const response = await fetchClient<TResponse>(finalPath, options, endpoint.baseUrl)
  return response
}
