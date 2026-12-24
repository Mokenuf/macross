<script setup lang="ts">
import type { DashboardRenewal } from '@macross/shared'

interface RenewalRowProps {
  renewal: DashboardRenewal
}

const { renewal } = defineProps<RenewalRowProps>()

const { t } = useI18n()

const action = computed(() =>
  renewal.routine
    ? { label: t('dashboard.renew'), to: `/routines/add?from=${renewal.routine.nanoId}` }
    : { label: t('dashboard.create'), to: `/routines/add?client=${renewal.client.nanoId}` },
)

const STATUS_COLORS = { finished: 'primary', unassigned: 'neutral', expiring: 'warning' } as const
</script>

<template>
  <li class="flex items-center gap-4 px-4 py-3">
    <NuxtLink :to="`/clients/${renewal.client.nanoId}`" class="min-w-0 flex-1">
      <BasePerson :name="renewal.client.fullName" :avatar-url="renewal.client.avatarUrl">
        <template v-if="renewal.routine" #subtitle>
          <p class="text-dimmed truncate text-xs">
            {{ renewal.routine.name }} ·
            {{ t('dashboard.week', { week: renewal.routine.week, weeks: renewal.routine.weeks }) }}
          </p>
        </template>
      </BasePerson>
    </NuxtLink>
    <BaseBadge
      :color="STATUS_COLORS[renewal.status]"
      :label="t(`dashboard.status.${renewal.status}`)"
      shape="pill"
    />
    <UButton
      :label="action.label"
      :to="action.to"
      :aria-label="`${action.label}: ${renewal.client.fullName}`"
      color="neutral"
      variant="outline"
      size="sm"
      class="w-28 justify-center"
    />
  </li>
</template>
