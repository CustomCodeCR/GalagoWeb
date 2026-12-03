import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '@/core/stores/authStore'
export const useVersionUpdateNotificationStore = defineStore('version-update-notifications', () => {
  const auth = useAuthStore()
  const enabled = ref(true)
  const key = computed(() => 'galago.courier.version-notice.' + (auth.userId ?? 'anonymous'))
  function refresh() { enabled.value = localStorage.getItem(key.value) !== 'false' }
  watch(key, refresh, { immediate: true })
  function setEnabled(value: boolean) {
    enabled.value = value
    localStorage.setItem(key.value, String(value))
    window.dispatchEvent(new Event('dhole:version-update-policy:changed'))
  }
  const effectiveEnabled = computed(() => Boolean(auth.userId) && enabled.value)
  return { enabled, effectiveEnabled, refresh, setEnabled }
})
