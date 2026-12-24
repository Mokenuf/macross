import type {
  RoutineBlock,
  RoutineDay,
  RoutineExercise,
  RoutineExerciseScheme,
  WorkoutLog,
} from '@macross/shared'
import { describe, expect, it } from 'vitest'

import {
  dayExercises,
  nextPendingStep,
  pauseAfter,
  sessionSteps,
  exerciseOccurrence,
  upNextBlock,
} from '../../app/utils/workout-progress'

const UUID = '00000000-0000-4000-8000-000000000000'
const TIMESTAMP = '2026-08-16T10:00:00.000Z'

let nextId = 0
function uniqueId() {
  nextId += 1
  return `00000000-0000-4000-8000-${String(nextId).padStart(12, '0')}`
}

// Fábricas tipadas en vez de casts: si el schema de lectura gana un campo requerido, esto rompe acá
// y no en runtime. `done` es cuántas series de esa semana quedaron completadas (las primeras N).
function makeScheme(weekNumber: number, done: number): RoutineExerciseScheme {
  const logs: WorkoutLog[] = Array.from({ length: done }, (_, i) => ({
    id: UUID,
    routineExerciseSchemeId: UUID,
    setNumber: i + 1,
    weightKg: 20,
    actualReps: 10,
    completed: true,
    loggedAt: TIMESTAMP,
  }))

  return {
    id: UUID,
    routineExerciseId: UUID,
    weekNumber,
    reps: '10',
    setReps: null,
    notes: null,
    logs,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
  }
}

function makeExercise(schemes: RoutineExerciseScheme[], optional = false): RoutineExercise {
  return {
    id: uniqueId(),
    routineBlockId: UUID,
    exerciseId: UUID,
    sortOrder: 0,
    optional,
    notes: null,
    nanoId: 'slot12slot12',
    exercise: {
      id: UUID,
      nameEs: 'Sentadilla',
      nameEn: 'Squat',
      videoUrl: null,
      slug: 'sentadilla',
      nanoId: 'abc123abc123',
      equipment: null,
      unit: { id: UUID, nameEs: 'Repeticiones', nameEn: 'Reps', kind: 'count' },
    },
    schemes,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
    deletedAt: null,
  }
}

type Rounds = { sets?: number; restSeconds?: number | null; transitionSeconds?: number | null }

// Las rondas son del bloque: por default 3 por semana, las cuatro semanas.
function makeBlock(
  exercises: RoutineExercise[],
  rounds: Rounds = {},
  weeks = [1, 2, 3, 4],
): RoutineBlock {
  const id = uniqueId()
  return {
    id,
    routineDayId: UUID,
    type: exercises.length > 1 ? 'superset' : 'single',
    sortOrder: 0,
    notes: null,
    schemes: weeks.map(weekNumber => ({
      id: UUID,
      routineBlockId: id,
      weekNumber,
      sets: rounds.sets ?? 3,
      restSeconds: rounds.restSeconds ?? 90,
      transitionSeconds: rounds.transitionSeconds ?? null,
      createdAt: TIMESTAMP,
      updatedAt: TIMESTAMP,
    })),
    exercises,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
    deletedAt: null,
  }
}

function makeDay(dayNumber: number, blocks: RoutineBlock[]): RoutineDay {
  return {
    id: UUID,
    routineId: UUID,
    dayNumber,
    label: `Día ${dayNumber}`,
    nanoId: 'day123day123',
    blocks,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
    deletedAt: null,
  }
}

// Un bloque single por ejercicio, que es como se ve casi todo día real.
function dayOf(dayNumber: number, exercises: RoutineExercise[]) {
  return makeDay(
    dayNumber,
    exercises.map(exercise => makeBlock([exercise])),
  )
}

// El valor dice cuántas series quedaron hechas esa semana, y `null` = sin prescripción.
function exerciseWithWeeks(donePerWeek: (number | null)[], optional = false) {
  return makeExercise(
    donePerWeek.flatMap((done, i) => (done === null ? [] : [makeScheme(i + 1, done)])),
    optional,
  )
}

describe('dayExercises', () => {
  it('aplana los bloques de la semana y deja afuera lo que no se prescribe', () => {
    const first = exerciseWithWeeks([3, 3, null, null])
    const second = exerciseWithWeeks([null, null, 0, 0])
    const day = dayOf(1, [first, second])

    expect(dayExercises(day, 1).map(exercise => exercise.id)).toEqual([first.id])
    expect(dayExercises(day, 3).map(exercise => exercise.id)).toEqual([second.id])
  })
})

describe('sessionSteps', () => {
  it('una superserie se recorre por ronda: A1 → B1 → A2 → B2', () => {
    const a = exerciseWithWeeks([0])
    const b = exerciseWithWeeks([0])
    const day = makeDay(1, [makeBlock([a, b], { sets: 2 })])

    expect(sessionSteps(day, 1).map(step => [step.exercise.id, step.set])).toEqual([
      [a.id, 1],
      [b.id, 1],
      [a.id, 2],
      [b.id, 2],
    ])
  })

  it('un bloque single recorre sus series y recién después pasa al bloque siguiente', () => {
    const a = exerciseWithWeeks([0])
    const b = exerciseWithWeeks([0])
    const day = makeDay(1, [makeBlock([a], { sets: 2 }), makeBlock([b], { sets: 1 })])

    expect(sessionSteps(day, 1).map(step => [step.exercise.id, step.set])).toEqual([
      [a.id, 1],
      [a.id, 2],
      [b.id, 1],
    ])
  })
})

describe('nextPendingStep', () => {
  const a = exerciseWithWeeks([1])
  const b = exerciseWithWeeks([0])
  const day = makeDay(1, [makeBlock([a, b], { sets: 2 })])
  const steps = sessionSteps(day, 1)

  it('después de A1 sigue B1, no A2', () => {
    expect(nextPendingStep(steps, 1, { slotId: a.id, set: 1 })).toMatchObject({
      exercise: { id: b.id },
      set: 1,
    })
  })

  it('sin referencia arranca en el primer paso pendiente', () => {
    expect(nextPendingStep(steps, 1)).toMatchObject({ exercise: { id: b.id }, set: 1 })
  })

  // Si el cliente salteó algo para atrás, no vuelve a caer ahí después de cada serie.
  it('busca hacia adelante y recién después vuelve al principio', () => {
    expect(nextPendingStep(steps, 1, { slotId: b.id, set: 2 })).toMatchObject({
      exercise: { id: b.id },
      set: 1,
    })
    expect(nextPendingStep(steps, 1, { slotId: a.id, set: 2 })).toMatchObject({
      exercise: { id: b.id },
      set: 2,
    })
  })

  it('con todo hecho devuelve null', () => {
    const done = makeDay(1, [makeBlock([exerciseWithWeeks([2])], { sets: 2 })])

    expect(nextPendingStep(sessionSteps(done, 1), 1)).toBeNull()
  })
})

describe('pauseAfter', () => {
  const a = exerciseWithWeeks([0])
  const b = exerciseWithWeeks([0])
  const superset = makeBlock([a, b], { sets: 2, restSeconds: 120, transitionSeconds: 15 })
  const steps = sessionSteps(makeDay(1, [superset]), 1)
  const [a1, b1, a2] = steps

  // Es el bug de uso real: completar Vuelos laterales abría el descanso en vez de mandar a frontales.
  it('entre ejercicios de la misma ronda va la transición, no el descanso', () => {
    expect(pauseAfter(a1!, b1!, 1)).toEqual({ kind: 'transition', seconds: 15 })
  })

  it('al cerrar la ronda va el descanso del bloque', () => {
    expect(pauseAfter(b1!, a2!, 1)).toEqual({ kind: 'rest', seconds: 120 })
  })

  it('sin transición configurada se pasa directo', () => {
    const plain = makeBlock([a, b], { sets: 2 })
    const [x1, y1] = sessionSteps(makeDay(1, [plain]), 1)

    expect(pauseAfter(x1!, y1!, 1)).toEqual({ kind: 'transition', seconds: null })
  })

  it('en un single, entre series va el descanso', () => {
    const single = makeBlock([a], { sets: 2, restSeconds: 90 })
    const [s1, s2] = sessionSteps(makeDay(1, [single]), 1)

    expect(pauseAfter(s1!, s2!, 1)).toEqual({ kind: 'rest', seconds: 90 })
  })

  it('después del último paso del día va el descanso', () => {
    expect(pauseAfter(steps.at(-1)!, null, 1)).toEqual({ kind: 'rest', seconds: 120 })
  })
})

describe('upNextBlock', () => {
  const a = exerciseWithWeeks([0])
  const superset = makeBlock([exerciseWithWeeks([0]), exerciseWithWeeks([0])], { sets: 2 })
  const single = makeBlock([a], { sets: 2 })
  const steps = sessionSteps(makeDay(1, [single, superset]), 1)

  it('entre series del mismo bloque no hay nada que preparar', () => {
    expect(upNextBlock(single.id, steps[1]!)).toBeNull()
  })

  it('al pasar de bloque devuelve todos los ejercicios del que viene', () => {
    expect(upNextBlock(single.id, steps[2]!)?.exercises).toHaveLength(2)
  })

  it('con el día terminado devuelve null', () => {
    expect(upNextBlock(superset.id, null)).toBeNull()
  })
})

describe('exerciseOccurrence', () => {
  const heavy = exerciseWithWeeks([0])
  const other = { ...exerciseWithWeeks([0]), exerciseId: uniqueId() }
  const drop = exerciseWithWeeks([0])
  const exercises = [heavy, other, drop]

  it('la primera aparicion es la 0', () => {
    expect(exerciseOccurrence(exercises, heavy.id)).toBe(0)
  })

  it('en un dropset la segunda es la 1, aunque haya otro ejercicio en el medio', () => {
    expect(exerciseOccurrence(exercises, drop.id)).toBe(1)
  })

  it('otro ejercicio lleva su propia cuenta', () => {
    expect(exerciseOccurrence(exercises, other.id)).toBe(0)
  })

  it('un slot que no está en la lista da 0', () => {
    expect(exerciseOccurrence(exercises, uniqueId())).toBe(0)
  })
})
