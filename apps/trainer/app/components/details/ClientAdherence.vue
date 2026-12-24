<script setup lang="ts">
import type { AdherenceWeek } from '@macross/shared'
import { addDays, parseISO } from 'date-fns'

interface ClientAdherenceProps {
  nanoId: string
}

const { nanoId } = defineProps<ClientAdherenceProps>()

const { formatDate } = useFormatDate()
const { error, loading, phases } = useGetClientAdherence(nanoId)
const { t } = useI18n()

function weekRange(week: AdherenceWeek) {
  const start = parseISO(week.start)
  return `${formatDate(start, 'd MMM')} – ${formatDate(addDays(start, 6), 'd MMM')}`
}
</script>

<template>
  <section aria-labelledby="adherence-title">
    <h4
      id="adherence-title"
      class="text-dimmed mb-2 text-[11px] font-semibold tracking-widest uppercase"
    >
      {{ t('clients.adherence.title') }}
    </h4>

    <USkeleton v-if="loading && !phases" class="h-28" />
    <BaseEmptyState
      v-else-if="error"
      :message="t('clients.adherence.error')"
      icon="i-lucide-triangle-alert"
    />
    <BaseEmptyState
      v-else-if="!phases?.length"
      :message="t('clients.adherence.empty')"
      icon="i-lucide-calendar-off"
    />
    <div v-else class="space-y-3">
      <article
        v-for="phase in phases"
        :key="phase.routineId"
        class="border-default rounded-md border p-4"
      >
        <p class="text-highlighted text-sm font-semibold">
          {{ phase.name }}
          <span class="text-dimmed font-normal">
            · {{ t('clients.adherence.target', phase.daysPerWeek) }}
          </span>
        </p>
        <ul class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <li
            v-for="week in phase.weeks"
            :key="week.start"
            class="bg-elevated rounded-md px-3 py-2"
          >
            <p class="text-dimmed text-xs">{{ weekRange(week) }}</p>
            <p
              class="text-sm font-semibold tabular-nums"
              :class="week.trainedDays >= phase.daysPerWeek ? 'text-success' : 'text-default'"
            >
              {{
                t('clients.adherence.week', { trained: week.trainedDays, days: phase.daysPerWeek })
              }}
              <span v-if="week.current" class="text-dimmed text-xs font-normal">
                · {{ t('clients.adherence.current') }}
              </span>
            </p>
          </li>
        </ul>
      </article>
    </div>
  </section>
</template>
