<script setup lang="ts">
import { Bell, ArrowLeft } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { DhButton, DhSwitch } from '@/shared/components/atoms'
import { DhCard } from '@/shared/components/molecules'
import { DhPageHeader } from '@/shared/components/organisms'
import { useVersionUpdateNotificationStore } from '@/core/stores/versionUpdateNotificationStore'
const { t } = useI18n()
const router = useRouter()
const store = useVersionUpdateNotificationStore()
</script>
<template>
  <section class="space-y-4">
    <DhButton :label="t('settings.backToSettings')" :icon="ArrowLeft" variant="secondary" @click="router.push('/settings')" />
    <DhPageHeader :title="t('settings.versionNotificationsTitle')" :subtitle="t('courier.versionNoticeHelp')" :icon="Bell" />
    <DhCard :title="t('settings.versionNotificationsMySettings')">
      <DhSwitch :model-value="store.enabled" :label="t('settings.versionNotificationsShow')" @update:model-value="store.setEnabled($event)" />
    </DhCard>
  </section>
</template>
