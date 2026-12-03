import { callEndpoint } from '@/core/api/callEndpoint'
import { toQueryString } from '@/core/api/queryString'
import { unwrapPagedResponse } from '@/core/api/apiResponse'
import type { NotificationInboxItemDto } from '@/core/interfaces/notifications'
import { isCourierNotification } from '@/core/realtime/courierNotificationScope'
const headers = { Accept: 'application/json' }
export const NotificationsService = {
  async browseCourierInbox(): Promise<NotificationInboxItemDto[]> {
    const result = new Map<string, NotificationInboxItemDto>()
    const seen = new Set<string>()
    const pageSize = 100
    for (let pageNumber = 1; ; pageNumber++) {
      const response = await callEndpoint<unknown>({ method: 'GET', path: '/api/notifications/inbox' + toQueryString({ pageNumber, pageSize }), headers })
      const page = unwrapPagedResponse<NotificationInboxItemDto>(response)
      const fresh = page.items.filter(item => !seen.has(item.recipientId))
      for (const item of fresh) { seen.add(item.recipientId); if (isCourierNotification(item.notificationType)) result.set(item.recipientId, item) }
      const actualPageSize = page.pageSize ?? pageSize
      if (!fresh.length || (page.totalPages !== undefined && pageNumber >= page.totalPages) || (page.totalCount !== undefined && pageNumber * actualPageSize >= page.totalCount) || (page.totalPages === undefined && page.totalCount === undefined && page.items.length < actualPageSize)) break
    }
    return [...result.values()]
  },
  markInboxRead(recipientId: string) {
    return callEndpoint<Record<string, never>>({ method: 'POST', path: '/api/notifications/inbox/' + encodeURIComponent(recipientId) + '/read', headers })
  },
}
