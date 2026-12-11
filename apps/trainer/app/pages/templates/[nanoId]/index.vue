<script setup lang="ts">
import type { BreadcrumbItem } from '@nuxt/ui'

definePageMeta({ layout: 'admin', middleware: 'auth', title: 'templates.title' })

const { t } = useI18n()
const route = useRoute()
const nanoId = String(route.params.nanoId)

const { routine, loading } = useGetRoutine(nanoId)

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
  { label: t('nav.dashboard'), to: '/' },
  { label: t('templates.title'), to: '/templates' },
  ...(routine.value ? [{ label: routine.value.name }] : []),
])

const subtitle = computed(() =>
  routine.value
    ? t('routines.detail.frequency', {
        weeks: routine.value.weeks,
        days: routine.value.daysPerWeek,
      })
    : undefined,
)
</script>

<template>
  <div>
    <div v-if="routine">
      <BasePageHead :title="routine.name" :breadcrumbs :subtitle>
        <template #actions>
          <div class="flex gap-2">
            <UButton
              :label="t('templates.actions.duplicate')"
              icon="i-lucide-copy"
              color="neutral"
              variant="ghost"
              size="sm"
              :to="`/templates/add?from=${routine.nanoId}`"
            />
            <UButton
              :label="t('templates.actions.createRoutine')"
              icon="i-lucide-clipboard-plus"
              color="neutral"
              variant="outline"
              size="sm"
              :to="`/routines/add?from=${routine.nanoId}`"
            />
            <UButton
              :label="t('common.actions.edit')"
              icon="i-lucide-pencil"
              color="primary"
              size="sm"
              :to="`/templates/${routine.nanoId}/edit`"
            />
          </div>
        </template>
      </BasePageHead>
      <RoutineDetail :routine />
    </div>
    <div v-else-if="loading" class="flex justify-center py-12">
      <UIcon name="i-lucide-loader-2" class="size-8 animate-spin" />
    </div>
  </div>
</template>
