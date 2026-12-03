<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Home } from 'lucide-vue-next'
import DhSidebar from '@/shared/components/organisms/DhSidebar.vue'
import DhTopbar from '@/shared/components/organisms/DhTopbar.vue'
import DhWorkspaceTabs from '@/shared/components/organisms/DhWorkspaceTabs.vue'
import { useAuthStore } from '@/core/stores/authStore'
import { useWorkspaceTabsStore } from '@/core/stores/workspaceTabsStore'
const router = useRouter()
const { t } = useI18n()
const auth = useAuthStore()
const tabs = useWorkspaceTabsStore()
const collapsed = ref(localStorage.getItem('dhole.sidebar.collapsed') === 'true')
const mobile = ref(false)
const items = computed(() => [{ label: t('courier.home'), path: '/home', icon: Home }])
watch(collapsed, v => localStorage.setItem('dhole.sidebar.collapsed', String(v)))
watch(() => router.currentRoute.value.fullPath, () => { mobile.value = false })
function logout() { auth.logout(); tabs.clear(); void router.replace('/login') }
</script>
<template>
  <div class="min-h-screen">
    <DhSidebar :items="items" :collapsed="collapsed" :mobile-open="mobile" @toggle-collapse="collapsed = !collapsed" @close="mobile = false" />
    <div class="min-h-screen min-w-0 pr-0 transition-[padding] duration-300 sm:pr-2 lg:pr-4" :class="collapsed ? 'pl-0 lg:pl-28' : 'pl-0 lg:pl-80'">
      <DhTopbar @navigation="mobile = !mobile" @logout="logout" />
      <DhWorkspaceTabs />
      <main class="min-w-0 p-2 sm:p-4"><RouterView /></main>
    </div>
  </div>
</template>
