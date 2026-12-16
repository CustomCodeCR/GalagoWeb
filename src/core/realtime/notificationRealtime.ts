import { canConnectNotificationsHub, NOTIFICATION_HUB_SCOPES } from './notificationHubPermissions'
import { isCourierNotification } from '@/core/realtime/courierNotificationScope'
import { useAuthStore } from '@/core/stores/authStore'
import { useToastStore } from '@/core/stores/toastStore'

export interface SystemNotificationPush {
  notificationId: string
  recipientId: string
  userId: string
  notificationType: string
  subject?: string | null
  body?: string | null
  payloadJson: string
  entityType?: string | null
  entityId?: string | null
  occurredAtUtc: string
}

interface SignalRNegotiateResponse {
  connectionId?: string
  connectionToken?: string
  error?: string
}

interface SignalRHubTicketResponse {
  ticket?: string
}

interface SignalRInvocationMessage {
  invocationId?: string
  type?: number
  target?: string
  arguments?: unknown[]
  error?: string
}

class SignalRAuthenticationError extends Error {}

const recordSeparator = '\u001e'
const reconnectDelays = [0, 2_000, 5_000, 10_000, 30_000]
let socket: WebSocket | null = null
let stopped = true
let reconnectAttempt = 0
let reconnectTimer: number | null = null
let connecting: Promise<void> | null = null
let lastFailureToastAt = 0

function apiGatewayBaseUrl(): URL | null {
  const configured = String(import.meta.env.VITE_API_URL ?? '').trim()
  if (!configured) return null

  try {
    const url = new URL(window.location.hostname === 'courier.logisticacastrofallas.com' ? window.location.origin : configured, window.location.origin)
    url.pathname = url.pathname.replace(/\/$/, '')
    url.search = ''
    url.hash = ''
    return url
  } catch {
    return null
  }
}

function hubHttpUrls(base: URL, path = '') {
  const basePath = base.pathname.replace(/\/$/, '')
  return ['/api/notifications/hub', '/notifications/hub'].map((hubPath) => {
    const url = new URL(base.toString())
    url.pathname = `${basePath}${hubPath}${path}`.replace(/\/+/g, '/')
    url.search = ''
    url.hash = ''
    return url
  })
}

async function negotiate(base: URL, accessToken: string) {
  let lastError: Error | null = null

  for (const url of hubHttpUrls(base, '/negotiate')) {
    url.searchParams.set('negotiateVersion', '1')

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'text/plain;charset=UTF-8',
      },
    })

    if (!response.ok) {
      const error = new Error(`SignalR negotiate failed (${response.status}) at ${url.toString()}.`)
      if (response.status === 401) {
        throw new SignalRAuthenticationError(error.message)
      }
      lastError = error
      continue
    }

    const result = (await response.json()) as SignalRNegotiateResponse
    if (result.error) {
      lastError = new Error(result.error)
      continue
    }

    if (!result.connectionToken && !result.connectionId) {
      lastError = new Error('SignalR negotiate did not return a connection token.')
      continue
    }

    return {
      result,
      hubUrl: new URL(url.toString().replace(/\/negotiate(?:\?.*)?$/, '')),
    }
  }

  throw lastError ?? new Error('SignalR negotiate failed.')
}

async function requestHubTicket(hubUrl: URL, accessToken: string): Promise<string> {
  const url = new URL(hubUrl.toString())
  url.pathname = `${url.pathname.replace(/\/$/, '')}/ticket`

  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!response.ok) {
    const error = new Error(`SignalR ticket request failed (${response.status}).`)
    if (response.status === 401) throw new SignalRAuthenticationError(error.message)
    throw error
  }

  const result = (await response.json()) as SignalRHubTicketResponse
  if (!result.ticket || result.ticket.length > 128) {
    throw new Error('SignalR ticket endpoint returned an invalid ticket.')
  }
  return result.ticket
}

function websocketUrl(hubUrl: URL, connectionToken: string, ticket: string) {
  const url = new URL(hubUrl.toString())
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.searchParams.set('id', connectionToken)
  url.searchParams.set('ticket', ticket)
  return url.toString()
}

const courierModuleId = '00000000-0000-4000-8000-000000000064'
const courierResourceEventIds = new Set<string>()
let awaitingHandshake = false
let resourceSubscriptionReady = false
function reconcileCourier() {
  window.dispatchEvent(new CustomEvent('dhole:data:changed', {
    detail: { endpoint: '/api/courier/miami-lockers', method: 'SIGNALR' },
  }))
}
function subscribeCourierModule() {
  const auth = useAuthStore()
  if (!auth.isAuthenticated || !auth.hasScope(NOTIFICATION_HUB_SCOPES.subscribeResource) || !auth.hasScope('galago.courier.lockers.subscribe') || !auth.hasScope('galago.courier.lockers.view')) return
  if (socket?.readyState !== WebSocket.OPEN) return
  socket.send(JSON.stringify({ type: 1, invocationId: 'courier-module', target: 'SubscribeResource',
    arguments: ['module.courier', courierModuleId] }) + recordSeparator)
}
const courierEventIds = new Set<string>()
const profileEventIds = new Set<string>()
function handleNotification(notification: SystemNotificationPush) {
  if (notification.notificationType === 'system.user-profile.changed') {
    const auth = useAuthStore()
    if (!auth.isAuthenticated || auth.isImpersonating ||
        notification.userId?.toLowerCase() !== auth.userId?.toLowerCase()) return
    if (profileEventIds.has(notification.notificationId)) return
    profileEventIds.add(notification.notificationId)
    if (profileEventIds.size > 128) {
      const first = profileEventIds.values().next().value
      if (first) profileEventIds.delete(first)
    }
    window.dispatchEvent(new CustomEvent('dhole:profile:changed'))
    return
  }
  if (!isCourierNotification(notification.notificationType)) return
  if (courierEventIds.has(notification.notificationId)) return
  courierEventIds.add(notification.notificationId)
  if (courierEventIds.size > 512) {
    const first = courierEventIds.values().next().value
    if (first) courierEventIds.delete(first)
  }
  window.dispatchEvent(new CustomEvent('dhole:notification:received', { detail: notification }))
}

function processFrame(frame: string) {
  if (!frame.trim()) return

  let message: SignalRInvocationMessage
  try {
    message = JSON.parse(frame) as SignalRInvocationMessage
  } catch {
    return
  }

  if (awaitingHandshake && message.type === undefined) {
    awaitingHandshake = false
    if (message.error) { socket?.close(); return }
    subscribeCourierModule()
    window.dispatchEvent(new CustomEvent('dhole:notification:realtime-connected'))
    return
  }
  if (message.type === 3 && message.invocationId === 'courier-module') {
    resourceSubscriptionReady = !message.error
    if (resourceSubscriptionReady) reconcileCourier()
    return
  }
  if (message.type === 1 && message.target?.toLocaleLowerCase() === 'resourcechanged') {
    const event = message.arguments?.[0] as { eventId?: string; eventType?: string; aggregateId?: string } | undefined
    if (!resourceSubscriptionReady || !event?.eventId || event.eventType !== 'module.courier.changed.v1' ||
        event.aggregateId?.toLowerCase() !== courierModuleId || courierResourceEventIds.has(event.eventId)) return
    courierResourceEventIds.add(event.eventId)
    if (courierResourceEventIds.size > 512) {
      const first = courierResourceEventIds.values().next().value
      if (first) courierResourceEventIds.delete(first)
    }
    reconcileCourier()
    return
  }
  if (message.type === 1 && message.target?.toLocaleLowerCase() === 'notificationreceived') {
    const notification = message.arguments?.[0] as SystemNotificationPush | undefined
    if (notification?.notificationId) handleNotification(notification)
    return
  }

  if (message.type === 7 && !stopped) {
    socket?.close()
  }
}

function scheduleReconnect() {
  if (stopped || !canConnectNotificationsHub() || reconnectTimer !== null) return
  const delay = reconnectDelays[Math.min(reconnectAttempt, reconnectDelays.length - 1)]
  reconnectAttempt += 1
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = null
    void connect()
  }, delay)
}

function waitForWebSocketOpen(ws: WebSocket, timeoutMs = 7_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup()
      try {
        ws.close()
      } catch {
        // Ignore close failures for a socket that never opened.
      }
      reject(new Error('SignalR WebSocket upgrade timed out.'))
    }, timeoutMs)

    const cleanup = () => {
      window.clearTimeout(timer)
      ws.onopen = null
      ws.onerror = null
      ws.onclose = null
    }

    ws.onopen = () => {
      cleanup()
      resolve()
    }

    ws.onerror = () => {
      cleanup()
      reject(new Error('SignalR WebSocket upgrade failed.'))
    }

    ws.onclose = () => {
      cleanup()
      reject(new Error('SignalR WebSocket closed before the connection was established.'))
    }
  })
}

async function openSignalRSocket(accessToken: string): Promise<WebSocket> {
  const base = apiGatewayBaseUrl()
  if (!base) {
    throw new Error('VITE_API_URL is not configured for realtime notifications.')
  }

  const negotiation = await negotiate(base, accessToken)
  const connectionToken = negotiation.result.connectionToken ?? negotiation.result.connectionId!
  const ticket = await requestHubTicket(negotiation.hubUrl, accessToken)
  const ws = new WebSocket(websocketUrl(negotiation.hubUrl, connectionToken, ticket))
  await waitForWebSocketOpen(ws)
  return ws
}

async function connect() {
  if (
    stopped || !canConnectNotificationsHub() ||
    socket?.readyState === WebSocket.OPEN ||
    socket?.readyState === WebSocket.CONNECTING
  )
    return
  if (connecting) return connecting

  connecting = (async () => {
    const authStore = useAuthStore()
    let accessToken = await authStore.ensureValidAccessToken()
    if (!accessToken || stopped || !canConnectNotificationsHub()) return

    try {
      let ws: WebSocket
      try {
        ws = await openSignalRSocket(accessToken)
      } catch (error) {
        if (!(error instanceof SignalRAuthenticationError)) throw error

        const refreshed = await authStore.refreshSession()
        accessToken = refreshed ? authStore.accessToken : null
        if (!accessToken || stopped || !canConnectNotificationsHub()) throw error

        ws = await openSignalRSocket(accessToken)
      }

      if (stopped || !canConnectNotificationsHub()) {
        ws.close(1000, 'Application stopped realtime notifications.')
        return
      }

      socket = ws
      awaitingHandshake = true
      resourceSubscriptionReady = false
      reconnectAttempt = 0

      ws.onmessage = (event) => {
        String(event.data).split(recordSeparator).filter(Boolean).forEach(processFrame)
      }

      ws.onerror = () => {
        // onclose performs the reconnect; persistent notifications remain queryable via the API.
      }

      ws.onclose = () => {
        if (socket !== ws) return
        socket = null
        awaitingHandshake = false
        resourceSubscriptionReady = false
        window.dispatchEvent(new CustomEvent('dhole:notification:realtime-disconnected'))
        scheduleReconnect()
      }

      ws.send(JSON.stringify({ protocol: 'json', version: 1 }) + recordSeparator)
    } catch (error) {
      const now = Date.now()
      if (now - lastFailureToastAt > 60_000) {
        lastFailureToastAt = now
        useToastStore().warning(
          'Notificaciones en tiempo real desconectadas',
          'Se reintentará la conexión automáticamente. Las notificaciones siguen disponibles en el historial.',
        )
      }
      window.dispatchEvent(new CustomEvent('dhole:notification:realtime-error', { detail: error }))
      scheduleReconnect()
    }
  })().finally(() => {
    connecting = null
  })

  return connecting
}

export async function startNotificationRealtime() {
  if (!canConnectNotificationsHub()) { await stopNotificationRealtime(); return }
  stopped = false
  await connect()
}

export async function stopNotificationRealtime() {
  stopped = true
  awaitingHandshake = false
  resourceSubscriptionReady = false
  courierResourceEventIds.clear()
  reconnectAttempt = 0
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer)
    reconnectTimer = null
  }

  const current = socket
  socket = null
  if (current && current.readyState < WebSocket.CLOSING)
    current.close(1000, 'Application stopped realtime notifications.')
}
