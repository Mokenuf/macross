<script setup lang="ts">
import { Roles, type BaseResponse, type TrackingRow, type Trainer } from '@macross/shared'
import type { BreadcrumbItem } from '@nuxt/ui'

import type { Filter } from '@/types/base-filters'
import type { TableAction, TableColumn } from '@/types/base-table'

definePageMeta({ layout: 'admin', middleware: 'auth', title: 'tracking.title' })

const { formatWeekRange } = useFormatDate()
const { data: me } = useGetMe()
const { error, limit, loading, page, pagination, rows, search, trainerId, weeks } =
  useGetTrackingList()
const { t } = useI18n()

const { data: trainersData } = useFetch<BaseResponse<Trainer>>('/api/trainers', {
  key: 'trainers-select',
  query: { limit: 100 },
})

const isManager = computed(() => me.value?.role === Roles.manager)

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
  { label: t('nav.dashboard'), to: '/' },
  { label: t('tracking.title') },
])

const filterConfig = computed<Filter[]>(() => {
  const filters: Filter[] = [
    {
      type: 'search',
      key: 'search',
      label: t('filters.search'),
      placeholder: t('clients.search'),
    },
  ]
  if (isManager.value) {
    filters.push({
      type: 'select',
      key: 'trainerId',
      label: t('clients.filters.trainer'),
      placeholder: t('clients.filters.trainerPlaceholder'),
      options: (trainersData.value?.rows ?? []).map(tr => ({ label: tr.fullName, value: tr.id })),
      searchable: true,
    })
  }
  return filters
})

const filterValues = computed(() => ({ search: search.value, trainerId: trainerId.value }))

const columns = computed<TableColumn<TrackingRow>[]>(() => {
  const cols: TableColumn<TrackingRow>[] = [
    {
      id: 'client',
      header: t('tracking.columns.client'),
      cell: ({ row: { original } }) =>
        h(BasePerson, { name: original.client.fullName, avatarUrl: original.client.avatarUrl }),
    },
  ]
  if (isManager.value) {
    cols.push({
      id: 'trainer',
      header: t('tracking.columns.trainer'),
      cell: ({ row }) => row.original.client.trainer?.fullName ?? '—',
    })
  }
  cols.push({
    id: 'routine',
    header: t('tracking.columns.routine'),
    cell: ({ row }) => row.original.routineName ?? '—',
  })
  weeks.value.forEach((start, index) =>
    cols.push({
      id: start,
      header:
        index === weeks.value.length - 1 ? t('tracking.columns.current') : formatWeekRange(start),
      cell: ({ row }) => {
        const week = row.original.weeks[index]
        if (!week) return h('span', { class: 'text-dimmed' }, '—')
        const done = week.trainedDays >= week.daysPerWeek
        return h(
          'span',
          { class: ['font-semibold tabular-nums', done ? 'text-success' : 'text-default'] },
          `${week.trainedDays}/${week.daysPerWeek}`,
        )
      },
    }),
  )
  return cols
})

const actions: TableAction<TrackingRow>[] = [
  { type: 'view', href: row => `/clients/${row.client.nanoId}` },
]

function onFilterUpdate({ key, value }: { key: string; value: string | number | string[] }) {
  const map: Record<string, Ref | WritableComputedRef<string | number | string[]>> = {
    search,
    trainerId,
  }
  if (map[key]) map[key].value = value
}

const BasePerson = resolveComponent('BasePerson')
</script>

<template>
  <div class="space-y-4">
    <BasePageHead
      :loading
      :breadcrumbs
      :title="t('tracking.title')"
      :subtitle="t('tracking.subtitle')"
    />
    <BaseFilters :filters="filterConfig" :values="filterValues" @update:filters="onFilterUpdate" />
    <BaseEmptyState v-if="error" :message="t('tracking.error')" icon="i-lucide-triangle-alert" />
    <BaseTable
      v-else
      :columns
      :actions
      :data="rows"
      :loading
      :pagination
      v-model:page="page"
      v-model:limit="limit"
    />
  </div>
</template>
