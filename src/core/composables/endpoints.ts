export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface Endpoint {
  method: HttpMethod
  path: string
  headers?: Record<string, string>
  baseUrl?: string
}

const jsonHeaders = {
  Accept: 'application/json',
  'Content-Type': 'application/json',
}

const acceptJson = {
  Accept: 'application/json',
}

export const AuthEndpoints = {
  login: { method: 'POST', path: '/api/auth/login', headers: jsonHeaders },
  changeOwnPassword: { method: 'POST', path: '/api/auth/change-password', headers: jsonHeaders },
  refreshToken: { method: 'POST', path: '/api/auth/refresh', headers: jsonHeaders },
  startImpersonation: {
    method: 'POST',
    path: '/api/auth/impersonation/{{userId}}',
    headers: acceptJson,
  },
  stopImpersonation: {
    method: 'POST',
    path: '/api/auth/impersonation/stop',
    headers: acceptJson,
  },
} satisfies Record<string, Endpoint>

export const NotificationsEndpoints = {
  browseNotificationMessages: {
    method: 'GET',
    path: '/api/notifications/messages',
    headers: acceptJson,
  },
  getNotificationMessage: {
    method: 'GET',
    path: '/api/notifications/messages/{{notificationId}}',
    headers: acceptJson,
  },
  createNotificationMessage: {
    method: 'POST',
    path: '/api/notifications/messages',
    headers: jsonHeaders,
  },
  sendAccessCredentialsEmail: {
    method: 'POST',
    path: '/api/notifications/messages/access-credentials',
    headers: jsonHeaders,
  },
  cancelNotificationMessage: {
    method: 'POST',
    path: '/api/notifications/messages/{{notificationId}}/cancel',
    headers: acceptJson,
  },
  notificationHistoryByEntity: {
    method: 'GET',
    path: '/api/notifications/messages/history/entity',
    headers: acceptJson,
  },
  notificationHistoryByRecipient: {
    method: 'GET',
    path: '/api/notifications/messages/history/recipient',
    headers: acceptJson,
  },
  browseNotificationTemplates: {
    method: 'GET',
    path: '/api/notifications/templates',
    headers: acceptJson,
  },
  getNotificationTemplate: {
    method: 'GET',
    path: '/api/notifications/templates/{{templateId}}',
    headers: acceptJson,
  },
  createNotificationTemplate: {
    method: 'POST',
    path: '/api/notifications/templates',
    headers: jsonHeaders,
  },
  updateNotificationTemplate: {
    method: 'PUT',
    path: '/api/notifications/templates/{{templateId}}',
    headers: jsonHeaders,
  },
  setNotificationTemplateActive: {
    method: 'PATCH',
    path: '/api/notifications/templates/{{templateId}}/active',
    headers: jsonHeaders,
  },
  deleteNotificationTemplate: {
    method: 'DELETE',
    path: '/api/notifications/templates/{{templateId}}',
    headers: acceptJson,
  },
} satisfies Record<string, Endpoint>

export const Endpoints = { ...AuthEndpoints, ...NotificationsEndpoints } satisfies Record<string, Endpoint>
