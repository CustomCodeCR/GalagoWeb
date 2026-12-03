import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/core/stores/authStore'
import { useWorkspaceTabsStore } from '@/core/stores/workspaceTabsStore'
import { i18n } from '@/core/i18n'
const router = createRouter({ history: createWebHistory(), routes: [
  { path: '/', redirect: '/home' },
  { path: '/login', component: () => import('@/shared/components/layouts/AuthLayout.vue'), children: [{ path: '', component: () => import('@/views/LoginView.vue'), meta: { public: true } }] },
  { path: '/change-password', component: () => import('@/shared/components/layouts/AuthLayout.vue'), children: [{ path: '', component: () => import('@/views/ChangeTemporaryPasswordView.vue') }] },
  { path: '/home', component: () => import('@/shared/components/layouts/MainLayout.vue'), children: [{ path: '', name: 'home', component: () => import('@/views/HomeView.vue') }] },
  { path: '/:pathMatch(.*)*', redirect: '/home' },
] })
router.beforeEach(async to => {
  const auth = useAuthStore()
  await auth.initialize()
  const valid = auth.hasValidSession()
  if (!valid && to.path !== '/login') return '/login'
  if (valid && auth.mustChangePassword && to.path !== '/change-password') return '/change-password'
  if (valid && !auth.mustChangePassword && ['/login','/change-password'].includes(to.path)) return '/home'
  return true
})
router.afterEach((to, _from, failure) => {
  if (!failure && to.path === '/home') useWorkspaceTabsStore().openTab({ key: '/home', path: '/home', title: String(i18n.global.t('courier.home')), titleKey: 'courier.home', closable: false })
})
export default router
