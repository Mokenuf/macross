<script setup lang="ts">
definePageMeta({
  layout: 'admin',
  middleware: 'auth',
  title: 'nav.dashboard',
})

const { dashboard, error, loading } = useGetDashboard()
const { data: user } = useGetMe()
const { t } = useI18n()

const firstName = computed(() => user.value?.fullName?.split(' ')[0] ?? '')
</script>

<template>
  <div class="space-y-6">
    <BasePageHead v-if="user" :title="t('dashboard.greeting', { name: firstName })" />

    <template v-if="dashboard">
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <BaseKPI
          :label="t('dashboard.kpis.activeClients')"
          :value="dashboard.counts.activeClients"
          color="primary"
        />
        <BaseKPI :label="t('dashboard.kpis.totalClients')" :value="dashboard.counts.totalClients" />
        <BaseKPI
          :label="t('dashboard.kpis.expiring')"
          :value="dashboard.counts.expiring"
          color="warning"
        />
        <BaseKPI :label="t('dashboard.kpis.finished')" :value="dashboard.counts.finished" />
      </div>

      <section aria-labelledby="renewals-title">
        <h4
          id="renewals-title"
          class="text-dimmed mb-2 text-[11px] font-semibold tracking-widest uppercase"
        >
          {{ t('dashboard.renewals') }}
        </h4>
        <ul
          v-if="dashboard.renewals.length"
          class="border-default divide-default divide-y rounded-md border"
        >
          <RenewalRow
            v-for="renewal in dashboard.renewals"
            :key="renewal.client.id"
            :renewal="renewal"
          />
        </ul>
        <BaseEmptyState v-else :message="t('dashboard.empty')" icon="i-lucide-circle-check" />
      </section>
    </template>

    <BaseEmptyState
      v-else-if="error"
      :message="t('dashboard.error')"
      icon="i-lucide-triangle-alert"
    />
    <div v-else-if="loading" class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <USkeleton v-for="i in 4" :key="i" class="h-28" />
    </div>
  </div>
</template>
