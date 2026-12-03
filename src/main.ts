import './assets/main.css'
import './assets/responsive.css'
import './assets/responsive-polish.css'
import './assets/browser-compat.css'
import './assets/mobile-layout.css'
import { createApp, watch } from 'vue'
import { createPinia } from 'pinia'
import { i18n } from './core/i18n'
import App from './App.vue'
import router from './core/router'
import { useThemeStore } from '@/core/stores/themeStore'
import { useBrandingStore } from '@/core/stores/brandingStore'
import { useLocale } from '@/core/stores/locale'
import { useAuthStore } from '@/core/stores/authStore'
import { readDeviceAppearance } from '@/core/utils/localProfilePreferences'
import { cachedProfileWithPending } from '@/core/utils/userProfileCache'
import { currentProfileIdentity } from '@/core/services/userProfileService'
const app = createApp(App)
app.use(createPinia())
app.use(i18n)
const locale = useLocale()
useThemeStore().applyTheme()
useBrandingStore().applyCachedOrDefault()
const auth = useAuthStore()
const identity = currentProfileIdentity()
const appearance = identity ? cachedProfileWithPending(identity)?.snapshot.preferences : !auth.isAuthenticated ? readDeviceAppearance() : undefined
if (appearance) {
  useThemeStore().applyProfile(appearance.theme)
  locale.applyProfile(appearance.locale)
  useBrandingStore().applyProfileAppearance(appearance.theme)
}
watch(() => locale.getLocale(), v => { i18n.global.locale.value = v; document.documentElement.lang = v }, { immediate: true })
app.use(router)
app.mount('#app')
