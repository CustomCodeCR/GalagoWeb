## [1.1.5] - 2026-12-22 (candidato)

- Paridad con corrección de overlays y actualización recuperable de DHOLE 7.26.1; conserva el tema propio de Courier y los eventos realtime. CI y staging pendientes.

## [1.1.4] - 2026-12-15

- Synchronize Galago Web with the coordinated Dhole 7.9.5 recovery; preserve existing application behavior and require CI/staging validation.

## [1.1.3] - 2026-12-13 (reconciliation candidate)

- Reconcile develop Enterprise acronym regression with the master-reconciled granular candidate; use exact equality assertion. Synchronize Auth 3.50.1 and component metadata. CI and staging pending.

## [1.1.2] - 2026-12-13 (reconciliation candidate)

- Restore the published Enterprise acronym in both locales and its branding regression tests; preserve granular Courier, account and realtime scopes and existing DH components. Synchronize local component manifest. CI and staging pending.

## [1.1.1] - 2026-12-13 (candidate batch 70)

- Synchronize the local Courier release manifest with the component version; keep the original version/branding regression test unchanged.

## [1.1.0] - 2026-12-13 (candidate batch 70)

- Require independent general Storage upload/download scopes in the shared client, keeping REST and UI contracts. Coordinated Auth and Storage rollout required.

## 1.0.0 - 2026-12-12 (partial candidate; not deployable)

- Register independent account security scopes and guard ordinary own-password changes while retaining the mandatory password recovery flow and session exit. No changes to login, refresh or visual components.

- Separate owner profile read, preferences edit, image read, upload and delete permissions in the existing profile client. Stop unauthorized requests and retries; reconcile scope changes without new visual components.

- Apply independently revocable Dhole Notifications hub transport and subscription grants to the existing Galago realtime client; retain Courier owner grants.

- Require independent Courier scopes in navigation, detail, edit, PDF, Hacienda, test email, sequence and realtime; reuse existing DH components. Requires coordinated Auth, Courier API and server realtime changes before promotion.

## 0.10.1 - 2026-12-07 (candidate)

- Fix login submission after browser autofill by reading native form values, declare credential autocomplete attributes on shared DH inputs, preserve password verbatim and omit any previous bearer on login. Existing Auth grants and password verification remain unchanged.

## 0.10.0 - 2026-12-07 (candidate)

- Send the Courier system identifier at login and check the signed system grants on restored sessions. Keep the mandatory password change within Courier.

## 0.9.2 - 2026-12-07 (candidate)

- Correct Courier temporary-password branding in Spanish and English and describe the three steps in its existing DH password form. Preserve the existing mandatory password route, password submission and logout behavior.

## 0.9.1 - 2026-12-05 (candidate)

- Fix test email action blocked by a second overlay at the same z-index. The explicit send button calls the existing authenticated POST directly, shows loading/errors, reuses the retry key, and requires a positive queue acknowledgment. Exercise the real action and service adapter in executable tests.

## 0.9.0 - 2026-12-05 (candidate)

- Test assignment email and PDF before sequence activation via existing DH form, confirmation and buttons. Keep real creation separate and preserve historical import, automatic numbering, scopes and realtime.

## 0.8.4 - 2026-12-05 (candidate)

- Hide Hacienda status from the Miami locker list and redistribute column widths. Retain automatic lookup, historical review, server-side pagination, permissions and realtime.

## 0.8.3 - 2026-12-05 (candidate)

- Compact Miami lockers into six readable columns; show SJO and identification with their related records, use accessible DH icon actions, keep resend and delete in the detail modal, and preserve server pagination and realtime.

## 0.8.2 - 2026-12-04 (candidate)

- Clarify that historical imports accept both original Dynamics and normalized CF Excel files, using the existing DH import modal. Coordinate with GalagoCourierService 0.8.1.

## 0.8.1 - 2026-12-04 (candidate)

- Use DhPagination in every DhDataTable, with local pagination by default and server-side pagination when a total is supplied.
- Miami lockers request the selected page size, reset on search or size changes and clamp after deletion or realtime refresh. Retain request epochs and existing API contract.
- Reuse the existing 10/25/50 options and responsive DH controls; disable navigation while loading or unavailable.

## 0.8.0 - 2026-12-04

- Historical locker import accepts Dynamics XLSX with a preview of eligible, missing-code, duplicate-code and identification states; explicitly confirms before persistence.
- Keep CF codes intact, show durable Hacienda lookup status and allow imported records with missing contact information; never send historical assignment emails automatically.
- Reuse DhInput for optional uppercase-only text and file selection, maintaining its existing defaults.

## 0.7.2 - 2026-12-04

- Normalize only customer locker names to uppercase on entry, Hacienda lookup, and persistence.
- Keep historical import and sequence safeguards unchanged until migration conflicts are resolved.

## 0.7.1 - 2026-12-04 (candidate)
- Synchronize release manifest with Courier production authorization and exact staging verification. Auth 1.35.1 remains the validated dependency.

## 0.7.0 - 2026-12-04 (candidate)
- Organize Miami locker customer and shipping details, automatically look up Hacienda with stale-response protection, prefill editable US address/SJO values, provide separate detail/edit/delete actions and assignment PDF/email flows. Coordinated API/Auth release 1.194.0; retains monitoring release 1.193.0. Staging pending.

## [0.6.2] - 2026-12-04

- Sanitize non-JSON proxy/CDN errors and structured server failures; display HTTP 502/503/504 safely and distinguish a failed locker query from an empty dataset. Preserve previous rows and all DH components, JWT, CF/SJO and realtime.

## [0.6.1] - 2026-12-04

- Restore missing Spanish and English dashboard messages and verify literal Courier translation keys; retain SJO, CF, DH components and realtime.

## [0.6.0] - 2026-12-04

- Add independent SJO account field, table column, search and historical import support using shared DH components; preserve CF sequence and realtime.

## [0.5.0] - 2026-12-03

- Add permission-filtered Courier sidebar and Miami locker page with shared DH table, modal, input, textarea, buttons, Hacienda lookup, PDF and resend, historical import and CF sequence configuration. Reconcile with existing SignalR without overwriting edits. CI/staging pending.

## [0.4.0] - 2026-12-04

- Subscribe to the existing owner-authorized Courier module resource after SignalR handshake. Deduplicate events and reconcile REST on subscription/reconnection without adding new UI components. CI/staging pending.

## [0.3.3] - 2026-12-03

- Persist all profile preference patches locally by user before Auth synchronization; replay pending edits after reload, preserve newer edits and restore cached appearance before mounting.
- Remember only non-identifying appearance and locale on the signed-out screen; retain private images in account-scoped IndexedDB, cache successful image mutations immediately with a provisional version, wait for committed transactions and preserve fixed red favicon.

## [0.3.2] - 2026-12-03

- Keep the browser favicon permanently in the original SVG red (#A90E19), matching DholeWeb's static favicon policy; remove runtime favicon recoloring and preserve dynamic in-app branding.
- Match Dhole ERP browser tab title separator (· v), square icon canvas, optical width and accessible SVG title without stretching the Courier cart.
- Verify original cart geometry, a single versioned favicon link and independence from profile and theme updates.

## [0.3.1] - 2026-12-03

- Refresh the browser tab favicon with a fresh PNG icon link from the existing Courier SVG and primary token; ignore stale asynchronous renders and fall back to SVG if rasterization fails.
- Apply cached branding before mounting, consistent with DholeWeb initialization. Add DOM lifecycle regression tests.

## [0.3.0] - 2026-12-03

- Cache preferences by user in localStorage and versioned images in IndexedDB; remove periodic REST polling.

- Share authenticated personal profile, avatar, mascot, wallpaper, colors, locale, shortcuts and sidebar preferences with DholeWeb via the same Auth API. Reuse private SignalR invalidation and preserve Courier product identity. Support profile images up to 25 MB.

# Changelog

## 0.2.2 — 2026-12-03 (candidate)
- Synchronize the expanded Courier cart, compact sidebar, login branding and browser favicon with the selected primary color, preserving the original SVG silhouette.
- Add regression tests for the shared color token and safe SVG recoloring.

## 0.2.1 — 2026-12-03 (candidate)
- Publish the actual build commit in version.json; test new release, rebuild, rollback and invalid manifest handling.
- Reconcile update notices on scoped SignalR notifications as well as reconnect, focus and periodic checks.

## 0.2.0 — 2026-12-03 (candidate)
- Restore basic DH workspace configuration, appearance, mascot, shortcuts, search, Courier-only inbox and update notices.
- Restore brand meaning, standalone red cart favicon and build-derived browser title.
- Keep appearance and update preferences local to Courier; exclude ERP administration and business modules.

## 0.1.3 — 2026-12-03 (candidate)
- Fix ingress readiness race: wait for Docker health, then Traefik discovery; test the actual router via an isolated staging hostname and verify production root, login and version.

## 0.1.2 — 2026-12-03 (candidate)
- Exercise the documented Auth login contract with synthetic invalid credentials; require the actual invalid-credentials response rather than malformed JSON.

## 0.1.1 — 2026-12-03 (candidate)
- Use existing Traefik ingress and shared Docker network instead of claiming its localhost port.
- Validate isolated staging container and promote the exact image only on master; verify local route and public domain.

## 0.1.0 — 2026-12-03 (candidate)
- Initial independent Courier frontend; original DH components and tokens.
- Shared authentication and realtime transport, empty workspace. No business modules.
- Central ecosystem release integration pending.
