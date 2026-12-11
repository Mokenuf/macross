<script setup lang="ts">
import type { CreateRoutine } from '@macross/shared'
import type { BreadcrumbItem } from '@nuxt/ui'

definePageMeta({ layout: 'admin', middleware: 'auth', title: 'templates.add.title' })

const { t } = useI18n()
const route = useRoute()
const { create, pending } = useCreateRoutine({ template: true })

// La fuente puede ser un template ("Duplicar") o una fase ("Guardar como template"): el wizard
// le saca el cliente en los dos casos.
const from = typeof route.query.from === 'string' ? route.query.from : undefined
const sourceQuery = from ? useGetRoutine(from) : undefined

const source = computed(() => sourceQuery?.routine.value ?? undefined)
const sourceLoading = computed(() => sourceQuery?.loading.value ?? false)

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
  { label: t('nav.dashboard'), to: '/' },
  { label: t('templates.title'), to: '/templates' },
  { label: t('templates.add.title') },
])

function onSubmit(data: CreateRoutine) {
  create(data)
}
</script>

<template>
  <div>
    <BasePageHead :breadcrumbs :title="t('templates.add.heading')" />
    <div v-if="sourceLoading" class="flex justify-center py-12">
      <UIcon name="i-lucide-loader-2" class="size-8 animate-spin" />
    </div>
    <RoutineWizard v-else :source :loading="pending" template @submit="onSubmit" />
  </div>
</template>
