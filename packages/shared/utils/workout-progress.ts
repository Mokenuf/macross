// Lo mínimo que la regla necesita: el client pasa el árbol completo y el PATCH del trainer uno
// recortado, con los logs borrados adentro.
type ProgressLog = { completed: boolean; deletedAt?: string | null }
type ProgressScheme = { weekNumber: number; logs?: ProgressLog[] | null }
type ProgressBlockScheme = { weekNumber: number; sets: number }
type ProgressExercise = { optional: boolean; schemes: ProgressScheme[] }
type ProgressBlock = { schemes: ProgressBlockScheme[]; exercises: ProgressExercise[] }
type ProgressDay = { blocks: ProgressBlock[] }

// Sin fallback a otra semana: los logs irían contra sus filas y le pisarían el historial.
export function schemeForWeek<S extends { weekNumber: number }>(
  exercise: { schemes: S[] },
  week: number,
) {
  return exercise.schemes.find(scheme => scheme.weekNumber === week) ?? null
}

export function blockSchemeForWeek<S extends ProgressBlockScheme>(
  block: { schemes: S[] },
  week: number,
) {
  return block.schemes.find(scheme => scheme.weekNumber === week) ?? null
}

// Una fila de log por serie (índice único), así que contar las completadas alcanza.
export function completedLogCount(scheme: { logs?: ProgressLog[] | null }) {
  return (scheme.logs ?? []).filter(log => log.completed && !log.deletedAt).length
}

export function completedSetCount(exercise: { schemes: ProgressScheme[] }, week: number) {
  const scheme = schemeForWeek(exercise, week)
  return scheme ? completedLogCount(scheme) : 0
}

// Un ejercicio sin prescripción para esa semana no pertenece a esa semana: no se muestra ni la
// traba. Es lo que deja que un ejercicio cambiado a mitad de fase arranque en la semana en curso
// sin volver "incompletas" las semanas que el cliente ya cerró.
export function weekBlocks<B extends ProgressBlock>(day: { blocks: B[] }, week: number): B[] {
  return day.blocks
    .filter(block => blockSchemeForWeek(block, week))
    .map(block => ({
      ...block,
      exercises: block.exercises.filter(exercise => schemeForWeek(exercise, week)),
    }))
    .filter(block => block.exercises.length > 0)
}

export function isExerciseDone(
  block: { schemes: ProgressBlockScheme[] },
  exercise: { schemes: ProgressScheme[] },
  week: number,
) {
  const rounds = blockSchemeForWeek(block, week)
  return (
    !!rounds && !!schemeForWeek(exercise, week) && completedSetCount(exercise, week) >= rounds.sets
  )
}

export function isDayDone(day: ProgressDay, week: number) {
  const slots = weekBlocks(day, week).flatMap(block =>
    block.exercises.map(exercise => ({ block, exercise })),
  )
  if (!slots.length) return true

  // Un opcional sin hacer no traba el día; si fueran todos opcionales, nacería "completado".
  const required = slots.filter(({ exercise }) => !exercise.optional)
  return (required.length ? required : slots).every(({ block, exercise }) =>
    isExerciseDone(block, exercise, week),
  )
}

export function isWeekDone(routine: { days?: ProgressDay[] } | null | undefined, week: number) {
  const days = routine?.days
  return !!days?.length && days.every(day => isDayDone(day, week))
}

// La fase es una cola de sesiones por (semana, día) y la posición es la primera sin completar.
export function findPlanCursor<D extends ProgressDay>(
  routine: { weeks: number; days?: D[] } | null | undefined,
) {
  const days = routine?.days
  if (!routine || !days?.length) return null

  for (let week = 1; week <= routine.weeks; week++) {
    for (const day of days) {
      if (!isDayDone(day, week)) return { week, day }
    }
  }

  return null
}

export type RoutineProgressStatus = 'ongoing' | 'expiring' | 'finished'

// "Por vencer" es por progreso y no por fecha: una fase de 4 semanas puede llevar más de 4.
export function routineProgress(routine: { weeks: number; days: ProgressDay[] }): {
  status: RoutineProgressStatus
  week: number
} {
  const { days, weeks } = routine
  const allWeeks = Array.from({ length: weeks }, (_, i) => i + 1)

  // Sin nada prescripto el cursor da null, igual que una fase terminada.
  const hasExercises = allWeeks.some(week => days.some(day => weekBlocks(day, week).length > 0))
  if (!hasExercises) return { status: 'ongoing', week: 1 }

  const cursor = findPlanCursor(routine)
  if (!cursor) return { status: 'finished', week: weeks }

  // Un obligatorio salteado clava el cursor en esa semana aunque el cliente ya entrene la última.
  const trainedWeeks = allWeeks.filter(week =>
    days.some(day =>
      weekBlocks(day, week).some(block =>
        block.exercises.some(exercise => completedSetCount(exercise, week) > 0),
      ),
    ),
  )
  const week = Math.max(cursor.week, ...trainedWeeks)
  return { status: week === weeks ? 'expiring' : 'ongoing', week }
}
