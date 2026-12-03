<script setup lang="ts">
import { Package } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import DhEmptyState from '@/shared/components/atoms/DhEmptyState.vue'
const { t } = useI18n()
</script>
<template><DhEmptyState :icon="Package" :title="t('courier.title')" :description="t('courier.empty')" /></template>
