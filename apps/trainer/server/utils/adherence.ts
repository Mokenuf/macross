import type { AdherencePhase } from '@macross/shared'
import { eachWeekOfInterval, format, parseISO, startOfWeek } from 'date-fns'

export type TrainingDays = {
  routineId: string
  routineName: string
  routineCreatedAt: string
  daysPerWeek: number
  active: boolean
  // YYYY-MM-DD, ya en hora de Argentina.
  trainingDays: string[]
}

const WEEK = { weekStartsOn: 1 } as const

function weekStart(day: string) {
  return format(startOfWeek(parseISO(day), WEEK), 'yyyy-MM-dd')
}

// La misma zona que client_training_days: el server corre en UTC y a las 21 ya sería mañana.
export function todayInArgentina(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(now)
}

// Semanas de calendario y no de la fase: la semana de la fase no avanza hasta completar sus días, así
// que siempre daría cumplida.
export function buildAdherence(
  rows: TrainingDays[],
  today: string,
): Omit<AdherencePhase, 'clientFeedback'>[] {
  const currentWeek = weekStart(today)
  const phases = rows.toSorted((a, b) => b.routineCreatedAt.localeCompare(a.routineCreatedAt))

  const daysByWeek = new Map<string, Set<string>>()
  // La semana en que se cambia de fase es de la más nueva: es la primera que la reclama.
  const ownerByWeek = new Map<string, string>()
  for (const phase of phases) {
    for (const day of phase.trainingDays) {
      const week = weekStart(day)
      daysByWeek.set(week, (daysByWeek.get(week) ?? new Set()).add(day))
      if (!ownerByWeek.has(week)) ownerByWeek.set(week, phase.routineId)
    }
  }

  return phases
    .map(phase => {
      const owned = [...ownerByWeek]
        .filter(([, owner]) => owner === phase.routineId)
        .map(([week]) => week)
        .toSorted()
      const first = owned[0]
      const last = phase.active ? currentWeek : owned.at(-1)

      // Las semanas del medio sin entrenar van en 0. Entre una fase y otra no: no se sabe si tenía qué hacer.
      const weeks =
        first && last
          ? eachWeekOfInterval({ start: parseISO(first), end: parseISO(last) }, WEEK)
              .map(date => format(date, 'yyyy-MM-dd'))
              .filter(week => (ownerByWeek.get(week) ?? phase.routineId) === phase.routineId)
          : []

      return {
        routineId: phase.routineId,
        name: phase.routineName,
        daysPerWeek: phase.daysPerWeek,
        weeks: weeks.map(start => ({
          start,
          trainedDays: daysByWeek.get(start)?.size ?? 0,
          current: start === currentWeek,
        })),
      }
    })
    .filter(phase => phase.weeks.length > 0)
}
