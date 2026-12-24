import type { DashboardRenewal } from '@macross/shared'
import { RenewalStatuses, routineProgress } from '@macross/shared'

export type DashboardClient = DashboardRenewal['client']

export type DashboardRoutine = {
  clientId: string | null
  name: string
  nanoId: string
} & Parameters<typeof routineProgress>[0]

// Primero quien hoy no tiene qué entrenar.
const URGENCY = [RenewalStatuses.finished, RenewalStatuses.unassigned, RenewalStatuses.expiring]

export function buildRenewals(
  clients: DashboardClient[],
  routines: DashboardRoutine[],
  unassignedIds: string[],
): DashboardRenewal[] {
  const routineByClient = new Map(routines.map(routine => [routine.clientId, routine]))
  const unassigned = new Set(unassignedIds)

  return clients
    .flatMap((client): DashboardRenewal[] => {
      if (unassigned.has(client.id))
        return [{ status: RenewalStatuses.unassigned, client, routine: null }]

      // Con fase pero sin fila: la creó otro y la RLS no la muestra.
      const routine = routineByClient.get(client.id)
      if (!routine) return []

      const { status, week } = routineProgress(routine)
      if (status === 'ongoing') return []

      const { name, nanoId, weeks } = routine
      return [{ status, client, routine: { name, nanoId, weeks, week } }]
    })
    .toSorted(
      (a, b) =>
        URGENCY.indexOf(a.status) - URGENCY.indexOf(b.status) ||
        a.client.fullName.localeCompare(b.client.fullName),
    )
}
