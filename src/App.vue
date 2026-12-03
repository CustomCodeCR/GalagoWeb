<script setup lang="ts">
import { onMounted, onBeforeUnmount, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/core/stores/authStore'
import { useWorkspaceTabsStore } from '@/core/stores/workspaceTabsStore'
import { useAvatarMascotStore } from '@/core/stores/avatarMascotStore'
import { startNotificationRealtime, stopNotificationRealtime } from '@/core/realtime/notificationRealtime'
import DhToastContainer from '@/shared/components/containers/DhToastContainer.vue'
import DhModalContainer from '@/shared/components/containers/DhModalContainer.vue'
import DhDrawerContainer from '@/shared/components/containers/DhDrawerContainer.vue'
const router = useRouter()
const auth = useAuthStore()
const tabs = useWorkspaceTabsStore()
const mascot = useAvatarMascotStore()
watch(() => auth.userId, id => mascot.selectUser(id), { immediate: true })
watch(() => auth.isAuthenticated, active => { if (active) void startNotificationRealtime(); else void stopNotificationRealtime() }, { immediate: true })
function expired() { auth.clearSession(); tabs.clear(); void router.replace('/login') }
function refreshed(event: Event) { const data = (event as CustomEvent).detail; if (data?.accessToken && data?.refreshToken && data?.sessionId && !auth.isImpersonating) { auth.setSession(data); void startNotificationRealtime() } }
onMounted(() => { mascot.start(); window.addEventListener('dhole:auth:expired',expired); window.addEventListener('dhole:auth:refreshed',refreshed) })
onBeforeUnmount(() => { mascot.stop(); void stopNotificationRealtime(); window.removeEventListener('dhole:auth:expired',expired); window.removeEventListener('dhole:auth:refreshed',refreshed) })
</script>
<template><DhToastContainer /><DhModalContainer /><DhDrawerContainer /><RouterView /></template>
