<script setup lang="ts">
import type { DashboardRenewal } from '@macross/shared'
import type { DropdownMenuItem } from '@nuxt/ui'

interface RenewalRowProps {
  renewal: DashboardRenewal
}

const { renewal } = defineProps<RenewalRowProps>()

const { t } = useI18n()

const actions = computed<DropdownMenuItem[]>(() => [
  {
    label: t('common.actions.view'),
    icon: 'i-lucide-eye',
    to: `/clients/${renewal.client.nanoId}`,
  },
  renewal.routine
    ? {
        label: t('dashboard.renew'),
        icon: 'i-lucide-refresh-cw',
        to: `/routines/add?from=${renewal.routine.nanoId}`,
      }
    : {
        label: t('dashboard.create'),
        icon: 'i-lucide-plus',
        to: `/routines/add?client=${renewal.client.nanoId}`,
      },
])

const STATUS_COLORS = { finished: 'primary', unassigned: 'neutral', expiring: 'warning' } as const
</script>

<template>
  <li class="flex items-center gap-4 px-4 py-3">
    <BasePerson
      :name="renewal.client.fullName"
      :avatar-url="renewal.client.avatarUrl"
      class="min-w-0 flex-1"
    >
      <template v-if="renewal.routine" #subtitle>
        <p class="text-dimmed truncate text-xs">
          {{ renewal.routine.name }} ·
          {{ t('dashboard.week', { week: renewal.routine.week, weeks: renewal.routine.weeks }) }}
        </p>
      </template>
    </BasePerson>
    <BaseBadge
      :color="STATUS_COLORS[renewal.status]"
      :label="t(`dashboard.status.${renewal.status}`)"
      shape="pill"
    />
    <UDropdownMenu :items="actions" :content="{ align: 'end' }">
      <UButton
        :aria-label="`${t('common.actions.more')}: ${renewal.client.fullName}`"
        icon="i-lucide-ellipsis-vertical"
        color="neutral"
        variant="ghost"
      />
    </UDropdownMenu>
  </li>
</template>
