import { describe, expect, it } from 'vitest'

import {
  completedSetCount,
  findPlanCursor,
  isDayDone,
  isExerciseDone,
  isWeekDone,
  routineProgress,
  schemeForWeek,
  weekBlocks,
} from './workout-progress'

type Log = { completed: boolean; deletedAt?: string | null }
type Scheme = { weekNumber: number; logs: Log[] }
type Exercise = { optional: boolean; schemes: Scheme[] }
type Block = { schemes: { weekNumber: number; sets: number }[]; exercises: Exercise[] }
type Day = { dayNumber: number; blocks: Block[] }

function makeScheme(weekNumber: number, done: number): Scheme {
  return { weekNumber, logs: Array.from({ length: done }, () => ({ completed: true })) }
}

function makeExercise(schemes: Scheme[], optional = false): Exercise {
  return { optional, schemes }
}

// Las rondas son del bloque: por default 3 por semana, las cuatro semanas.
function makeBlock(exercises: Exercise[], { sets = 3 } = {}, weeks = [1, 2, 3, 4]): Block {
  return { schemes: weeks.map(weekNumber => ({ weekNumber, sets })), exercises }
}

function makeDay(dayNumber: number, blocks: Block[]): Day {
  return { dayNumber, blocks }
}

function dayOf(dayNumber: number, exercises: Exercise[]) {
  return makeDay(
    dayNumber,
    exercises.map(exercise => makeBlock([exercise])),
  )
}

function makeRoutine(days: Day[], weeks = 4) {
  return { days, weeks }
}

// El valor dice cuántas series quedaron hechas esa semana, y `null` = sin prescripción.
function exerciseWithWeeks(donePerWeek: (number | null)[], optional = false) {
  return makeExercise(
    donePerWeek.flatMap((done, i) => (done === null ? [] : [makeScheme(i + 1, done)])),
    optional,
  )
}

describe('weekBlocks', () => {
  it('deja afuera los ejercicios sin prescripción para esa semana', () => {
    const day = dayOf(1, [
      exerciseWithWeeks([3, 3, null, null]),
      exerciseWithWeeks([null, null, 0, 0]),
    ])

    expect(weekBlocks(day, 1).map(block => block.exercises)).toEqual([day.blocks[0]?.exercises])
    expect(weekBlocks(day, 3).map(block => block.exercises)).toEqual([day.blocks[1]?.exercises])
  })

  it('descarta el bloque que se queda sin ejercicios', () => {
    const day = dayOf(1, [exerciseWithWeeks([null, null, 0, 0])])

    expect(weekBlocks(day, 1)).toEqual([])
    expect(weekBlocks(day, 3)).toHaveLength(1)
  })

  it('descarta el bloque sin rondas para esa semana', () => {
    const day = makeDay(1, [makeBlock([exerciseWithWeeks([0, 0, 0, 0])], {}, [3, 4])])

    expect(weekBlocks(day, 1)).toEqual([])
    expect(weekBlocks(day, 3)).toHaveLength(1)
  })
})

describe('schemeForWeek', () => {
  it('devuelve null si la semana no tiene prescripción, sin caer a otra', () => {
    const exercise = exerciseWithWeeks([3, 3])

    expect(schemeForWeek(exercise, 1)?.weekNumber).toBe(1)
    expect(schemeForWeek(exercise, 3)).toBeNull()
  })
})

describe('completedSetCount', () => {
  it('cuenta solo las series completadas de esa semana', () => {
    const exercise = exerciseWithWeeks([3, 1])

    expect(completedSetCount(exercise, 1)).toBe(3)
    expect(completedSetCount(exercise, 2)).toBe(1)
  })

  it('ignora las series desmarcadas', () => {
    const scheme = makeScheme(1, 2)
    scheme.logs = scheme.logs.map(log => ({ ...log, completed: false }))

    expect(completedSetCount(makeExercise([scheme]), 1)).toBe(0)
  })

  it('ignora los logs borrados, que el PATCH del trainer sí trae', () => {
    const scheme = makeScheme(1, 2)
    scheme.logs = scheme.logs.map(log => ({ ...log, deletedAt: '2026-08-16T10:00:00.000Z' }))

    expect(completedSetCount(makeExercise([scheme]), 1)).toBe(0)
  })

  it('devuelve 0 si la semana no existe', () => {
    expect(completedSetCount(exerciseWithWeeks([3]), 9)).toBe(0)
  })
})

describe('isExerciseDone', () => {
  it('exige tantas series completadas como rondas tiene el bloque esa semana', () => {
    const exercise = exerciseWithWeeks([3, 2])
    const block = makeBlock([exercise])

    expect(isExerciseDone(block, exercise, 1)).toBe(true)
    expect(isExerciseDone(block, exercise, 2)).toBe(false)
  })

  it('las rondas las manda el bloque, no el ejercicio', () => {
    const exercise = exerciseWithWeeks([3])

    expect(isExerciseDone(makeBlock([exercise], { sets: 4 }), exercise, 1)).toBe(false)
  })

  it('no está hecho si la semana no tiene prescripción', () => {
    const exercise = exerciseWithWeeks([3])

    expect(isExerciseDone(makeBlock([exercise]), exercise, 2)).toBe(false)
  })
})

describe('isDayDone', () => {
  it('un opcional sin hacer no traba el día', () => {
    const day = dayOf(1, [exerciseWithWeeks([3]), exerciseWithWeeks([0], true)])

    expect(isDayDone(day, 1)).toBe(true)
  })

  it('un obligatorio sin hacer sí lo traba', () => {
    const day = dayOf(1, [exerciseWithWeeks([3]), exerciseWithWeeks([1])])

    expect(isDayDone(day, 1)).toBe(false)
  })

  it('si todos son opcionales, se exigen todos (el día no nace completado)', () => {
    const day = dayOf(1, [exerciseWithWeeks([3], true), exerciseWithWeeks([0], true)])

    expect(isDayDone(day, 1)).toBe(false)
  })

  it('un día sin ejercicios cuenta como hecho', () => {
    expect(isDayDone(makeDay(1, []), 1)).toBe(true)
  })

  it('un ejercicio sin prescripción para esa semana no la traba', () => {
    const day = dayOf(1, [
      exerciseWithWeeks([3, 3, null, null]),
      exerciseWithWeeks([null, null, 0, 0]),
    ])

    expect(isDayDone(day, 1)).toBe(true)
    expect(isDayDone(day, 3)).toBe(false)
  })
})

describe('isWeekDone', () => {
  it('pide que todos los días estén hechos', () => {
    const routine = makeRoutine([
      dayOf(1, [exerciseWithWeeks([3, 3])]),
      dayOf(2, [exerciseWithWeeks([3, 0])]),
    ])

    expect(isWeekDone(routine, 1)).toBe(true)
    expect(isWeekDone(routine, 2)).toBe(false)
  })

  it('una rutina nula o sin días no está hecha', () => {
    expect(isWeekDone(null, 1)).toBe(false)
    expect(isWeekDone(makeRoutine([]), 1)).toBe(false)
  })
})

describe('findPlanCursor', () => {
  it('para en la primera sesión sin completar, recorriendo por semana y después por día', () => {
    const routine = makeRoutine([
      dayOf(1, [exerciseWithWeeks([3, 3, 0, 0])]),
      dayOf(2, [exerciseWithWeeks([3, 1, 0, 0])]),
    ])

    expect(findPlanCursor(routine)).toMatchObject({ week: 2, day: { dayNumber: 2 } })
  })

  it('arranca en la semana 1 día 1 cuando no hay nada registrado', () => {
    const routine = makeRoutine([
      dayOf(1, [exerciseWithWeeks([0, 0, 0, 0])]),
      dayOf(2, [exerciseWithWeeks([0, 0, 0, 0])]),
    ])

    expect(findPlanCursor(routine)).toMatchObject({ week: 1, day: { dayNumber: 1 } })
  })

  it('devuelve null con la fase entera completada', () => {
    const routine = makeRoutine([dayOf(1, [exerciseWithWeeks([3, 3, 3, 3])])])

    expect(findPlanCursor(routine)).toBeNull()
  })

  it('no busca más allá del weeks de la fase', () => {
    const routine = makeRoutine([dayOf(1, [exerciseWithWeeks([3, 3])])], 2)

    expect(findPlanCursor(routine)).toBeNull()
  })

  // Es la propiedad que hace seguro cambiar un ejercicio a mitad de fase: el slot nuevo no tiene
  // prescripción para las semanas cerradas, así que no puede tirar el cursor para atrás.
  it('un ejercicio que arranca en una semana posterior no vuelve atrás el cursor', () => {
    const routine = makeRoutine([
      dayOf(1, [exerciseWithWeeks([3, 3, 0, 0]), exerciseWithWeeks([null, null, 0, 0])]),
    ])

    expect(findPlanCursor(routine)).toMatchObject({ week: 3 })
  })

  it('devuelve null si no hay rutina', () => {
    expect(findPlanCursor(null)).toBeNull()
    expect(findPlanCursor(makeRoutine([]))).toBeNull()
  })
})

describe('routineProgress', () => {
  function progressOf(donePerWeek: (number | null)[], weeks = 4) {
    return routineProgress(makeRoutine([dayOf(1, [exerciseWithWeeks(donePerWeek)])], weeks))
  }

  it('sigue en curso mientras no llegue a la última semana', () => {
    expect(progressOf([0, 0, 0, 0])).toEqual({ status: 'ongoing', week: 1 })
    expect(progressOf([3, 3, 1, 0])).toEqual({ status: 'ongoing', week: 3 })
  })

  it('está por vencer al entrar en la última semana, aunque no la haya empezado', () => {
    expect(progressOf([3, 3, 3, 0])).toEqual({ status: 'expiring', week: 4 })
  })

  it('está terminada con todas las semanas cerradas', () => {
    expect(progressOf([3, 3, 3, 3])).toEqual({ status: 'finished', week: 4 })
  })

  it('un obligatorio salteado no esconde que ya entrena la última semana', () => {
    const routine = makeRoutine([
      dayOf(1, [exerciseWithWeeks([3, 3, 3, 1]), exerciseWithWeeks([3, 0, 0, 0])]),
    ])

    expect(routineProgress(routine)).toEqual({ status: 'expiring', week: 4 })
  })

  it('no cuenta lo entrenado en semanas que la fase ya no tiene', () => {
    expect(progressOf([3, 0, 0, 3], 3)).toEqual({ status: 'ongoing', week: 2 })
  })

  it('una fase sin ejercicios no está terminada', () => {
    expect(routineProgress(makeRoutine([]))).toEqual({ status: 'ongoing', week: 1 })
    expect(routineProgress(makeRoutine([makeDay(1, [])]))).toEqual({ status: 'ongoing', week: 1 })
  })
})
