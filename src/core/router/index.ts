import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/core/stores/authStore'
import { useWorkspaceTabsStore } from '@/core/stores/workspaceTabsStore'
import { i18n } from '@/core/i18n'
const router = createRouter({ history: createWebHistory(), routes: [
  { path: '/login', component: () => import('@/shared/components/layouts/AuthLayout.vue'), children: [{ path: '', component: () => import('@/views/LoginView.vue'), meta: { public: true } }] },
  { path: '/change-password', component: () => import('@/shared/components/layouts/AuthLayout.vue'), children: [{ path: '', component: () => import('@/views/ChangeTemporaryPasswordView.vue') }] },
  { path: '/', component: () => import('@/shared/components/layouts/MainLayout.vue'), children: [
    { path: '', redirect: '/home' },
    { path: 'home', name: 'home', component: () => import('@/views/HomeView.vue'), meta: { tabTitleKey: 'sidebar.dashboard' } },
    { path: 'courier/miami-lockers', name: 'courier-miami-lockers', component: () => import('@/views/courier/MiamiLockersView.vue'), meta: { tabTitleKey: 'courier.lockers', scope: 'galago.courier.lockers.view' } },
    { path: 'settings', name: 'settings', component: () => import('@/views/settings/SettingsView.vue'), meta: { tabTitleKey: 'sidebar.settings' } },
    { path: 'settings/appearance', name: 'settings-appearance', component: () => import('@/views/settings/AppearanceSettingsView.vue'), meta: { tabTitleKey: 'settings.appearance' } },
    { path: 'settings/shortcuts', name: 'settings-shortcuts', component: () => import('@/views/settings/ShortcutSettingsView.vue'), meta: { tabTitleKey: 'settings.shortcuts' } },
    { path: 'settings/version-notifications', name: 'settings-version-notifications', component: () => import('@/views/settings/VersionNotificationSettingsView.vue'), meta: { tabTitleKey: 'settings.versionNotificationsTitle' } },
  ] },
  { path: '/:pathMatch(.*)*', redirect: '/home' },
] })
router.beforeEach(async to => {
  const auth = useAuthStore()
  await auth.initialize()
  const valid = auth.hasValidSession()
  if (!valid && to.path !== '/login') return '/login'
  if (valid && auth.mustChangePassword && to.path !== '/change-password') return '/change-password'
  if (valid && !auth.mustChangePassword && ['/login','/change-password'].includes(to.path)) return '/home'
  if (typeof to.meta.scope === 'string' && !auth.hasScope(to.meta.scope)) return '/home'
  return true
})
router.afterEach((to, _from, failure) => {
  const titleKey = to.meta.tabTitleKey
  if (!failure && typeof titleKey === 'string') useWorkspaceTabsStore().openTab({ key: to.path, path: to.fullPath, title: String(i18n.global.t(titleKey)), titleKey, closable: to.path !== '/home' })
})
export default router
