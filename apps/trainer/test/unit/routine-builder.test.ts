import type {
  Routine,
  RoutineBlock,
  RoutineDay,
  RoutineExercise,
  RoutineExerciseScheme,
} from '@macross/shared'
import { describe, expect, it } from 'vitest'

import type {
  BuilderBlock,
  BuilderBlockScheme,
  BuilderDay,
  BuilderExercise,
  BuilderScheme,
} from '../../app/components/routines/types'
import {
  addExerciseToBlock,
  cloneDay,
  copyFromRoutine,
  groupWithNext,
  isBlockSchemeLocked,
  isDayComplete,
  isSchemeLocked,
  makeBlock,
  makeExercise,
  moveItem,
  nextEmptyDayIndex,
  removeExerciseAt,
  schemeReps,
  seedFromRoutine,
  setBlockType,
  ungroupBlock,
} from '../../app/utils/routine-builder'

const SQUAT = {
  id: '11111111-1111-4111-8111-111111111111',
  nameEs: 'Sentadilla',
  nameEn: 'Squat',
  unit: {
    id: '55555555-5555-4555-8555-555555555555',
    nameEs: 'Repeticiones',
    nameEn: 'Reps',
    kind: 'count' as const,
  },
}
const SLOT_A = '33333333-3333-4333-8333-333333333331'
const SLOT_B = '33333333-3333-4333-8333-333333333332'
const BLOCK_A = '44444444-4444-4444-8444-444444444441'
const BLOCK_B = '44444444-4444-4444-8444-444444444442'
const DAY = '22222222-2222-4222-8222-222222222221'

function makeScheme(weekNumber: number, overrides: Partial<BuilderScheme> = {}): BuilderScheme {
  return { weekNumber, reps: '10', setReps: null, notes: '', trainedSets: 0, ...overrides }
}

function rounds(
  weekNumber: number,
  overrides: Partial<BuilderBlockScheme> = {},
): BuilderBlockScheme {
  return { weekNumber, sets: 3, restSeconds: 120, transitionSeconds: null, ...overrides }
}

function exerciseOf(overrides: Partial<BuilderExercise> = {}): BuilderExercise {
  return {
    exercise: SQUAT,
    optional: false,
    notes: '',
    schemes: [makeScheme(1), makeScheme(2), makeScheme(3), makeScheme(4)],
    ...overrides,
  }
}

function blockOf(overrides: Partial<BuilderBlock> = {}): BuilderBlock {
  return {
    type: 'single',
    notes: '',
    schemes: [rounds(1), rounds(2), rounds(3), rounds(4)],
    exercises: [exerciseOf()],
    ...overrides,
  }
}

function dayOf(overrides: Partial<BuilderDay> = {}): BuilderDay {
  return { label: 'Empuje', blocks: [blockOf()], ...overrides }
}

describe('isSchemeLocked', () => {
  it('bloquea las semanas anteriores a la semana en curso', () => {
    expect(isSchemeLocked(makeScheme(1), 3)).toBe(true)
    expect(isSchemeLocked(makeScheme(3), 3)).toBe(false)
  })

  // El picker de /plan deja al cliente registrar en cualquier semana, así que "entrenado" no
  // coincide con "anterior al cursor".
  it('bloquea una semana futura si el cliente ya registró series', () => {
    expect(isSchemeLocked(makeScheme(4, { trainedSets: 1 }), 3)).toBe(true)
  })
})

describe('isBlockSchemeLocked', () => {
  it('bloquea las semanas anteriores a la semana en curso', () => {
    const block = blockOf()
    expect(isBlockSchemeLocked(block, rounds(1), 3)).toBe(true)
    expect(isBlockSchemeLocked(block, rounds(3), 3)).toBe(false)
  })

  // Las rondas son de todos los ejercicios: con uno entrenado esa semana, quedan cerradas.
  it('bloquea la semana si cualquier ejercicio del bloque ya se entrenó', () => {
    const block = blockOf({
      type: 'superset',
      exercises: [
        exerciseOf(),
        exerciseOf({
          schemes: [makeScheme(1), makeScheme(2), makeScheme(3), makeScheme(4, { trainedSets: 1 })],
        }),
      ],
    })

    expect(isBlockSchemeLocked(block, rounds(3), 1)).toBe(false)
    expect(isBlockSchemeLocked(block, rounds(4), 1)).toBe(true)
  })
})

describe('isDayComplete', () => {
  it('acepta un día con todas las celdas editables cargadas', () => {
    expect(isDayComplete(dayOf(), 1)).toBe(true)
  })

  it('rechaza un día sin bloques', () => {
    expect(isDayComplete(dayOf({ blocks: [] }), 1)).toBe(false)
  })

  it('rechaza un bloque sin ejercicios', () => {
    expect(isDayComplete(dayOf({ blocks: [blockOf({ exercises: [] })] }), 1)).toBe(false)
  })

  it('rechaza un ejercicio sin elegir en cualquier bloque', () => {
    const day = dayOf({
      blocks: [blockOf(), blockOf({ exercises: [exerciseOf({ exercise: null })] })],
    })

    expect(isDayComplete(day, 1)).toBe(false)
  })

  it('mira los dos ejercicios de una superserie', () => {
    const grouped = blockOf({
      type: 'superset',
      exercises: [exerciseOf(), exerciseOf({ schemes: [makeScheme(1, { reps: '' })] })],
    })

    expect(isDayComplete(dayOf({ blocks: [grouped] }), 1)).toBe(false)
  })

  // Es el bug que trabó el guardado: la celda bloqueada no viaja al server, así que exigirle datos
  // deja el día incompletable para siempre.
  it('ignora las celdas bloqueadas', () => {
    const exercise = exerciseOf({
      schemes: [makeScheme(1, { reps: '' }), makeScheme(2, { reps: '', trainedSets: 3 })],
    })

    expect(isDayComplete(dayOf({ blocks: [blockOf({ exercises: [exercise] })] }), 2)).toBe(true)
  })

  it('rechaza un bloque con rondas editables en cero', () => {
    const block = blockOf({ schemes: [rounds(1, { sets: 0 }), rounds(2), rounds(3), rounds(4)] })

    expect(isDayComplete(dayOf({ blocks: [block] }), 1)).toBe(false)
  })

  it('ignora las rondas de una semana ya cerrada', () => {
    const block = blockOf({ schemes: [rounds(1, { sets: 0 }), rounds(2), rounds(3), rounds(4)] })

    expect(isDayComplete(dayOf({ blocks: [block] }), 2)).toBe(true)
  })
})

describe('makeBlock', () => {
  it('las rondas arrancan en la semana en curso, igual que sus ejercicios', () => {
    const block = makeBlock(4, 3)

    expect(block.schemes.map(s => s.weekNumber)).toEqual([3, 4])
    expect(block.schemes[0]).toMatchObject({ sets: 3, restSeconds: null, transitionSeconds: null })
    expect(block.exercises[0]?.schemes.map(s => s.weekNumber)).toEqual([3, 4])
  })
})

describe('makeExercise', () => {
  it('arranca en la semana en curso y no antes', () => {
    expect(makeExercise(4, 3).schemes.map(s => s.weekNumber)).toEqual([3, 4])
    expect(makeExercise(4, 1).schemes).toHaveLength(4)
  })
})

describe('cloneDay', () => {
  it('copia el contenido sin arrastrar los ids de fila', () => {
    const source = dayOf({
      id: DAY,
      blocks: [blockOf({ id: BLOCK_A, exercises: [exerciseOf({ id: SLOT_A })] })],
    })
    const clone = cloneDay(source, 1)

    expect(clone.id).toBeUndefined()
    expect(clone.label).toBe('Empuje')
    expect(clone.blocks[0]?.id).toBeUndefined()
    expect(clone.blocks[0]?.exercises[0]?.id).toBeUndefined()
    expect(clone.blocks[0]?.exercises[0]?.exercise?.id).toBe(SQUAT.id)
  })

  it('conserva el tipo y la nota del bloque', () => {
    const source = dayOf({
      blocks: [
        blockOf({ type: 'dropset', notes: 'al fallo', exercises: [exerciseOf(), exerciseOf()] }),
      ],
    })
    const clone = cloneDay(source, 1)

    expect(clone.blocks[0]?.type).toBe('dropset')
    expect(clone.blocks[0]?.notes).toBe('al fallo')
    expect(clone.blocks[0]?.exercises).toHaveLength(2)
  })

  it('no comparte referencias con el día original', () => {
    const source = dayOf()
    const clone = cloneDay(source, 1)

    clone.blocks[0]!.exercises[0]!.schemes[0]!.reps = '20'
    clone.blocks[0]!.exercises[0]!.exercise!.nameEs = 'Otro'
    clone.blocks[0]!.exercises[0]!.exercise!.unit.nameEs = 'Segundos'
    clone.blocks[0]!.schemes[0]!.sets = 9

    expect(source.blocks[0]?.schemes[0]?.sets).toBe(3)
    expect(source.blocks[0]?.exercises[0]?.schemes[0]?.reps).toBe('10')
    expect(source.blocks[0]?.exercises[0]?.exercise?.nameEs).toBe('Sentadilla')
    expect(source.blocks[0]?.exercises[0]?.exercise?.unit.nameEs).toBe('Repeticiones')
  })

  // El clon es un slot nuevo: el server lo inserta desde la semana en curso, así que las semanas ya
  // cerradas no le pertenecen.
  it('descarta las semanas anteriores a la semana en curso y resetea lo entrenado', () => {
    const source = dayOf({
      blocks: [
        blockOf({
          exercises: [
            exerciseOf({
              schemes: [
                makeScheme(1, { trainedSets: 3 }),
                makeScheme(2),
                makeScheme(3),
                makeScheme(4),
              ],
            }),
          ],
        }),
      ],
    })
    const clone = cloneDay(source, 3)
    const schemes = clone.blocks[0]?.exercises[0]?.schemes

    expect(schemes?.map(s => s.weekNumber)).toEqual([3, 4])
    expect(schemes?.every(s => s.trainedSets === 0)).toBe(true)
    expect(clone.blocks[0]?.schemes.map(s => s.weekNumber)).toEqual([3, 4])
  })
})

describe('nextEmptyDayIndex', () => {
  it('devuelve el próximo día vacío después del activo', () => {
    const days = [dayOf(), dayOf({ blocks: [] }), dayOf({ blocks: [] })]

    expect(nextEmptyDayIndex(days, 0)).toBe(1)
    expect(nextEmptyDayIndex(days, 1)).toBe(2)
  })

  // Nunca hacia atrás: duplicar el día 3 no puede caer en el día 1.
  it('no mira los días anteriores al activo', () => {
    const days = [dayOf({ blocks: [] }), dayOf()]

    expect(nextEmptyDayIndex(days, 1)).toBe(-1)
  })

  it('devuelve -1 cuando no queda ninguno vacío', () => {
    expect(nextEmptyDayIndex([dayOf(), dayOf()], 0)).toBe(-1)
  })
})

describe('groupWithNext', () => {
  const blocks = [
    blockOf({ id: BLOCK_A, exercises: [exerciseOf({ id: SLOT_A })] }),
    blockOf({ id: BLOCK_B, exercises: [exerciseOf({ id: SLOT_B })] }),
  ]

  // Los ids son lo que hace que el PATCH re-apunte los slots en vez de retirarlos: sin ellos el
  // cliente perdería de vista lo que ya entrenó de esos ejercicios.
  it('junta los dos bloques conservando el id del primero y los de sus slots', () => {
    const result = groupWithNext(blocks, 0)

    expect(result).toHaveLength(1)
    expect(result[0]?.id).toBe(BLOCK_A)
    expect(result[0]?.exercises.map(e => e.id)).toEqual([SLOT_A, SLOT_B])
  })

  it('promueve el bloque a superserie', () => {
    expect(groupWithNext(blocks, 0)[0]?.type).toBe('superset')
  })

  it('respeta un tipo ya elegido', () => {
    const dropset = [blockOf({ type: 'dropset', exercises: [exerciseOf()] }), blockOf()]

    expect(groupWithNext(dropset, 0)[0]?.type).toBe('dropset')
  })

  it('no hace nada en el último bloque', () => {
    expect(groupWithNext(blocks, 1)).toBe(blocks)
  })

  it('el bloque agrupado se queda con las rondas del de arriba', () => {
    const different = [
      blockOf({ schemes: [rounds(1, { sets: 4 })] }),
      blockOf({ schemes: [rounds(1, { sets: 2 })] }),
    ]

    expect(groupWithNext(different, 0)[0]?.schemes.map(s => s.sets)).toEqual([4])
  })
})

describe('ungroupBlock', () => {
  const grouped = [
    blockOf({
      id: BLOCK_A,
      type: 'superset',
      notes: 'sin descanso',
      exercises: [exerciseOf({ id: SLOT_A }), exerciseOf({ id: SLOT_B })],
    }),
  ]

  it('saca cada ejercicio a su propio bloque single sin perder los ids de slot', () => {
    const result = ungroupBlock(grouped, 0)

    expect(result.map(b => b.type)).toEqual(['single', 'single'])
    expect(result.map(b => b.exercises.map(e => e.id))).toEqual([[SLOT_A], [SLOT_B]])
    expect(result[0]?.id).toBe(BLOCK_A)
    expect(result[1]?.id).toBeUndefined()
  })

  // Las semanas ya transitadas también: sin rondas ahí, el ejercicio que sale del bloque
  // desaparecería de esas semanas para el cliente.
  it('cada bloque nuevo hereda todas las rondas del original, sin compartirlas', () => {
    const result = ungroupBlock(grouped, 0)

    expect(result[1]?.schemes.map(s => s.weekNumber)).toEqual([1, 2, 3, 4])
    result[1]!.schemes[0]!.sets = 9
    expect(result[0]?.schemes[0]?.sets).toBe(3)
  })

  it('no hace nada en un bloque single de un solo ejercicio', () => {
    const single = [blockOf()]

    expect(ungroupBlock(single, 0)).toBe(single)
  })

  // Una fila sin ejercicio elegido no lleva información: sacarla a un bloque propio dejaría un
  // bloque vacío, y con él el día sin poder guardarse.
  it('descarta los ejercicios sin elegir en vez de sacarlos a su propio bloque', () => {
    const withEmpty = [
      blockOf({
        type: 'superset',
        exercises: [exerciseOf({ id: SLOT_A }), exerciseOf({ exercise: null })],
      }),
    ]
    const result = ungroupBlock(withEmpty, 0)

    expect(result).toHaveLength(1)
    expect(result[0]?.type).toBe('single')
    expect(result[0]?.exercises.map(e => e.id)).toEqual([SLOT_A])
  })

  it('deja una fila en blanco si no había ninguno elegido', () => {
    const allEmpty = [
      blockOf({
        type: 'superset',
        exercises: [exerciseOf({ exercise: null }), exerciseOf({ exercise: null })],
      }),
    ]
    const result = ungroupBlock(allEmpty, 0)

    expect(result).toHaveLength(1)
    expect(result[0]?.exercises).toHaveLength(1)
  })
})

describe('setBlockType', () => {
  // El tipo y el contenido cambian juntos: una superserie de un solo ejercicio es un estado que
  // habría que rechazar al guardar, sin nada en pantalla que lo explique.
  it('abre la fila del segundo ejercicio al pasar a superserie', () => {
    const result = setBlockType([blockOf({ id: BLOCK_A })], 0, 'superset', makeExercise(4, 1))

    expect(result[0]?.type).toBe('superset')
    expect(result[0]?.id).toBe(BLOCK_A)
    expect(result[0]?.exercises).toHaveLength(2)
    expect(result[0]?.exercises[1]?.exercise).toBeNull()
  })

  it('no agrega nada si el bloque ya está agrupado', () => {
    const grouped = [blockOf({ type: 'superset', exercises: [exerciseOf(), exerciseOf()] })]
    const result = setBlockType(grouped, 0, 'dropset', makeExercise(4, 1))

    expect(result[0]?.type).toBe('dropset')
    expect(result[0]?.exercises).toHaveLength(2)
  })

  it('volver a single desagrupa', () => {
    const grouped = [
      blockOf({
        type: 'superset',
        exercises: [exerciseOf({ id: SLOT_A }), exerciseOf({ id: SLOT_B })],
      }),
    ]
    const result = setBlockType(grouped, 0, 'single', makeExercise(4, 1))

    expect(result.map(b => b.exercises.map(e => e.id))).toEqual([[SLOT_A], [SLOT_B]])
  })
})

describe('addExerciseToBlock', () => {
  it('promueve el bloque a superserie al sumarle el segundo ejercicio', () => {
    const result = addExerciseToBlock([blockOf({ id: BLOCK_A })], 0, makeExercise(4, 1))

    expect(result[0]?.type).toBe('superset')
    expect(result[0]?.id).toBe(BLOCK_A)
    expect(result[0]?.exercises).toHaveLength(2)
  })

  it('no pisa el tipo cuando ya está agrupado', () => {
    const dropset = [blockOf({ type: 'dropset', exercises: [exerciseOf(), exerciseOf()] })]

    expect(addExerciseToBlock(dropset, 0, makeExercise(4, 1))[0]?.type).toBe('dropset')
  })
})

describe('removeExerciseAt', () => {
  const grouped = [
    blockOf({
      id: BLOCK_A,
      type: 'superset',
      exercises: [exerciseOf({ id: SLOT_A }), exerciseOf({ id: SLOT_B })],
    }),
  ]

  it('vuelve el bloque a single cuando queda un solo ejercicio', () => {
    const result = removeExerciseAt(grouped, 0, 1)

    expect(result[0]?.type).toBe('single')
    expect(result[0]?.exercises.map(e => e.id)).toEqual([SLOT_A])
  })

  it('saca el bloque entero cuando se va el último ejercicio', () => {
    expect(removeExerciseAt([blockOf()], 0, 0)).toEqual([])
  })
})

describe('moveItem', () => {
  it('baja un ítem a la posición pedida', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
  })

  it('sube un ítem a la posición pedida', () => {
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
  })

  it('no muta el array original', () => {
    const items = ['a', 'b', 'c']
    moveItem(items, 0, 2)

    expect(items).toEqual(['a', 'b', 'c'])
  })

  it('devuelve el mismo array cuando el movimiento no va a ningún lado', () => {
    const items = ['a', 'b', 'c']

    expect(moveItem(items, 1, 1)).toBe(items)
  })

  it('devuelve el mismo array cuando el destino cae fuera de rango', () => {
    const items = ['a', 'b', 'c']

    expect(moveItem(items, 0, -1)).toBe(items)
    expect(moveItem(items, 0, 3)).toBe(items)
  })

  it('devuelve el mismo array cuando el origen no existe', () => {
    const items = ['a', 'b', 'c']

    expect(moveItem(items, 5, 0)).toBe(items)
  })
})

describe('cantidad por serie', () => {
  it('resume las cantidades de las series del bloque', () => {
    expect(schemeReps(makeScheme(1, { setReps: ['16', '12', '9', '6'] }), 4)).toBe('16/12/9/6')
  })

  it('al bajar las series del bloque, las de más dejan de contar', () => {
    expect(schemeReps(makeScheme(1, { setReps: ['16', '12', '9', '6'] }), 3)).toBe('16/12/9')
  })

  it('sin cantidad por serie usa la de la celda', () => {
    expect(schemeReps(makeScheme(1, { reps: ' 12 ' }), 3)).toBe('12')
  })

  it('exige la cantidad de cada serie para completar el día', () => {
    const exercise = exerciseOf({ schemes: [makeScheme(1, { setReps: ['16', '', '9'] })] })

    expect(isDayComplete(dayOf({ blocks: [blockOf({ exercises: [exercise] })] }), 1)).toBe(false)
  })

  it('al subir las series del bloque, la serie nueva queda sin cantidad', () => {
    const exercise = exerciseOf({ schemes: [makeScheme(1, { setReps: ['16', '12'] })] })

    expect(isDayComplete(dayOf({ blocks: [blockOf({ exercises: [exercise] })] }), 1)).toBe(false)
  })
})

describe('cantidad por serie completa', () => {
  it('completa el día con una cantidad por cada serie del bloque', () => {
    const exercise = exerciseOf({ schemes: [makeScheme(1, { setReps: ['16', '12', '9', '6'] })] })

    expect(isDayComplete(dayOf({ blocks: [blockOf({ exercises: [exercise] })] }), 1)).toBe(true)
  })
})

const STAMP = '2026-12-01T00:00:00.000Z'
const ROUTINE = '66666666-6666-4666-8666-666666666661'
const CLIENT = '77777777-7777-4777-8777-777777777771'

function readScheme(
  weekNumber: number,
  overrides: Partial<RoutineExerciseScheme> = {},
): RoutineExerciseScheme {
  return {
    id: `88888888-8888-4888-8888-88888888888${weekNumber}`,
    routineExerciseId: SLOT_A,
    weekNumber,
    reps: '10',
    setReps: null,
    notes: null,
    trainedSets: 0,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  }
}

function readSlot(overrides: Partial<RoutineExercise> = {}): RoutineExercise {
  return {
    id: SLOT_A,
    routineBlockId: BLOCK_A,
    exerciseId: SQUAT.id,
    sortOrder: 0,
    optional: false,
    notes: 'bajar lento',
    nanoId: 'slotnano0001',
    exercise: {
      ...SQUAT,
      videoUrl: null,
      slug: 'sentadilla',
      nanoId: 'exernano0001',
      equipment: null,
    },
    schemes: [readScheme(1), readScheme(2), readScheme(3), readScheme(4)],
    createdAt: STAMP,
    updatedAt: STAMP,
    deletedAt: null,
    ...overrides,
  }
}

function readBlock(overrides: Partial<RoutineBlock> = {}): RoutineBlock {
  return {
    id: BLOCK_A,
    routineDayId: DAY,
    type: 'single',
    sortOrder: 0,
    notes: null,
    schemes: [1, 2, 3, 4].map(weekNumber => ({
      id: `99999999-9999-4999-8999-99999999999${weekNumber}`,
      routineBlockId: BLOCK_A,
      weekNumber,
      sets: 4,
      restSeconds: 90,
      transitionSeconds: null,
      createdAt: STAMP,
      updatedAt: STAMP,
    })),
    exercises: [readSlot()],
    createdAt: STAMP,
    updatedAt: STAMP,
    deletedAt: null,
    ...overrides,
  }
}

function readDay(overrides: Partial<RoutineDay> = {}): RoutineDay {
  return {
    id: DAY,
    routineId: ROUTINE,
    dayNumber: 1,
    label: 'Empuje',
    nanoId: 'daynano00001',
    blocks: [readBlock()],
    createdAt: STAMP,
    updatedAt: STAMP,
    deletedAt: null,
    ...overrides,
  }
}

function readRoutine(overrides: Partial<Routine> = {}): Routine {
  return {
    id: ROUTINE,
    trainerId: '00000000-0000-4000-8000-000000000001',
    clientId: CLIENT,
    name: 'Fase 2',
    daysPerWeek: 1,
    weeks: 4,
    notes: 'Hipertrofia',
    active: false,
    isTemplate: false,
    nanoId: 'routnano0001',
    days: [readDay()],
    startWeek: 3,
    createdAt: STAMP,
    updatedAt: STAMP,
    deletedAt: null,
    ...overrides,
  }
}

describe('seedFromRoutine', () => {
  // Son los ids los que dejan que el PATCH empareje filas en vez de resetear el progreso.
  it('arrastra los ids de día, bloque y slot y el progreso de cada semana', () => {
    const routine = readRoutine({
      days: [
        readDay({
          blocks: [
            readBlock({
              exercises: [
                readSlot({ schemes: [readScheme(1, { trainedSets: 3 }), readScheme(2)] }),
              ],
            }),
          ],
        }),
      ],
    })
    const state = seedFromRoutine(routine)
    const slot = state.days[0]?.blocks[0]?.exercises[0]

    expect(state.days[0]?.id).toBe(DAY)
    expect(state.days[0]?.blocks[0]?.id).toBe(BLOCK_A)
    expect(slot?.id).toBe(SLOT_A)
    expect(slot?.schemes[0]?.trainedSets).toBe(3)
  })

  it('rellena las semanas sin prescripción con la más cercana', () => {
    const routine = readRoutine({
      days: [
        readDay({
          blocks: [
            readBlock({
              exercises: [
                readSlot({
                  schemes: [readScheme(3, { reps: '8' }), readScheme(4, { reps: '6' })],
                }),
              ],
            }),
          ],
        }),
      ],
    })
    const schemes = seedFromRoutine(routine).days[0]?.blocks[0]?.exercises[0]?.schemes

    expect(schemes?.map(s => s.reps)).toEqual(['8', '8', '8', '6'])
  })
})

describe('copyFromRoutine', () => {
  it('copia el contenido y el encabezado con el nombre nuevo', () => {
    const state = copyFromRoutine(readRoutine(), 'Fase 2 (copia)')
    const block = state.days[0]?.blocks[0]

    expect(state).toMatchObject({
      name: 'Fase 2 (copia)',
      clientId: CLIENT,
      notes: 'Hipertrofia',
      weeks: 4,
    })
    expect(state.days[0]?.label).toBe('Empuje')
    expect(block?.schemes.map(s => s.sets)).toEqual([4, 4, 4, 4])
    expect(block?.exercises[0]?.exercise?.id).toBe(SQUAT.id)
    expect(block?.exercises[0]?.notes).toBe('bajar lento')
  })

  // Una fase nueva es una rutina nueva: con un id de la fuente, el server pisaría sus filas.
  it('no arrastra ningún id de fila', () => {
    const state = copyFromRoutine(readRoutine(), 'Fase 3')

    expect(state.days[0]?.id).toBeUndefined()
    expect(state.days[0]?.blocks[0]?.id).toBeUndefined()
    expect(state.days[0]?.blocks[0]?.exercises[0]?.id).toBeUndefined()
  })

  // Aunque la fuente esté en la semana 3, la copia arranca de cero: todas las semanas, sin candados.
  it('copia las cuatro semanas sin progreso heredado', () => {
    const routine = readRoutine({
      days: [
        readDay({
          blocks: [
            readBlock({
              exercises: [
                readSlot({
                  schemes: [
                    readScheme(1, { trainedSets: 4 }),
                    readScheme(2, { trainedSets: 4 }),
                    readScheme(3),
                    readScheme(4),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    })
    const day = copyFromRoutine(routine, 'Fase 3').days[0]!
    const schemes = day.blocks[0]?.exercises[0]?.schemes

    expect(schemes?.map(s => s.weekNumber)).toEqual([1, 2, 3, 4])
    expect(schemes?.every(s => s.trainedSets === 0)).toBe(true)
    expect(isDayComplete(day, 1)).toBe(true)
  })

  // Reemplaza a la fase vigente del cliente, aunque la fuente esté inactiva.
  it('nace activa', () => {
    expect(copyFromRoutine(readRoutine({ active: false }), 'Fase 3').activate).toBe(true)
  })

  it('no comparte referencias con la rutina fuente', () => {
    const routine = readRoutine()
    const state = copyFromRoutine(routine, 'Fase 3')
    const slot = state.days[0]!.blocks[0]!.exercises[0]!

    slot.exercise!.unit.nameEs = 'Segundos'
    slot.schemes[0]!.reps = '20'

    const source = routine.days?.[0]?.blocks[0]?.exercises[0]
    expect(source?.exercise.unit.nameEs).toBe('Repeticiones')
    expect(source?.schemes[0]?.reps).toBe('10')
  })
})
