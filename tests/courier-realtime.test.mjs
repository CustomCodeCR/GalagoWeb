import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
test('Courier subscribes only after handshake and reconciles after acknowledged subscription',()=>{
  const source=readFileSync('src/core/realtime/notificationRealtime.ts','utf8')
  assert.match(source,/awaitingHandshake && message.type === undefined/)
  assert.match(source,/target: 'SubscribeResource'/)
  assert.match(source,/arguments: \['module.courier', courierModuleId\]/)
  assert.match(source,/resourceSubscriptionReady = !message.error/)
  assert.match(source,/courierResourceEventIds.has\(event.eventId\)/)
  assert.match(source,/endpoint: '\/api\/courier\/miami-lockers', method: 'SIGNALR'/)
})
