import {
  defaultPagination,
  type ApiError,
  type BaseResponse,
  type CreateRoutine,
  type Pagination,
  type Routine,
  type RoutineFilters,
  type TemplateFilters,
  type UpdateRoutine,
} from '@macross/shared'
import type { FetchError } from 'ofetch'

// Un template es una rutina (mismos endpoints), pero vive en su propia sección: cambia a dónde se
// vuelve, qué listado se refresca y cómo se llama en los toasts.
interface RoutineScopeOptions {
  template?: boolean
}

function routineScope({ template = false }: RoutineScopeOptions = {}) {
  return template
    ? ({ key: 'templates', path: '/templates', ns: 'templates' } as const)
    : ({ key: 'routines', path: '/routines', ns: 'routines' } as const)
}

export function useGetRoutineList() {
  const filters = useQueryFilters<RoutineFilters>({
    page: 1,
    limit: 20,
    search: '',
    clientId: '',
    status: 'active',
    sort: 'createdAt',
    order: 'desc',
  })

  const { data, pending, refresh, error } = useFetch<BaseResponse<Routine>>('/api/routines', {
    key: 'routines',
    query: filters,
  })

  const routines = computed<Routine[]>(() => data.value?.rows ?? [])
  const pagination = computed<Pagination>(() => data.value?.pagination ?? defaultPagination)
  const counts = computed(() => data.value?.counts)

  return {
    routines,
    pagination,
    counts,
    loading: pending,
    refresh,
    error,
    ...filters,
  }
}

export function useGetTemplateList() {
  const filters = useQueryFilters<TemplateFilters>({
    page: 1,
    limit: 20,
    search: '',
    daysPerWeek: '',
    sort: 'createdAt',
    order: 'desc',
  })

  const { data, pending, refresh, error } = useFetch<BaseResponse<Routine>>('/api/routines', {
    key: 'templates',
    query: { ...filters, template: true },
  })

  const templates = computed<Routine[]>(() => data.value?.rows ?? [])
  const pagination = computed<Pagination>(() => data.value?.pagination ?? defaultPagination)
  const counts = computed(() => data.value?.counts)

  return {
    templates,
    pagination,
    counts,
    loading: pending,
    refresh,
    error,
    ...filters,
  }
}

export function useGetRoutine(nanoId: string) {
  const { data, pending, refresh, error } = useFetch<Routine>(`/api/routines/${nanoId}`, {
    key: `routine-${nanoId}`,
  })

  return { routine: data, loading: pending, refresh, error }
}

export function useCreateRoutine(options?: RoutineScopeOptions) {
  const { t } = useI18n()
  const pending = ref(false)
  const toast = useToast()
  const scope = routineScope(options)

  async function create(input: CreateRoutine) {
    pending.value = true
    try {
      await $fetch('/api/routines', { method: 'POST', body: input })
      await refreshNuxtData(scope.key)
      await navigateTo(scope.path)
      toast.add({ title: t(`${scope.ns}.toasts.created`), color: 'success' })
    } catch (e) {
      toast.add({
        title: t('common.toasts.error'),
        description:
          (e as FetchError<ApiError>).data?.statusMessage ?? t(`${scope.ns}.toasts.createError`),
        color: 'error',
      })
    } finally {
      pending.value = false
    }
  }

  return { create, pending }
}

export function useUpdateRoutine(options?: RoutineScopeOptions) {
  const { t } = useI18n()
  const pending = ref(false)
  const toast = useToast()
  const scope = routineScope(options)

  async function update(nanoId: string, input: UpdateRoutine) {
    pending.value = true
    try {
      await $fetch(`/api/routines/${nanoId}`, { method: 'PATCH', body: input })
      await refreshNuxtData(scope.key)
      await navigateTo(scope.path)
      toast.add({ title: t(`${scope.ns}.toasts.updated`), color: 'success' })
    } catch (e) {
      toast.add({
        title: t('common.toasts.error'),
        description:
          (e as FetchError<ApiError>).data?.statusMessage ?? t(`${scope.ns}.toasts.updateError`),
        color: 'error',
      })
    } finally {
      pending.value = false
    }
  }

  return { update, pending }
}

export function useDeleteRoutine(options?: RoutineScopeOptions) {
  const { t } = useI18n()
  const pending = ref(false)
  const toast = useToast()
  const scope = routineScope(options)

  async function remove(nanoId: string) {
    pending.value = true
    try {
      await $fetch(`/api/routines/${nanoId}`, { method: 'DELETE' })
      await refreshNuxtData(scope.key)
      toast.add({ title: t(`${scope.ns}.toasts.deleted`), color: 'success' })
    } catch (e) {
      toast.add({
        title: t('common.toasts.error'),
        description:
          (e as FetchError<ApiError>).data?.statusMessage ?? t(`${scope.ns}.toasts.deleteError`),
        color: 'error',
      })
    } finally {
      pending.value = false
    }
  }

  return { remove, pending }
}

export function useDeactivateRoutine() {
  const { t } = useI18n()
  const pending = ref(false)
  const toast = useToast()

  async function deactivate(nanoId: string) {
    pending.value = true
    try {
      await $fetch(`/api/routines/${nanoId}/deactivate`, { method: 'POST' })
      await refreshNuxtData('routines')
      toast.add({ title: t('routines.toasts.deactivated'), color: 'success' })
    } catch (e) {
      toast.add({
        title: t('common.toasts.error'),
        description:
          (e as FetchError<ApiError>).data?.statusMessage ?? t('routines.toasts.deactivateError'),
        color: 'error',
      })
    } finally {
      pending.value = false
    }
  }

  return { deactivate, pending }
}

export function useActivateRoutine() {
  const { t } = useI18n()
  const pending = ref(false)
  const toast = useToast()

  async function activate(nanoId: string) {
    pending.value = true
    try {
      await $fetch(`/api/routines/${nanoId}/activate`, { method: 'POST' })
      await refreshNuxtData('routines')
      toast.add({ title: t('routines.toasts.activated'), color: 'success' })
    } catch (e) {
      toast.add({
        title: t('common.toasts.error'),
        description:
          (e as FetchError<ApiError>).data?.statusMessage ?? t('routines.toasts.activateError'),
        color: 'error',
      })
    } finally {
      pending.value = false
    }
  }

  return { activate, pending }
}
