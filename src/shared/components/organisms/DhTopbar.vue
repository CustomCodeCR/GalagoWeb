<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { Languages, LogOut, Menu, Moon, Sun } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import { APP_VERSION, APP_CHANNEL, APP_VERSION_DETAIL } from '@/core/version'
import DhIconButton from '@/shared/components/atoms/DhIconButton.vue'
import DhAvatar from '@/shared/components/atoms/DhAvatar.vue'
import DhCard from '@/shared/components/molecules/DhCard.vue'
import { useAvatarAppearanceStore } from '@/core/stores/avatarAppearanceStore'
import { useAvatarMascotStore } from '@/core/stores/avatarMascotStore'
import { useThemeStore } from '@/core/stores/themeStore'
import { useLocale } from '@/core/stores/locale'
import { useAuthStore } from '@/core/stores/authStore'
const { t } = useI18n()
const themeStore = useThemeStore()
const localeStore = useLocale()
const authStore = useAuthStore()
const emit = defineEmits<{ navigation: []; logout: [] }>()
const displayName = computed(() => authStore.userDisplayName || t('topbar.unknownUser'))
const displayEmail = computed(() => authStore.email || t('topbar.activeSession'))
const avatarTapTrigger = ref(0)
const avatarAppearance = useAvatarAppearanceStore()
const avatarMascot = useAvatarMascotStore()
watch(() => authStore.userId, id => avatarAppearance.selectUser(id), { immediate: true })
onMounted(() => avatarAppearance.start())
onBeforeUnmount(() => avatarAppearance.stop())
</script>
<template>
  <header
    class="dh-app-topbar sticky top-2 z-30 mx-2 flex min-h-16 min-w-0 items-center gap-1.5 rounded-[26px] border border-[var(--dh-border)] bg-[var(--dh-shell)] px-2 py-2 shadow-[var(--dh-shadow-md)] backdrop-blur-2xl sm:top-4 sm:mx-4 sm:min-h-[76px] sm:rounded-[34px] sm:px-4"
  >
    <DhIconButton
      :icon="Menu"
      :label="t('sidebar.expand')"
      variant="secondary"
      class="shrink-0 lg:hidden"
      @click="emit('navigation')"
    />

    <div class="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
      <DhIconButton :icon="Languages" :label="t('topbar.language')" variant="secondary" @click="localeStore.toggleLocale()" />
      <DhIconButton :icon="themeStore.resolvedTheme === 'dark' ? Sun : Moon" :label="t('topbar.theme')" variant="secondary" class="dh-topbar-optional-mobile" @click="themeStore.toggleTheme()" />
      <DhCard
        as="div"
        padding="compact"
        data-testid="topbar-version"
        class="hidden h-11 w-fit shrink-0 items-center justify-center lg:flex"
      >
        <div class="flex flex-col items-center justify-center whitespace-nowrap text-center" :title="APP_VERSION_DETAIL" :aria-label="APP_VERSION_DETAIL">
          <span class="text-xs font-bold leading-none text-[var(--dh-text)]">v{{ APP_VERSION }}</span>
          <span v-if="APP_CHANNEL !== 'production'" class="mt-1 text-[10px] font-medium leading-none text-[var(--dh-text-muted)]">{{ APP_CHANNEL }}</span>
        </div>
      </DhCard>

      <div class="flex items-center gap-1 rounded-[20px] border p-1 transition-colors duration-200 sm:ml-1 sm:gap-3 sm:rounded-[24px] sm:px-3 sm:py-2"
        :class="themeStore.resolvedTheme === 'dark'
          ? 'border-white/15 bg-black shadow-[0_8px_24px_rgba(0,0,0,0.45)]'
          : 'border-slate-200 bg-white/95 shadow-[0_8px_24px_rgba(15,23,42,0.09)]'">
        <button
          type="button"
          :aria-label="`${displayName}. Cambiar expresión del avatar`"
          :title="`${displayName} · Clic para cambiar expresión`"
          class="hidden shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dh-primary)] focus-visible:ring-offset-2 sm:inline-flex"
          :class="themeStore.resolvedTheme === 'dark' ? 'focus-visible:ring-offset-black' : 'focus-visible:ring-offset-white'"
          @click="avatarTapTrigger += 1; avatarAppearance.nextExpression()"
        >
          <DhAvatar :src="avatarMascot.photo" :id="authStore.userId" :name="displayName" status="online" animate="always" :follow-cursor="true" :dark-backdrop="themeStore.resolvedTheme === 'dark'" :tap-trigger="avatarTapTrigger" :preview-expressions="true" :controlled-expressions="true" :mood="avatarAppearance.expression ?? 'auto'" />
        </button>
        <div class="hidden min-w-0 xl:block">
          <p class="max-w-40 truncate text-sm font-black" :class="themeStore.resolvedTheme === 'dark' ? 'text-white' : 'text-slate-900'">{{ displayName }}</p>
          <p class="max-w-40 truncate text-xs font-semibold" :class="themeStore.resolvedTheme === 'dark' ? 'text-white/65' : 'text-slate-600'">{{ displayEmail }}</p>
        </div>
        <DhIconButton :icon="LogOut" :label="t('topbar.logout')" variant="ghost" size="sm" @click="emit('logout')" />
      </div>
    </div>
  </header>
</template>
