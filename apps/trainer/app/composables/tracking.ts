import {
  defaultPagination,
  type Pagination,
  type TrackingFilters,
  type TrackingResponse,
  type TrackingRow,
} from '@macross/shared'

export function useGetTrackingList() {
  const filters = useQueryFilters<TrackingFilters>({
    page: 1,
    limit: 20,
    search: '',
    trainerId: '',
  })

  const { data, pending, refresh, error } = useFetch<TrackingResponse>('/api/tracking', {
    key: 'tracking',
    query: filters,
  })

  const rows = computed<TrackingRow[]>(() => data.value?.rows ?? [])
  const weeks = computed<string[]>(() => data.value?.weeks ?? [])
  const pagination = computed<Pagination>(() => data.value?.pagination ?? defaultPagination)

  return { rows, weeks, pagination, loading: pending, refresh, error, ...filters }
}
