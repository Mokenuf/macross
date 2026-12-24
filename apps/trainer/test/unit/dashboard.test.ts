import { describe, expect, it } from 'vitest'

import type { DashboardClient, DashboardRoutine } from '../../server/utils/dashboard'
import { buildRenewals } from '../../server/utils/dashboard'

function makeClient(fullName: string): DashboardClient {
  return { id: fullName, fullName, nanoId: `nano-${fullName}`, avatarUrl: null }
}

// Una serie por semana, dos semanas: `done` es cuántas cerró.
function makeRoutine(client: DashboardClient, done: number): DashboardRoutine {
  const weeks = [1, 2]
  return {
    clientId: client.id,
    name: `Fase de ${client.fullName}`,
    nanoId: `fase-${client.fullName}`,
    weeks: weeks.length,
    days: [
      {
        blocks: [
          {
            schemes: weeks.map(weekNumber => ({ weekNumber, sets: 1 })),
            exercises: [
              {
                optional: false,
                schemes: weeks.map(weekNumber => ({
                  weekNumber,
                  logs: weekNumber <= done ? [{ completed: true }] : [],
                })),
              },
            ],
          },
        ],
      },
    ],
  }
}

describe('buildRenewals', () => {
  const ana = makeClient('Ana')
  const beto = makeClient('Beto')
  const caro = makeClient('Caro')

  it('ordena por urgencia: terminadas, sin fase, por vencer', () => {
    const rows = buildRenewals(
      [ana, beto, caro],
      [makeRoutine(ana, 1), makeRoutine(caro, 2)],
      [beto.id],
    )

    expect(rows.map(row => [row.client.fullName, row.status])).toEqual([
      ['Caro', 'finished'],
      ['Beto', 'unassigned'],
      ['Ana', 'expiring'],
    ])
  })

  it('con el mismo estado ordena por nombre', () => {
    const rows = buildRenewals([caro, ana], [makeRoutine(caro, 2), makeRoutine(ana, 2)], [])

    expect(rows.map(row => row.client.fullName)).toEqual(['Ana', 'Caro'])
  })

  it('una fase en curso no aparece', () => {
    expect(buildRenewals([ana], [makeRoutine(ana, 0)], [])).toEqual([])
  })

  it('un cliente cuya fase creó otro no figura como sin fase', () => {
    expect(buildRenewals([ana], [], [])).toEqual([])
  })

  it('la fase de un cliente dado de baja no aparece', () => {
    expect(buildRenewals([], [makeRoutine(ana, 2)], [])).toEqual([])
  })
})
