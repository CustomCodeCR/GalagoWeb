import { useAuthStore } from '@/core/stores/authStore'
export const NOTIFICATION_HUB_SCOPES = {
  ticketCreate: 'dhole.notifications.hub.ticket.create',
  negotiate: 'dhole.notifications.hub.negotiate',
  connect: 'dhole.notifications.hub.connect',
  subscribeResource: 'dhole.notifications.hub.subscribe-resource',
  unsubscribeResource: 'dhole.notifications.hub.unsubscribe-resource',
} as const
export function canConnectNotificationsHub(): boolean {
  const auth = useAuthStore()
  return auth.isAuthenticated && [NOTIFICATION_HUB_SCOPES.ticketCreate, NOTIFICATION_HUB_SCOPES.negotiate, NOTIFICATION_HUB_SCOPES.connect].every(scope => auth.hasScope(scope))
}
