<script setup lang="ts">
import { onMounted, onBeforeUnmount, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useToastStore } from '@/core/stores/toastStore'
import { useUserProfileSync } from '@/core/composables/useUserProfileSync'
import { useAuthStore } from '@/core/stores/authStore'
import { useWorkspaceTabsStore } from '@/core/stores/workspaceTabsStore'
import { useAvatarMascotStore } from '@/core/stores/avatarMascotStore'
import { startNotificationRealtime, stopNotificationRealtime } from '@/core/realtime/notificationRealtime'
import { NOTIFICATION_HUB_SCOPES } from '@/core/realtime/notificationHubPermissions'
import DhMascot from '@/shared/components/atoms/DhMascot.vue'
import DholeVersionUpdateDialog from '@/shared/components/containers/DholeVersionUpdateDialog.vue'
import { useBrandingStore } from '@/core/stores/brandingStore'
import DhToastContainer from '@/shared/components/containers/DhToastContainer.vue'
import DhModalContainer from '@/shared/components/containers/DhModalContainer.vue'
import DhDrawerContainer from '@/shared/components/containers/DhDrawerContainer.vue'
const router = useRouter()
const auth = useAuthStore()
const tabs = useWorkspaceTabsStore()
const mascot = useAvatarMascotStore()
const branding = useBrandingStore()
const { t } = useI18n()
const toast = useToastStore()
useUserProfileSync(() => !auth.mustChangePassword)
const profileSaveFailed = () => toast.warning(t('appearance.profileSaveFailed'), t('appearance.profileSaveRetry'))
const profileLoadFailed = () => toast.warning(t('appearance.profileLoadFailed'))
watch(() => [auth.isAuthenticated, auth.userId, ...Object.values(NOTIFICATION_HUB_SCOPES).map(scope => auth.hasScope(scope))], async () => {
  await stopNotificationRealtime()
  if (auth.isAuthenticated) void startNotificationRealtime()
}, { immediate: true })
function expired() { auth.clearSession(); tabs.clear(); void router.replace('/login') }
function refreshed(event: Event) { const data = (event as CustomEvent).detail; if (data?.accessToken && data?.refreshToken && data?.sessionId && !auth.isImpersonating) { auth.setSession(data); void startNotificationRealtime() } }
onMounted(() => { void branding.initialize(); mascot.start(); window.addEventListener('dhole:profile:save-failed',profileSaveFailed); window.addEventListener('dhole:profile:load-failed',profileLoadFailed); window.addEventListener('dhole:auth:expired',expired); window.addEventListener('dhole:auth:refreshed',refreshed) })
onBeforeUnmount(() => { mascot.stop(); window.removeEventListener('dhole:profile:save-failed',profileSaveFailed); window.removeEventListener('dhole:profile:load-failed',profileLoadFailed); void stopNotificationRealtime(); window.removeEventListener('dhole:auth:expired',expired); window.removeEventListener('dhole:auth:refreshed',refreshed) })
</script>
<template><DhToastContainer /><DhModalContainer /><DhDrawerContainer /><RouterView /><DhMascot v-if="auth.isAuthenticated && !auth.mustChangePassword" /><DholeVersionUpdateDialog v-if="auth.isAuthenticated && !auth.mustChangePassword" /></template>
