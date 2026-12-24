type QueryValue = string | number | string[]

export function useQueryFilters<T extends Record<string, QueryValue>>(defaults: T) {
  const states = Object.entries(defaults).map(
    ([key, value]) => [key, useQueryState<QueryValue>(key, value)] as const,
  )
  const page = states.find(([key]) => key === 'page')?.[1]

  // Cambiar un filtro vuelve a la página 1: la actual puede no existir en el resultado nuevo.
  const entries = states.map(([key, state]) => {
    if (!page || state === page) return [key, state] as const
    const filter = computed<QueryValue>({
      get: () => state.value,
      set: value => {
        state.value = value
        page.value = 1
      },
    })
    return [key, filter] as const
  })

  return Object.fromEntries(entries) as {
    [K in keyof T]: WritableComputedRef<T[K]>
  }
}
