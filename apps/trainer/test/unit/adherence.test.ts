import { describe, expect, it } from 'vitest'

import type { TrainingDays } from '../../server/utils/adherence'
import { buildAdherence, todayInArgentina } from '../../server/utils/adherence'

function makePhase(overrides: Partial<TrainingDays> = {}): TrainingDays {
  return {
    routineId: 'fase-1',
    routineName: 'Fase 1',
    routineCreatedAt: '2026-11-30T12:00:00.000Z',
    daysPerWeek: 4,
    active: false,
    trainingDays: [],
    ...overrides,
  }
}

// El 2026-12-07 es lunes.
const TODAY = '2026-12-24'

describe('buildAdherence', () => {
  it('agrupa de lunes a domingo', () => {
    const [phase] = buildAdherence(
      [makePhase({ trainingDays: ['2026-12-07', '2026-12-13', '2026-12-14'] })],
      TODAY,
    )

    expect(phase?.weeks).toEqual([
      { start: '2026-12-07', trainedDays: 2, current: false },
      { start: '2026-12-14', trainedDays: 1, current: false },
    ])
  })

  it('una semana del medio sin entrenar va en 0', () => {
    const [phase] = buildAdherence(
      [makePhase({ trainingDays: ['2026-12-01', '2026-12-15'] })],
      TODAY,
    )

    expect(phase?.weeks.map(week => week.trainedDays)).toEqual([1, 0, 1])
  })

  it('la fase activa llega hasta la semana en curso aunque haya dejado de entrenar', () => {
    const [phase] = buildAdherence(
      [makePhase({ active: true, trainingDays: ['2026-12-08'] })],
      TODAY,
    )

    expect(phase?.weeks).toEqual([
      { start: '2026-12-07', trainedDays: 1, current: false },
      { start: '2026-12-14', trainedDays: 0, current: false },
      { start: '2026-12-21', trainedDays: 0, current: true },
    ])
  })

  it('la semana en que cambia de fase sale una vez, entera, en la nueva', () => {
    const phases = buildAdherence(
      [
        makePhase({ trainingDays: ['2026-12-01', '2026-12-07', '2026-12-09'] }),
        makePhase({
          routineId: 'fase-2',
          routineName: 'Fase 2',
          routineCreatedAt: '2026-12-10T12:00:00.000Z',
          trainingDays: ['2026-12-09', '2026-12-11'],
        }),
      ],
      TODAY,
    )

    expect(phases.map(phase => [phase.name, phase.weeks])).toEqual([
      ['Fase 2', [{ start: '2026-12-07', trainedDays: 3, current: false }]],
      ['Fase 1', [{ start: '2026-11-30', trainedDays: 1, current: false }]],
    ])
  })

  it('el descanso entre dos fases no cuenta como faltar', () => {
    const phases = buildAdherence(
      [
        makePhase({ trainingDays: ['2026-12-01'] }),
        makePhase({
          routineId: 'fase-2',
          routineCreatedAt: '2026-12-20T12:00:00.000Z',
          trainingDays: ['2026-12-21'],
        }),
      ],
      TODAY,
    )

    expect(phases.flatMap(phase => phase.weeks.map(week => week.start))).toEqual([
      '2026-12-21',
      '2026-11-30',
    ])
  })
})

describe('todayInArgentina', () => {
  it('a las 21:30 de Argentina todavía es hoy, aunque en UTC ya sea mañana', () => {
    expect(todayInArgentina(new Date('2026-12-07T00:30:00.000Z'))).toBe('2026-12-06')
    expect(todayInArgentina(new Date('2026-12-07T03:00:00.000Z'))).toBe('2026-12-07')
  })
})
