import type { TrackingRow, TrackingWeek } from '@macross/shared'
import { format, parseISO, startOfWeek, subWeeks } from 'date-fns'

import type { TrainingDays } from './adherence'
import { buildAdherence } from './adherence'

const TRACKED_WEEKS = 4

export type TrackingClient = TrackingRow['client']
export type ActiveRoutine = { clientId: string | null; name: string }

export function trackedWeeks(today: string): string[] {
  const current = startOfWeek(parseISO(today), { weekStartsOn: 1 })
  return Array.from({ length: TRACKED_WEEKS }, (_, i) =>
    format(subWeeks(current, TRACKED_WEEKS - 1 - i), 'yyyy-MM-dd'),
  )
}

export function buildTracking(
  clients: TrackingClient[],
  activeRoutines: ActiveRoutine[],
  trainingDays: ({ clientId: string } & TrainingDays)[],
  today: string,
): TrackingRow[] {
  const nameByClient = new Map(activeRoutines.map(routine => [routine.clientId, routine.name]))
  const daysByClient = Map.groupBy(trainingDays, row => row.clientId)
  const weeks = trackedWeeks(today)

  return clients.map(client => {
    const phases = daysByClient.get(client.id) ?? []
    const byWeek = new Map<string, TrackingWeek>(
      buildAdherence(phases, today).flatMap(({ daysPerWeek, weeks: phaseWeeks }) =>
        phaseWeeks.map(({ start, trainedDays }) => [start, { trainedDays, daysPerWeek }] as const),
      ),
    )

    return {
      client,
      // La creada por otro no se lee de `routines` (RLS), pero viene con sus días entrenados.
      routineName:
        nameByClient.get(client.id) ?? phases.find(phase => phase.active)?.routineName ?? null,
      weeks: weeks.map(week => byWeek.get(week) ?? null),
    }
  })
}
