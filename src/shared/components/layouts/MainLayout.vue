<script setup lang="ts">
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Home, Settings, Palette, Keyboard, Bell, Package, Archive } from 'lucide-vue-next'
import DhSidebar, { type SidebarItem } from '@/shared/components/organisms/DhSidebar.vue'
import DhTopbar from '@/shared/components/organisms/DhTopbar.vue'
import DhWorkspaceTabs from '@/shared/components/organisms/DhWorkspaceTabs.vue'
import DhCommandPalette, { type CommandItem } from '@/shared/components/organisms/DhCommandPalette.vue'
import DhSplitRoutePane from '@/shared/components/organisms/DhSplitRoutePane.vue'
import { useAuthStore } from '@/core/stores/authStore'
import { currentProfileIdentity, profileWorkspace, queueProfileSection } from '@/core/services/userProfileService'
import { useWorkspaceTabsStore } from '@/core/stores/workspaceTabsStore'
import { useShortcutStore, eventToShortcut } from '@/core/stores/shortcutStore'
import { useThemeStore } from '@/core/stores/themeStore'
import { useLocale } from '@/core/stores/locale'
const router = useRouter()
const { t } = useI18n()
const auth = useAuthStore()
const tabs = useWorkspaceTabsStore()
const shortcuts = useShortcutStore()
const theme = useThemeStore()
const locale = useLocale()
const collapsed = ref(localStorage.getItem('dhole.sidebar.collapsed') === 'true')
const mobile = ref(false)
const commandOpen = ref(false)
const query = ref('')
const items = computed<SidebarItem[]>(() => [
  { label: t('sidebar.dashboard'), path: '/home', icon: Home },
  ...(auth.hasScope('galago.courier.lockers.view') ? [{ label: t('courier.module'), icon: Package, children: [
    { label: t('courier.lockers'), path: '/courier/miami-lockers', icon: Archive },
  ] }] : []),
])
const commands = computed<CommandItem[]>(() => [
  { id: '/home', title: t('sidebar.dashboard'), icon: Home },
  ...(auth.hasScope('galago.courier.lockers.view') ? [{ id: '/courier/miami-lockers', title: t('courier.lockers'), icon: Archive }] : []),
  { id: '/settings', title: t('settings.title'), icon: Settings },
  { id: '/settings/appearance', title: t('settings.appearance'), description: t('settings.appearanceDescription'), icon: Palette },
  { id: '/settings/shortcuts', title: t('settings.shortcuts'), description: t('settings.shortcutsDescription'), icon: Keyboard },
  { id: '/settings/version-notifications', title: t('settings.versionNotificationsTitle'), icon: Bell },
].filter(item => (item.title + ' ' + (('description' in item) ? item.description : '')).toLocaleLowerCase().includes(query.value.trim().toLocaleLowerCase())))
function openSearch() { query.value = ''; commandOpen.value = true }
function select(item: CommandItem) { commandOpen.value = false; void router.push(item.id) }
let applyingProfile = false
watch(profileWorkspace, profile => {
  applyingProfile = true
  collapsed.value = profile.sidebarCollapsed === true
  applyingProfile = false
}, { immediate: true, flush: 'sync' })
watch(collapsed, v => {
  if (applyingProfile) return
  if (!currentProfileIdentity()) localStorage.setItem('dhole.sidebar.collapsed', String(v))
  queueProfileSection('workspace', { sidebarCollapsed: v })
}, { flush: 'sync' })
watch(() => router.currentRoute.value.fullPath, () => { mobile.value = false })
function logout() { auth.logout(); tabs.clear(); void router.replace('/login') }
function handleShortcut(event: KeyboardEvent) {
  if (event.target instanceof Element && event.target.closest('[data-dhole-shortcut-recorder="true"]')) return
  const shortcut = shortcuts.byKeys(eventToShortcut(event))
  if (!shortcut || shortcut.action === 'record.create') return
  event.preventDefault(); event.stopImmediatePropagation()
  switch (shortcut.action) {
    case 'global.search': openSearch(); break
    case 'record.save': window.dispatchEvent(new CustomEvent('dhole:save')); break
    case 'tab.close': tabs.closeTab(tabs.activeKey); void router.push(tabs.activeTab?.path ?? '/home'); break
    case 'tab.closeAll': tabs.clear(); void router.push('/home'); break
    case 'theme.toggle': theme.toggleTheme(); break
    case 'locale.toggle': locale.toggleLocale(); break
  }
}
onMounted(() => window.addEventListener('keydown', handleShortcut, { capture: true }))
onBeforeUnmount(() => window.removeEventListener('keydown', handleShortcut, { capture: true }))
</script>
<template>
  <div class="min-h-screen">
    <DhSidebar :items="items" :collapsed="collapsed" :mobile-open="mobile" @toggle-collapse="collapsed = !collapsed" @close="mobile = false" />
    <div class="min-h-screen min-w-0 pr-0 transition-[padding] duration-300 sm:pr-2 lg:pr-4" :class="collapsed ? 'pl-0 lg:pl-28' : 'pl-0 lg:pl-80'">
      <DhTopbar @navigation="mobile = !mobile" @logout="logout" @search="openSearch" />
      <DhWorkspaceTabs />
      <main class="min-w-0 p-2 sm:p-4" :class="tabs.splitPane ? 'grid gap-4 lg:grid-cols-2' : ''">
        <div class="min-w-0"><RouterView /></div>
        <DhSplitRoutePane v-if="tabs.splitPane" :path="tabs.splitPane.path" :title="tabs.splitPane.title" :title-key="tabs.splitPane.titleKey" @close="tabs.closeSplitPane()" />
      </main>
    </div>
    <DhCommandPalette :open="commandOpen" v-model:query="query" :items="commands" @close="commandOpen = false" @select="select" />
  </div>
</template>
