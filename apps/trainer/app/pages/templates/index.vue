<script setup lang="ts">
import type { Routine } from '@macross/shared'
import type { BreadcrumbItem } from '@nuxt/ui'

import type { Filter } from '@/types/base-filters'
import type { TableAction, TableColumn } from '@/types/base-table'

definePageMeta({ layout: 'admin', middleware: 'auth', title: 'templates.title' })

const { formatDate } = useFormatDate()
const { frequencyOptions } = useRoutineOptions()
const { remove } = useDeleteRoutine({ template: true })
const { t } = useI18n()
const { templates, pagination, counts, loading, page, limit, search, daysPerWeek } =
  useGetTemplateList()

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
  { label: t('nav.dashboard'), to: '/' },
  { label: t('templates.title') },
])

const filterConfig = computed<Filter[]>(() => [
  {
    type: 'search',
    key: 'search',
    label: t('filters.search'),
    placeholder: t('templates.search'),
    debounce: 300,
  },
  {
    type: 'select',
    key: 'daysPerWeek',
    label: t('templates.filters.frequency'),
    placeholder: t('templates.filters.frequencyPlaceholder'),
    options: frequencyOptions,
  },
])

const filterValues = computed(() => ({ search: search.value, daysPerWeek: daysPerWeek.value }))

const columns = computed<TableColumn<Routine>[]>(() => [
  {
    accessorKey: 'name',
    header: t('templates.columns.name'),
    cell: ({ row }) => h('span', { class: 'font-semibold text-highlighted' }, row.original.name),
  },
  {
    id: 'structure',
    header: t('templates.columns.structure'),
    accessorFn: row => `${row.daysPerWeek}·${row.weeks}`,
    cell: ({ row }) =>
      h(
        'span',
        { class: 'text-muted text-sm' },
        t('routines.structure', { days: row.original.daysPerWeek, weeks: row.original.weeks }),
      ),
  },
  {
    accessorKey: 'createdAt',
    header: t('templates.columns.createdAt'),
    cell: ({ row }) => formatDate(row.original.createdAt),
  },
])

const actions = computed<TableAction<Routine>[]>(() => [
  { type: 'view', href: row => `/templates/${row.nanoId}` },
  { type: 'edit', href: row => `/templates/${row.nanoId}/edit` },
  {
    type: 'custom',
    label: t('templates.actions.duplicate'),
    icon: 'i-lucide-copy',
    href: row => `/templates/add?from=${row.nanoId}`,
  },
  { type: 'delete', onSelect: row => remove(row.nanoId) },
])

function onFilterUpdate({ key, value }: { key: string; value: string | number | string[] }) {
  const map: Record<string, Ref | WritableComputedRef<string | number | string[]>> = {
    search,
    daysPerWeek,
  }
  if (map[key]) map[key].value = value
}
</script>

<template>
  <div class="space-y-4">
    <BasePageHead
      :loading
      :breadcrumbs
      :title="t('templates.title')"
      :subtitle="t('templates.count', { count: counts?.active ?? 0 })"
    >
      <template #actions>
        <UButton
          :label="t('templates.add.title')"
          icon="i-lucide-plus"
          color="primary"
          to="/templates/add"
        />
      </template>
    </BasePageHead>
    <BaseFilters :filters="filterConfig" :values="filterValues" @update:filters="onFilterUpdate" />
    <BaseTable
      :columns
      :actions
      :data="templates"
      :loading
      :pagination
      :delete-label="row => row.name"
      v-model:page="page"
      v-model:limit="limit"
    />
  </div>
</template>
