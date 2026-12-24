import type { ApiError, Routine, RoutineFeedback } from '@macross/shared'
import type { FetchError } from 'ofetch'

export function useGetActiveRoutine() {
  // deep: true porque el registro de series parchea el árbol en memoria y el default de Nuxt 4 es
  // shallowRef, con el que esa mutación no re-renderiza.
  const { data, pending, refresh, error } = useFetch<Routine | null>('/api/plan', {
    key: 'plan',
    deep: true,
  })

  return {
    routine: data,
    loading: pending,
    refresh,
    error,
  }
}

export function useSaveFeedback() {
  const { routine } = useGetActiveRoutine()
  const { t } = useI18n()
  const pending = ref(false)
  const toast = useToast()

  async function save(routineId: string, feedback: string) {
    pending.value = true
    try {
      const saved = await $fetch<RoutineFeedback>('/api/plan/feedback', {
        method: 'PUT',
        body: { routineId, feedback },
      })
      if (routine.value?.id === routineId) Object.assign(routine.value, saved)
    } catch (e) {
      const error = e as FetchError<ApiError>
      toast.add({
        title: t('plan.feedback.error'),
        description: error.data?.statusMessage ?? undefined,
        color: 'error',
      })
    } finally {
      pending.value = false
    }
  }

  return { save, pending }
}
