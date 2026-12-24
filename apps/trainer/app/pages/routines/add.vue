<script setup lang="ts">
import type { CreateRoutine } from '@macross/shared'
import type { BreadcrumbItem } from '@nuxt/ui'

definePageMeta({ layout: 'admin', middleware: 'auth', title: 'routines.add.title' })

const { t } = useI18n()
const route = useRoute()
const { create, pending } = useCreateRoutine()

// "Duplicar" de una fase o "Crear fase" de una plantilla: la fuente llega por query y el wizard nace
// sembrado con ella.
const from = typeof route.query.from === 'string' ? route.query.from : undefined
const sourceQuery = from ? useGetRoutine(from) : undefined

const clientNanoId = typeof route.query.client === 'string' ? route.query.client : undefined
const clientQuery = clientNanoId ? useGetClient(clientNanoId) : undefined

const source = computed(() => sourceQuery?.routine.value ?? undefined)
const client = computed(() => clientQuery?.client.value ?? undefined)
const seedLoading = computed(
  () => (sourceQuery?.loading.value ?? false) || (clientQuery?.loading.value ?? false),
)

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
  { label: t('nav.dashboard'), to: '/' },
  { label: t('routines.title'), to: '/routines' },
  { label: t('routines.add.title') },
])

function onSubmit(data: CreateRoutine) {
  create(data)
}
</script>

<template>
  <div>
    <BasePageHead :breadcrumbs :title="t('routines.add.heading')" />
    <div v-if="seedLoading" class="flex justify-center py-12">
      <UIcon name="i-lucide-loader-2" class="size-8 animate-spin" />
    </div>
    <RoutineWizard v-else :client :source :loading="pending" @submit="onSubmit" />
  </div>
</template>
