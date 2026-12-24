import { findPlanCursor, isDayDone, routineProgress } from '@macross/shared'

export function usePlanCursor() {
  const { routine } = useGetActiveRoutine()

  // Override de sesión: sin salida manual, abandonar un día a mitad clava la fase en esa semana.
  const override = useState<number | null>('plan-week', () => null)

  const cursor = computed(() => findPlanCursor(routine.value))

  const isPhaseDone = computed(() => !!routine.value?.days?.length && cursor.value === null)

  // Desde la última semana y no recién al terminar: un obligatorio salteado deja la fase sin completar.
  const isPhaseClosing = computed(() => {
    const phase = routine.value
    if (!phase?.days) return false
    return routineProgress({ weeks: phase.weeks, days: phase.days }).status !== 'ongoing'
  })

  const currentWeek = computed(() => cursor.value?.week ?? routine.value?.weeks ?? 1)

  const week = computed(() => {
    const weeks = routine.value?.weeks ?? 1
    const chosen = override.value
    if (chosen !== null && chosen >= 1 && chosen <= weeks) return chosen
    return currentWeek.value
  })

  // La sesión fija su semana al registrar: la última serie de la semana mueve el cursor, y sin esto
  // el "siguiente paso" y el "Después:" saltaban a la semana siguiente en vez de cerrar el día.
  const pinned = useState<number | null>('plan-session-week', () => null)
  const sessionWeek = computed(() => pinned.value ?? week.value)

  const suggestedDay = computed(
    () => routine.value?.days?.find(day => !isDayDone(day, week.value)) ?? null,
  )

  function setWeek(value: number) {
    override.value = value
  }

  function pinSessionWeek() {
    pinned.value = sessionWeek.value
  }

  function releaseSessionWeek() {
    pinned.value = null
  }

  return {
    currentWeek,
    isPhaseClosing,
    isPhaseDone,
    pinSessionWeek,
    releaseSessionWeek,
    sessionWeek,
    setWeek,
    suggestedDay,
    week,
  }
}
