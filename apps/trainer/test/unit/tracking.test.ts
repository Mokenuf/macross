import { describe, expect, it } from 'vitest'

import type { TrackingClient } from '../../server/utils/tracking'
import { buildTracking, trackedWeeks } from '../../server/utils/tracking'

// Jueves; su semana arranca el lunes 21.
const TODAY = '2026-12-24'

function makeClient(id: string, fullName = id): TrackingClient {
  return { id, fullName, nanoId: id, avatarUrl: null, trainer: null }
}

function makeDays(overrides: Partial<Parameters<typeof buildTracking>[2][number]> = {}) {
  return {
    clientId: 'ana',
    routineId: 'fase-1',
    routineName: 'Fase 1',
    routineCreatedAt: '2026-10-01T12:00:00.000Z',
    daysPerWeek: 4,
    active: true,
    trainingDays: [],
    ...overrides,
  }
}

describe('trackedWeeks', () => {
  it('son las últimas 4 semanas, la actual al final', () => {
    expect(trackedWeeks(TODAY)).toEqual(['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'])
  })

  it('el domingo todavía es de la semana que arrancó el lunes anterior', () => {
    expect(trackedWeeks('2026-12-27').at(-1)).toBe('2026-12-21')
  })
})

describe('buildTracking', () => {
  it('quien dejó de entrenar hace más de 4 semanas figura en 0, no vacío', () => {
    const [row] = buildTracking(
      [makeClient('ana')],
      [],
      [makeDays({ trainingDays: ['2026-10-05'] })],
      TODAY,
    )

    expect(row?.weeks).toEqual(
      Array.from({ length: 4 }, () => ({ trainedDays: 0, daysPerWeek: 4 })),
    )
  })

  it('cada semana se mide contra los días de su propia fase', () => {
    const [row] = buildTracking(
      [makeClient('ana')],
      [{ clientId: 'ana', name: 'Fase 2' }],
      [
        makeDays({ active: false, trainingDays: ['2026-12-01', '2026-12-08'] }),
        makeDays({
          routineId: 'fase-2',
          routineName: 'Fase 2',
          routineCreatedAt: '2026-12-14T12:00:00.000Z',
          daysPerWeek: 2,
          trainingDays: ['2026-12-15', '2026-12-22'],
        }),
      ],
      TODAY,
    )

    expect(row?.routineName).toBe('Fase 2')
    expect(row?.weeks).toEqual([
      { trainedDays: 1, daysPerWeek: 4 },
      { trainedDays: 1, daysPerWeek: 4 },
      { trainedDays: 1, daysPerWeek: 2 },
      { trainedDays: 1, daysPerWeek: 2 },
    ])
  })

  it('las semanas anteriores a la primera sesión quedan vacías', () => {
    const [row] = buildTracking(
      [makeClient('ana')],
      [],
      [makeDays({ trainingDays: ['2026-12-15'] })],
      TODAY,
    )

    expect(row?.weeks.map(week => week?.trainedDays ?? null)).toEqual([null, null, 1, 0])
  })

  it('un cliente sin entrenamientos también figura, en el orden en que vino', () => {
    const rows = buildTracking(
      [makeClient('beto', 'Beto'), makeClient('ana', 'Ana')],
      [{ clientId: 'beto', name: 'Fase nueva' }],
      [makeDays({ trainingDays: ['2026-12-22'] })],
      TODAY,
    )

    expect(rows.map(row => [row.client.fullName, row.routineName, row.weeks.at(-1)])).toEqual([
      ['Beto', 'Fase nueva', null],
      ['Ana', 'Fase 1', { trainedDays: 1, daysPerWeek: 4 }],
    ])
  })
})
