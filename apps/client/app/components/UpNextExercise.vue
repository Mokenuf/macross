<script setup lang="ts">
import { schemeForWeek } from '@macross/shared'

import type { UpNextItem } from '@/utils/workout-progress'

type UpNextExerciseProps = UpNextItem

const { exercise, session } = defineProps<UpNextExerciseProps>()

const { lastWorkout, loading } = useGetLastWorkout(() => session)
const { localizedName } = useLocalizedName()
const { t } = useI18n()

const scheme = computed(() => schemeForWeek(exercise, session.weekNumber))

const amount = computed(() => {
  if (!scheme.value) return ''
  const { unit } = exercise.exercise
  return formatAmount(scheme.value.reps, localizedName(unit), unit.kind)
})

// Si el bloque quedó empezado, lo de hoy le gana a la vez pasada, igual que en la interna.
const todayWeight = computed(() => scheme.value?.logs?.at(-1)?.weightKg ?? null)
const lastWeight = computed(() => lastWorkout.value?.weightKg ?? null)

const weightLabel = computed(() => {
  if (todayWeight.value !== null) return `${todayWeight.value} kg`
  if (loading.value) return '—'
  if (lastWeight.value !== null) return `${lastWeight.value} kg`
  if (lastWorkout.value?.weightKg === null) return t('plan.upNext.noWeight')
  return t('plan.exercise.noRecord')
})
</script>

<template>
  <li class="border-default flex items-center gap-3 border-b py-3 last:border-b-0">
    <div class="min-w-0 flex-1">
      <p class="text-default font-semibold">{{ localizedName(exercise.exercise) }}</p>
      <p class="text-muted text-sm">{{ amount }}</p>
    </div>
    <div class="shrink-0 text-right">
      <p class="font-logo text-macross-gold text-2xl leading-none tabular-nums">
        {{ weightLabel }}
      </p>
      <p v-if="todayWeight === null && lastWeight !== null" class="text-dimmed mt-1 text-xs">
        {{ t('plan.exercise.lastTime') }}
      </p>
    </div>
  </li>
</template>
