import type { Dashboard } from '@macross/shared'

export function useGetDashboard() {
  const { data, pending, refresh, error } = useFetch<Dashboard>('/api/dashboard', {
    key: 'dashboard',
  })

  return { dashboard: data, loading: pending, refresh, error }
}
